'use strict';

async function findValidRefundPolicy(db, { scope, compagnieId, trajetId }) {
  const base = { actif: true, scope };
  if (scope === 'trajet') base.trajet_id = trajetId;
  if (scope === 'compagnie') base.compagnie_id = compagnieId;
  if (scope === 'global') {
    base.compagnie_id = null;
    base.trajet_id = null;
  }
  return db.RefundPolicy.findOne({
    where: base,
    order: [['createdAt', 'DESC']],
    include: [{ model: db.RefundRule, as: 'rules', required: false }],
  });
}

async function getRefundPolicyForBillet(db, { compagnieId, trajetId }) {
  if (trajetId) {
    const r = await findValidRefundPolicy(db, { scope: 'trajet', compagnieId, trajetId });
    if (r) return r;
  }
  if (compagnieId) {
    const r = await findValidRefundPolicy(db, { scope: 'compagnie', compagnieId, trajetId });
    if (r) return r;
  }
  return findValidRefundPolicy(db, { scope: 'global', compagnieId, trajetId });
}

module.exports = {
  findValidRefundPolicy,
  getRefundPolicyForBillet,
};
