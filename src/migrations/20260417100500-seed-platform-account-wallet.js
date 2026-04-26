'use strict';

/** Compte plateforme (owner_id = 0) + wallet XOF — idempotent après la migration financière. */

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const [accounts] = await queryInterface.sequelize.query(
      `SELECT id FROM accounts WHERE type = 'platform' AND owner_id = 0 LIMIT 1`,
    );
    let accountId;
    if (!accounts.length) {
      await queryInterface.bulkInsert('accounts', [
        {
          type: 'platform',
          owner_id: 0,
          createdAt: now,
          updatedAt: now,
        },
      ]);
      const [again] = await queryInterface.sequelize.query(
        `SELECT id FROM accounts WHERE type = 'platform' AND owner_id = 0 LIMIT 1`,
      );
      accountId = again[0].id;
    } else {
      accountId = accounts[0].id;
    }

    const [wallets] = await queryInterface.sequelize.query(
      `SELECT id FROM wallets WHERE account_id = :aid LIMIT 1`,
      { replacements: { aid: accountId } },
    );
    if (!wallets.length) {
      await queryInterface.bulkInsert('wallets', [
        {
          account_id: accountId,
          balance: 0,
          devise: 'XOF',
          statut: 'active',
          createdAt: now,
          updatedAt: now,
        },
      ]);
    }
  },

  async down() {
    /* Ne pas supprimer : risque de pertes d’historique ledger. */
  },
};
