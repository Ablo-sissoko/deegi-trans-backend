'use strict';

const payoutService = require('./payoutService');
const db = require('../../models');
const { FinancialTransaction } = db;
const { TX } = require('../../constants/financialStatuses');
const { financeLog } = require('../../utils/financeLog');
async function runDuePayouts({ minBalance, methode }) {
  const due = await payoutService.dueCompagnies(minBalance || 1);
  const results = [];
  for (const d of due) {
    if (d.balance < (minBalance || 1)) continue;
    try {
      const r = await payoutService.executePayout({
        compagnieId: d.compagnie_id,
        montant: d.balance,
        methode: methode || 'bank',
        idempotencyKey: `cron-payout-${d.compagnie_id}-${Date.now()}`,
      });
      results.push({ ok: true, ...r });
    } catch (e) {
      results.push({ ok: false, compagnie_id: d.compagnie_id, error: e.message });
    }
  }
  return { processed: results.length, results };
}

async function reconcile() {
  const pending = await FinancialTransaction.count({ where: { statut: TX.PENDING } });
  const processing = await FinancialTransaction.count({ where: { statut: TX.PROCESSING } });
  financeLog('system.reconcile', { pending, processing });
  return { pending, processing, message: 'Comparer avec gateway / ledger externe' };
}

async function retryFailedPayments() {
  const failed = await FinancialTransaction.findAll({
    where: { type: 'paiement', statut: TX.FAILED },
    limit: 50,
  });
  return { count: failed.length, ids: failed.map((f) => f.id) };
}

module.exports = {
  runDuePayouts,
  reconcile,
  retryFailedPayments,
};
