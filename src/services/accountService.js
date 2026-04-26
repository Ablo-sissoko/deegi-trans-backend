'use strict';

const db = require('../models');
const { sequelize, Account, Wallet, User, Compagnie } = db;
const { getOrCreateAccountWithWallet } = require('./finance/walletEnsure');

const ACCOUNT_TYPES = ['platform', 'compagnie', 'user'];

async function validateOwners(type, owner_id) {
  const oid = Number(owner_id);
  if (type === 'platform') {
    if (oid !== 0) throw new Error('Pour type platform, owner_id doit être 0');
    return oid;
  }
  if (!Number.isInteger(oid) || oid < 1) {
    throw new Error('owner_id invalide');
  }
  if (type === 'user') {
    const u = await User.findByPk(oid);
    if (!u) throw new Error('Utilisateur introuvable');
    return oid;
  }
  if (type === 'compagnie') {
    const c = await Compagnie.findByPk(oid);
    if (!c) throw new Error('Compagnie introuvable');
    return oid;
  }
  throw new Error('type de compte invalide');
}

/**
 * Crée ou récupère le compte (+ wallet associé si absent).
 */
async function ensureAccount({ type, owner_id, devise = 'XOF' }) {
  if (!ACCOUNT_TYPES.includes(type)) {
    throw new Error(`type doit être parmi : ${ACCOUNT_TYPES.join(', ')}`);
  }
  const oid = await validateOwners(type, owner_id);
  await getOrCreateAccountWithWallet(type, oid, devise);
  const row = await Account.findOne({
    where: { type, owner_id: oid },
    include: [{ model: Wallet, as: 'wallet', required: false }],
  });
  return row;
}

async function findById(id, { transaction } = {}) {
  const account = await Account.findByPk(id, {
    transaction,
    include: [{ model: Wallet, as: 'wallet', required: false }],
  });
  return account;
}

async function findByTypeOwner(type, owner_id) {
  return Account.findOne({
    where: { type, owner_id: Number(owner_id) },
    include: [{ model: Wallet, as: 'wallet', required: false }],
  });
}

async function listAccounts({ type, owner_id, limit = 50, offset = 0 }) {
  const where = {};
  if (type) where.type = type;
  if (owner_id !== undefined && owner_id !== null && owner_id !== '') {
    where.owner_id = Number(owner_id);
  }

  const { rows, count } = await Account.findAndCountAll({
    where,
    limit: Math.min(Number(limit) || 50, 200),
    offset: Number(offset) || 0,
    order: [['id', 'DESC']],
    include: [{ model: Wallet, as: 'wallet', required: false }],
  });

  return { accounts: rows, total: count };
}

async function updateWalletStatut(accountId, statut) {
  if (!['active', 'suspended'].includes(statut)) {
    throw new Error('statut wallet invalide (active | suspended)');
  }
  return sequelize.transaction(async (t) => {
    const account = await Account.findByPk(accountId, {
      transaction: t,
      lock: t.LOCK.UPDATE,
      include: [{ model: Wallet, as: 'wallet', required: true }],
    });
    if (!account) throw new Error('Compte introuvable');
    if (!account.wallet) throw new Error('Wallet introuvable pour ce compte');
    await account.wallet.update({ statut }, { transaction: t });
    await account.wallet.reload({ transaction: t });
    return account.reload({
      transaction: t,
      include: [{ model: Wallet, as: 'wallet', required: false }],
    });
  });
}

module.exports = {
  ACCOUNT_TYPES,
  ensureAccount,
  findById,
  findByTypeOwner,
  listAccounts,
  updateWalletStatut,
  validateOwners,
};
