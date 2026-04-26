'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('billets', 'date_expiration', {
      type: Sequelize.DATE,
      allowNull: true,
    });
    await queryInterface.addIndex('billets', ['numero_billet'], {
      name: 'idx_billets_numero_billet',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('billets', 'idx_billets_numero_billet');
    await queryInterface.removeColumn('billets', 'date_expiration');
  },
};
