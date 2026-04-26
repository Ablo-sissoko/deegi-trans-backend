'use strict';

const db = require('../../models');
const { sequelize, RefundPolicy, RefundRule } = db;
const refundService = require('./refundService');

async function createPolicy(data) {
  return RefundPolicy.create(data);
}

async function updatePolicy(id, data) {
  const row = await RefundPolicy.findByPk(id);
  if (!row) throw new Error('Politique introuvable');
  await row.update(data);
  return row;
}

async function togglePolicy(id) {
  const row = await RefundPolicy.findByPk(id);
  if (!row) throw new Error('Politique introuvable');
  await row.update({ actif: !row.actif });
  return row;
}

async function listPolicies(filters = {}) {
  const where = {};
  if (filters.scope) where.scope = filters.scope;
  if (filters.actif != null) where.actif = filters.actif === 'true' || filters.actif === true;
  return RefundPolicy.findAll({
    where,
    include: [{ model: RefundRule, as: 'rules' }],
    order: [['createdAt', 'DESC']],
  });
}

async function getPolicy(id) {
  return RefundPolicy.findByPk(id, { include: [{ model: RefundRule, as: 'rules' }] });
}

async function addRules(policyId, rules) {
  const policy = await RefundPolicy.findByPk(policyId);
  if (!policy) throw new Error('Politique introuvable');
  const rows = await RefundRule.bulkCreate(
    rules.map((r) => ({
      refund_policy_id: policyId,
      min_avant_depart: r.min_avant_depart,
      max_avant_depart: r.max_avant_depart,
      pourcentage_remboursement: r.pourcentage_remboursement,
    })),
  );
  return rows;
}

async function simulate(body) {
  if (body.billetId) {
    const billet = await db.Billet.findByPk(body.billetId);
    if (!billet) throw new Error('Billet introuvable');
    const pay = await db.FinancialTransaction.findOne({
      where: { billet_id: billet.id, type: 'paiement' },
      order: [['createdAt', 'DESC']],
    });
    if (!pay) throw new Error('Aucune transaction de paiement pour ce billet');
    return refundService.previewByTransactionId(pay.id);
  }
  if (body.policyId && body.billetId) {
    return refundService.simulatePolicy({
      policyId: body.policyId,
      billetId: body.billetId,
      delayHours: body.delayHours,
    });
  }
  throw new Error('Fournir billetId seul, ou policyId + billetId (+ delayHours optionnel)');
}

async function duplicatePolicy(id) {
  const src = await RefundPolicy.findByPk(id, { include: [{ model: RefundRule, as: 'rules' }] });
  if (!src) throw new Error('Politique introuvable');
  return sequelize.transaction(async (t) => {
    const copy = await RefundPolicy.create(
      {
        scope: src.scope,
        compagnie_id: src.compagnie_id,
        trajet_id: src.trajet_id,
        type_remboursement: src.type_remboursement,
        remboursement_commission: src.remboursement_commission,
        mode_traitement: src.mode_traitement,
        frais_annulation: src.frais_annulation,
        pourcentage_remboursement: src.pourcentage_remboursement,
        actif: false,
      },
      { transaction: t },
    );
    if (src.rules?.length) {
      await RefundRule.bulkCreate(
        src.rules.map((r) => ({
          refund_policy_id: copy.id,
          min_avant_depart: r.min_avant_depart,
          max_avant_depart: r.max_avant_depart,
          pourcentage_remboursement: r.pourcentage_remboursement,
        })),
        { transaction: t },
      );
    }
    return getPolicy(copy.id);
  });
}

async function policyHistory(id) {
  const row = await RefundPolicy.findByPk(id);
  if (!row) throw new Error('Politique introuvable');
  return {
    message: 'Historique versioning : brancher refund_policy_revisions si besoin',
    current: row.get({ plain: true }),
    revisions: [],
  };
}

module.exports = {
  createPolicy,
  updatePolicy,
  togglePolicy,
  listPolicies,
  getPolicy,
  addRules,
  simulate,
  duplicatePolicy,
  policyHistory,
};
