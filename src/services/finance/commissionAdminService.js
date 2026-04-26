'use strict';

const db = require('../../models');
const { Commission } = db;
const { getCommissionForSale, computeCommissionAmount } = require('../commissionResolver');

async function createCommission(data) {
  return Commission.create(data);
}

async function updateCommission(id, data) {
  const row = await Commission.findByPk(id);
  if (!row) throw new Error('Commission introuvable');
  await row.update(data);
  return row;
}

async function toggleCommission(id) {
  const row = await Commission.findByPk(id);
  if (!row) throw new Error('Commission introuvable');
  await row.update({ actif: !row.actif });
  return row;
}

async function listCommissions(filters = {}) {
  const where = {};
  if (filters.type) where.type = filters.type;
  if (filters.actif != null) where.actif = filters.actif === 'true' || filters.actif === true;
  return Commission.findAll({ where, order: [['createdAt', 'DESC']] });
}

async function getCommission(id) {
  return Commission.findByPk(id);
}

async function simulate({ prix, compagnieId, trajetId }) {
  const p = Number(prix);
  if (!Number.isFinite(p) || p <= 0) throw new Error('prix invalide');
  const row = await getCommissionForSale(db, {
    compagnieId: compagnieId != null ? Number(compagnieId) : null,
    trajetId: trajetId != null ? Number(trajetId) : null,
    at: new Date(),
  });
  const commissionMontant = computeCommissionAmount(row, p);
  const netCompagnie = Number((p - commissionMontant).toFixed(2));
  let rule_applied = 'global';
  if (row?.type === 'trajet') rule_applied = 'trajet';
  else if (row?.type === 'compagnie') rule_applied = 'compagnie';
  return {
    prix: p,
    commission: Number(commissionMontant.toFixed(2)),
    net: netCompagnie,
    rule_applied,
    commission_id: row?.id ?? null,
    details: row ? row.get({ plain: true }) : null,
  };
}

async function history(id) {
  const row = await Commission.findByPk(id);
  if (!row) throw new Error('Commission introuvable');
  return {
    message: 'Historique versioning : brancher table commission_revisions si besoin',
    current: row.get({ plain: true }),
    revisions: [],
  };
}

module.exports = {
  createCommission,
  updateCommission,
  toggleCommission,
  listCommissions,
  getCommission,
  simulate,
  history,
};
