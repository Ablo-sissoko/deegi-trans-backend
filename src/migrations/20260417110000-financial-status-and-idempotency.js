'use strict';

/** Statuts type string (machine d’état) + clés d’idempotence sur remboursements / payouts */

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('transactions', 'statut', {
      type: Sequelize.STRING(32),
      allowNull: false,
      defaultValue: 'pending',
    });
    await queryInterface.sequelize.query(
      `UPDATE transactions SET statut = 'succeeded' WHERE statut = 'success'`,
    );

    await queryInterface.changeColumn('payouts', 'statut', {
      type: Sequelize.STRING(32),
      allowNull: false,
      defaultValue: 'pending',
    });

    await queryInterface.changeColumn('refund_requests', 'statut', {
      type: Sequelize.STRING(32),
      allowNull: false,
      defaultValue: 'requested',
    });
    await queryInterface.sequelize.query(
      `UPDATE refund_requests SET statut = 'requested' WHERE statut = 'pending'`,
    );

    await queryInterface.addColumn('refund_requests', 'idempotency_key', {
      type: Sequelize.STRING(191),
      allowNull: true,
      unique: true,
    });

    await queryInterface.addColumn('payouts', 'idempotency_key', {
      type: Sequelize.STRING(191),
      allowNull: true,
      unique: true,
    });

    await queryInterface.addColumn('refund_requests', 'cancelled_at', {
      type: Sequelize.DATE,
      allowNull: true,
    });
  },

  async down() {
    /* Rollback non trivial (données + ENUM MySQL) : restaurer depuis backup si besoin. */
  },
};
