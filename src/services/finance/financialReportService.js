'use strict';

const { Op, fn, col } = require('sequelize');
const db = require('../../models');
const { FinancialTransaction } = db;

async function sumByType(whereExtra = {}) {
  const rows = await FinancialTransaction.findAll({
    attributes: ['type', [fn('SUM', col('montant')), 'total']],
    where: whereExtra,
    group: ['type'],
    raw: true,
  });
  const map = {};
  for (const r of rows) map[r.type] = Number(r.total || 0);
  return map;
}

async function revenue(query) {
  const where = { type: 'paiement', statut: 'succeeded' };
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from) where.createdAt[Op.gte] = new Date(query.from);
    if (query.to) where.createdAt[Op.lte] = new Date(query.to);
  }
  const { rows } = await FinancialTransaction.findAndCountAll({ where });
  const total = rows.reduce((s, r) => s + Number(r.montant), 0);
  if (query.groupBy === 'compagnie') {
    const byC = await FinancialTransaction.findAll({
      attributes: ['compagnie_id', [fn('SUM', col('montant')), 'total']],
      where,
      group: ['compagnie_id'],
      raw: true,
    });
    return { total, by_compagnie: byC };
  }
  return { total };
}

async function commissions(query) {
  const where = { type: 'commission', statut: 'succeeded' };
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from) where.createdAt[Op.gte] = new Date(query.from);
    if (query.to) where.createdAt[Op.lte] = new Date(query.to);
  }
  const rows = await FinancialTransaction.findAll({ where });
  const total = rows.reduce((s, r) => s + Number(r.montant), 0);
  return { total, count: rows.length };
}

async function refundLosses(query) {
  const where = { type: 'remboursement', statut: 'succeeded' };
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from) where.createdAt[Op.gte] = new Date(query.from);
    if (query.to) where.createdAt[Op.lte] = new Date(query.to);
  }
  const rows = await FinancialTransaction.findAll({ where });
  const total = rows.reduce((s, r) => s + Number(r.montant), 0);
  return { total, count: rows.length };
}

async function profit(query) {
  const [rev, comm, ref] = await Promise.all([
    revenue(query),
    commissions(query),
    refundLosses(query),
  ]);
  return {
    revenue: rev.total,
    commissions_booked: comm.total,
    refunds: ref.total,
    hint: 'Profit réel = agrégats comptables + ledger ; ce tableau est indicatif',
  };
}

async function dashboard(query) {
  const [sums, rev, ref] = await Promise.all([sumByType(query), revenue(query), refundLosses(query)]);
  return { volumes_by_type: sums, revenue: rev, refunds: ref };
}

async function exportReport(query) {
  const dash = await dashboard(query);
  return { format: query.format || 'json', data: dash };
}

module.exports = {
  revenue,
  commissions,
  refundLosses,
  profit,
  dashboard,
  exportReport,
};
