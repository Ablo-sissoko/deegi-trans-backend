'use strict';

const { Op } = require('sequelize');
const db = require('../../models');
const { Wallet, WalletTransaction, FinancialTransaction, Account } = db;

async function resolveWalletsForCompagnie(compagnieId) {
  const acc = await Account.findOne({
    where: { type: 'compagnie', owner_id: Number(compagnieId) },
  });
  if (!acc) return [];
  return Wallet.findAll({
    where: { account_id: acc.id },
    order: [['id', 'ASC']],
  });
}

async function resolveWalletsForViewer({ userId, role, accountType, ownerId }) {
  if (role === 'admin' || role === 'superadmin') {
    if (accountType && ownerId != null) {
      const acc = await Account.findOne({ where: { type: accountType, owner_id: ownerId } });
      if (!acc) return [];
      return Wallet.findAll({ where: { account_id: acc.id } });
    }
    return Wallet.findAll({
      include: [{ model: Account, as: 'account', required: true }],
      limit: 200,
    });
  }
  const acc = await Account.findOne({ where: { type: 'user', owner_id: userId } });
  if (!acc) return [];
  return Wallet.findAll({ where: { account_id: acc.id } });
}

async function loadWalletWithAccess(req, walletId) {
  const wallet = await Wallet.findByPk(walletId, {
    include: [{ model: Account, as: 'account', required: true }],
  });
  if (!wallet) throw new Error('Wallet introuvable');

  if (req.companyFinanceId != null) {
    if (
      wallet.account.type !== 'compagnie' ||
      Number(wallet.account.owner_id) !== Number(req.companyFinanceId)
    ) {
      throw new Error('Accès refusé');
    }
    return wallet;
  }

  const admin = req.user.role === 'admin' || req.user.role === 'superadmin';
  if (admin) return wallet;

  if (wallet.account.type !== 'user' || Number(wallet.account.owner_id) !== Number(req.user.id)) {
    throw new Error('Accès refusé');
  }
  return wallet;
}

function ledgerWhere(walletId, query) {
  const where = { wallet_id: walletId };
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from) where.createdAt[Op.gte] = new Date(query.from);
    if (query.to) where.createdAt[Op.lte] = new Date(query.to);
  }
  return where;
}

async function getBalance(req) {
  let wallets;
  if (req.companyFinanceId != null) {
    wallets = await resolveWalletsForCompagnie(req.companyFinanceId);
  } else {
    wallets = await resolveWalletsForViewer({
      userId: req.user.id,
      role: req.user.role,
      accountType: req.query.account_type,
      ownerId: req.query.owner_id != null ? Number(req.query.owner_id) : null,
    });
  }
  return wallets.map((w) => ({
    id: w.id,
    balance: Number(w.balance),
    devise: w.devise,
    statut: w.statut,
    account_id: w.account_id,
  }));
}

async function getLedger(req) {
  const walletId = Number(req.query.wallet_id);
  if (!Number.isFinite(walletId)) throw new Error('wallet_id requis');
  await loadWalletWithAccess(req, walletId);

  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const offset = Number(req.query.offset) || 0;
  const where = ledgerWhere(walletId, req.query);

  const { count, rows } = await WalletTransaction.findAndCountAll({
    where,
    limit,
    offset,
    order: [['createdAt', 'DESC']],
  });
  return { total: count, limit, offset, rows };
}

async function getTransactionsLinked(req) {
  const walletId = Number(req.query.wallet_id);
  if (!Number.isFinite(walletId)) throw new Error('wallet_id requis');
  await loadWalletWithAccess(req, walletId);

  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const offset = Number(req.query.offset) || 0;
  const txs = await FinancialTransaction.findAll({
    where: {
      [Op.or]: [{ source_wallet_id: walletId }, { destination_wallet_id: walletId }],
    },
    limit,
    offset,
    order: [['createdAt', 'DESC']],
  });
  return txs;
}

async function getStats(req) {
  const walletId = Number(req.query.wallet_id);
  if (!Number.isFinite(walletId)) throw new Error('wallet_id requis');
  await loadWalletWithAccess(req, walletId);

  const baseWhere = ledgerWhere(walletId, req.query);
  const [creditSum, debitSum, operations] = await Promise.all([
    WalletTransaction.sum('montant', { where: { ...baseWhere, type: 'credit' } }),
    WalletTransaction.sum('montant', { where: { ...baseWhere, type: 'debit' } }),
    WalletTransaction.count({ where: baseWhere }),
  ]);

  return {
    periode: { from: req.query.from || null, to: req.query.to || null },
    operations,
    volume_credit: Number(creditSum || 0),
    volume_debit: Number(debitSum || 0),
  };
}

async function getSummary(req) {
  const balances = await getBalance(req);
  const firstWalletId = balances[0]?.id;
  if (!firstWalletId) return { balances, ledger_sample: [], recent_transactions: [] };

  const q = {
    ...req.query,
    wallet_id: String(firstWalletId),
    limit: '5',
  };
  const ledger = await getLedger({ ...req, query: q });
  const txs = await getTransactionsLinked({ ...req, query: q });
  return { balances, ledger_sample: ledger.rows, recent_transactions: txs };
}

module.exports = {
  getBalance,
  getLedger,
  getTransactionsLinked,
  getStats,
  getSummary,
  resolveWalletsForViewer,
  resolveWalletsForCompagnie,
};
