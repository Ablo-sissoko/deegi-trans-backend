'use strict';

const { Op } = require('sequelize');
const db = require('../../models');
const { sequelize, Payout } = db;
const { PAYOUT } = require('../../constants/financialStatuses');
const { financeLog } = require('../../utils/financeLog');
const { getCompagnieWallet } = require('./walletEnsure');
const { applyWalletDebit } = require('../walletLedger');

async function previewCompagnie(compagnieId) {
  const wallet = await getCompagnieWallet(compagnieId);
  if (!wallet) throw new Error('Wallet compagnie introuvable');
  return {
    compagnie_id: compagnieId,
    wallet_id: wallet.id,
    balance_payable: Number(wallet.balance),
    devise: wallet.devise,
  };
}

async function executePayout({
  compagnieId,
  montant,
  methode,
  idempotencyKey,
  reference_paiement = null,
}) {
  if (idempotencyKey) {
    const ex = await Payout.findOne({ where: { idempotency_key: idempotencyKey } });
    if (ex && ex.statut === PAYOUT.PAID) return { payout: ex, reused: true };
  }

  const preview = await previewCompagnie(compagnieId);
  const m = Number(montant);
  if (!Number.isFinite(m) || m <= 0) throw new Error('Montant invalide');
  if (m > preview.balance_payable) throw new Error('Solde insuffisant');

  let payoutId;
  await sequelize.transaction(async (t) => {
    const payout = await Payout.create(
      {
        compagnie_id: compagnieId,
        montant: m,
        statut: PAYOUT.PROCESSING,
        methode,
        reference_paiement,
        idempotency_key: idempotencyKey || null,
      },
      { transaction: t },
    );
    payoutId = payout.id;

    const wallet = await getCompagnieWallet(compagnieId, t);
    const debitEntry = await applyWalletDebit(
      {
        sequelize,
        walletId: wallet.id,
        montant: m,
        transactionId: null,
        description: `Payout ${methode}`,
        metadata: { payout_id: payout.id },
      },
      t,
    );

    await payout.update(
      {
        statut: PAYOUT.PAID,
        wallet_transaction_id: debitEntry.id,
        date_paiement: new Date().toISOString().slice(0, 10),
      },
      { transaction: t },
    );
  });

  financeLog('payout.execute', { payout_id: payoutId, compagnieId, montant: m });
  return { payout: await Payout.findByPk(payoutId), reused: false };
}

async function executeBatch(items, globalIdempotencyKey) {
  const results = [];
  for (let i = 0; i < items.length; i += 1) {
    const it = items[i];
    const key =
      globalIdempotencyKey != null ? `${globalIdempotencyKey}:${i}:${it.compagnieId}` : it.idempotencyKey;
    try {
      const r = await executePayout({ ...it, idempotencyKey: key });
      results.push({ ok: true, ...r });
    } catch (e) {
      results.push({ ok: false, error: e.message, compagnieId: it.compagnieId });
    }
  }
  return results;
}

async function history({ compagnieId, limit = 50, offset = 0 }) {
  const where = {};
  if (compagnieId) where.compagnie_id = compagnieId;
  return Payout.findAll({
    where,
    limit,
    offset,
    order: [['createdAt', 'DESC']],
  });
}

async function dueCompagnies(minBalance = 1) {
  const wallets = await db.Wallet.findAll({
    where: {
      statut: 'active',
      balance: { [Op.gte]: minBalance },
    },
    include: [
      {
        model: db.Account,
        as: 'account',
        where: { type: 'compagnie' },
        required: true,
      },
    ],
  });
  return wallets.map((w) => ({
    compagnie_id: w.account.owner_id,
    wallet_id: w.id,
    balance: Number(w.balance),
  }));
}

async function getPayout(id) {
  return Payout.findByPk(id, { include: [{ model: db.Compagnie, as: 'compagnie' }] });
}

async function retryPayout(payoutId) {
  const row = await Payout.findByPk(payoutId);
  if (!row) throw new Error('Payout introuvable');
  if (row.statut !== PAYOUT.FAILED) throw new Error('Retry réservé aux échecs');
  await row.update({ statut: PAYOUT.PENDING });
  return executePayout({
    compagnieId: row.compagnie_id,
    montant: row.montant,
    methode: row.methode,
    idempotencyKey: row.idempotency_key ? `${row.idempotency_key}:retry` : `retry-${row.id}`,
  });
}

module.exports = {
  previewCompagnie,
  executePayout,
  executeBatch,
  history,
  dueCompagnies,
  getPayout,
  retryPayout,
};
