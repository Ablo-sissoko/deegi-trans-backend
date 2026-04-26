'use strict';

/**
 * Crédit wallet : verrou FOR UPDATE + ligne ledger + mise à jour balance (obligatoire en prod).
 * @param {object} opts
 * @param {import('sequelize').Sequelize} opts.sequelize
 * @param {number} opts.walletId
 * @param {number|string} opts.montant
 * @param {number|null} [opts.transactionId] — FK transactions.id
 * @param {string|null} [opts.description]
 * @param {object|null} [opts.metadata]
 * @param {import('sequelize').Transaction} [outerT] — réutiliser une transaction parente
 */
async function applyWalletCredit(opts, outerT) {
  const { sequelize, walletId, montant, transactionId = null, description = null, metadata = null } =
    opts;

  const run = async (t) => {
    const wallet = await sequelize.models.Wallet.findByPk(walletId, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!wallet) throw new Error('Wallet introuvable');
    if (wallet.statut !== 'active') throw new Error('Wallet suspendu');

    const balanceAvant = Number(wallet.balance);
    const m = Number(montant);
    if (!Number.isFinite(balanceAvant) || !Number.isFinite(m)) throw new Error('Montant invalide');
    if (m <= 0) throw new Error('Montant crédit invalide');

    const balanceApres = balanceAvant + m;

    const entry = await sequelize.models.WalletTransaction.create(
      {
        wallet_id: walletId,
        type: 'credit',
        montant: m,
        balance_avant: balanceAvant,
        balance_apres: balanceApres,
        transaction_id: transactionId,
        description,
        metadata,
      },
      { transaction: t },
    );

    await wallet.update({ balance: balanceApres }, { transaction: t });
    return entry;
  };

  if (outerT) return run(outerT);
  return sequelize.transaction(run);
}

/**
 * Débit wallet (même principe que le crédit).
 */
async function applyWalletDebit(opts, outerT) {
  const { sequelize, walletId, montant, transactionId = null, description = null, metadata = null } =
    opts;

  const run = async (t) => {
    const wallet = await sequelize.models.Wallet.findByPk(walletId, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!wallet) throw new Error('Wallet introuvable');
    if (wallet.statut !== 'active') throw new Error('Wallet suspendu');

    const balanceAvant = Number(wallet.balance);
    const m = Number(montant);
    if (!Number.isFinite(balanceAvant) || !Number.isFinite(m)) throw new Error('Montant invalide');
    if (m <= 0) throw new Error('Montant débit invalide');
    if (balanceAvant < m) throw new Error('Solde insuffisant');

    const balanceApres = balanceAvant - m;

    const entry = await sequelize.models.WalletTransaction.create(
      {
        wallet_id: walletId,
        type: 'debit',
        montant: m,
        balance_avant: balanceAvant,
        balance_apres: balanceApres,
        transaction_id: transactionId,
        description,
        metadata,
      },
      { transaction: t },
    );

    await wallet.update({ balance: balanceApres }, { transaction: t });
    return entry;
  };

  if (outerT) return run(outerT);
  return sequelize.transaction(run);
}

module.exports = {
  applyWalletCredit,
  applyWalletDebit,
};
