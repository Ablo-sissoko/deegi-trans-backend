'use strict';

const { sequelize, Account, Wallet } = require('../../models');

async function findWalletByAccountTypeOwner(type, ownerId) {
  const account = await Account.findOne({
    where: { type, owner_id: ownerId },
    include: [{ model: Wallet, as: 'wallet', required: false }],
  });
  return account?.wallet || null;
}

async function getOrCreateAccountWithWallet(accountType, ownerId, devise = 'XOF', outerT) {
  const run = async (t) => {
    let account = await Account.findOne({
      where: { type: accountType, owner_id: ownerId },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!account) {
      account = await Account.create(
        { type: accountType, owner_id: ownerId },
        { transaction: t },
      );
    }
    let wallet = await Wallet.findOne({
      where: { account_id: account.id },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!wallet) {
      wallet = await Wallet.create(
        {
          account_id: account.id,
          balance: 0,
          devise,
          statut: 'active',
        },
        { transaction: t },
      );
    }
    return wallet;
  };
  if (outerT) return run(outerT);
  return sequelize.transaction(run);
}

async function getPlatformWallet(outerT) {
  return getOrCreateAccountWithWallet('platform', 0, 'XOF', outerT);
}

async function getUserWallet(userId, outerT) {
  return getOrCreateAccountWithWallet('user', userId, 'XOF', outerT);
}

async function getCompagnieWallet(compagnieId, outerT) {
  return getOrCreateAccountWithWallet('compagnie', compagnieId, 'XOF', outerT);
}

module.exports = {
  findWalletByAccountTypeOwner,
  getOrCreateAccountWithWallet,
  getPlatformWallet,
  getUserWallet,
  getCompagnieWallet,
};
