'use strict';

const { Op } = require('sequelize');

function toYmd(at) {
  if (at instanceof Date) return at.toISOString().slice(0, 10);
  if (typeof at === 'string') return at.slice(0, 10);
  return new Date(at).toISOString().slice(0, 10);
}

/**
 * Commission valide : actif, période couvrant `at`, la plus récente par date_debut.
 * @param {import('../models')} db - module models (avec Commission)
 */
async function findValidCommission(db, { scopeType, compagnieId, trajetId, at = new Date() }) {
  const ymd = toYmd(at);
  const where = {
    type: scopeType,
    actif: true,
    date_debut: { [Op.lte]: ymd },
    [Op.or]: [{ date_fin: null }, { date_fin: { [Op.gte]: ymd } }],
  };

  if (scopeType === 'trajet') {
    where.trajet_id = trajetId;
  } else if (scopeType === 'compagnie') {
    where.compagnie_id = compagnieId;
  } else if (scopeType === 'global') {
    where.compagnie_id = null;
    where.trajet_id = null;
  }

  return db.Commission.findOne({
    where,
    order: [['date_debut', 'DESC']],
  });
}

/**
 * Priorité : trajet → compagnie → global.
 */
async function getCommissionForSale(db, { compagnieId, trajetId, at = new Date() }) {
  if (trajetId != null) {
    const row = await findValidCommission(db, {
      scopeType: 'trajet',
      compagnieId,
      trajetId,
      at,
    });
    if (row) return row;
  }
  if (compagnieId != null) {
    const row = await findValidCommission(db, {
      scopeType: 'compagnie',
      compagnieId,
      trajetId,
      at,
    });
    if (row) return row;
  }
  return findValidCommission(db, {
    scopeType: 'global',
    compagnieId,
    trajetId,
    at,
  });
}

function computeCommissionAmount(commissionRow, prix) {
  if (!commissionRow) return 0;
  const p = Number(prix);
  const pct = Number(commissionRow.pourcentage || 0);
  const fixe = Number(commissionRow.montant_fixe || 0);
  switch (commissionRow.type_calcul) {
    case 'percentage':
      return p * (pct / 100);
    case 'fixe':
      return fixe;
    case 'hybride':
      return p * (pct / 100) + fixe;
    default:
      return 0;
  }
}

/**
 * Règle progressive : prendre la ligne la plus spécifique (min_avant_depart le plus grand possible).
 * Adapter le filtre `where` selon la convention métier des bornes min/max.
 */
async function findProgressiveRefundRule(db, policyId, minutesAvantDepart) {
  return db.RefundRule.findOne({
    where: {
      refund_policy_id: policyId,
      min_avant_depart: { [Op.lte]: minutesAvantDepart },
      max_avant_depart: { [Op.gte]: minutesAvantDepart },
    },
    order: [['min_avant_depart', 'DESC']],
  });
}

module.exports = {
  findValidCommission,
  getCommissionForSale,
  computeCommissionAmount,
  findProgressiveRefundRule,
  toYmd,
};
