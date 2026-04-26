'use strict';

const { Op } = require('sequelize');
const db = require('../../models');
const { FinancialTransaction, WalletTransaction } = db;

function buildWhere(q) {
  const where = {};
  if (q.type) where.type = q.type;
  if (q.statut) where.statut = q.statut;
  if (q.compagnie_id) where.compagnie_id = Number(q.compagnie_id);
  if (q.user_id) where.user_id = Number(q.user_id);
  if (q.wallet_id) {
    const wid = Number(q.wallet_id);
    where[Op.or] = [{ source_wallet_id: wid }, { destination_wallet_id: wid }];
  }
  if (q.reference_externe) where.reference_externe = q.reference_externe;
  if (q.idempotency_key) where.idempotency_key = q.idempotency_key;
  if (q.from || q.to) {
    where.createdAt = {};
    if (q.from) where.createdAt[Op.gte] = new Date(q.from);
    if (q.to) where.createdAt[Op.lte] = new Date(q.to);
  }
  if (q.montant_min != null || q.montant_max != null) {
    where.montant = {};
    if (q.montant_min != null) where.montant[Op.gte] = Number(q.montant_min);
    if (q.montant_max != null) where.montant[Op.lte] = Number(q.montant_max);
  }
  return where;
}

async function listTransactions(query) {
  const limit = Math.min(Number(query.limit) || 50, 500);
  const offset = Number(query.offset) || 0;
  const where = buildWhere(query);
  return FinancialTransaction.findAndCountAll({
    where,
    limit,
    offset,
    order: [['createdAt', 'DESC']],
  });
}

async function getById(id) {
  return FinancialTransaction.findByPk(id, {
    include: [{ model: WalletTransaction, as: 'walletMouvements' }],
  });
}

async function getByReference(ref) {
  return FinancialTransaction.findOne({
    where: {
      [Op.or]: [
        { reference_interne: ref },
        { reference_externe: ref },
        { idempotency_key: ref },
      ],
    },
  });
}

async function getTimeline(id) {
  const tx = await getById(id);
  if (!tx) return null;
  const movements = tx.walletMouvements || [];
  return {
    transaction: tx.get({ plain: true }),
    wallet_movements: movements.map((m) => m.get({ plain: true })),
    events: [
      { at: tx.createdAt, kind: 'created', statut: tx.statut },
      ...movements.map((m) => ({
        at: m.createdAt,
        kind: `ledger_${m.type}`,
        wallet_id: m.wallet_id,
        montant: m.montant,
      })),
    ].sort((a, b) => new Date(a.at) - new Date(b.at)),
  };
}

function toCsv(rows) {
  const header = [
    'id',
    'type',
    'sens',
    'montant',
    'devise',
    'statut',
    'reference_interne',
    'reference_externe',
    'idempotency_key',
    'createdAt',
  ];
  const lines = [header.join(';')];
  for (const r of rows) {
    const o = typeof r.get === 'function' ? r.get({ plain: true }) : r;
    lines.push(
      header.map((h) => (o[h] == null ? '' : String(o[h]).replace(/;/g, ','))).join(';'),
    );
  }
  return lines.join('\n');
}

async function exportCsv(query) {
  const { rows } = await listTransactions({ ...query, limit: 10000, offset: 0 });
  return toCsv(rows);
}

module.exports = {
  listTransactions,
  getById,
  getByReference,
  getTimeline,
  exportCsv,
};
