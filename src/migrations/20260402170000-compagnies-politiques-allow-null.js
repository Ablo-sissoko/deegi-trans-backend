'use strict';

const POLITIQUES = [
  'politique_embarquement_compagnie',
  'politique_annulation_compagnie',
  'politique_bagages_compagnie',
];

module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('compagnies').catch(() => null);
    if (!table) return;

    for (const name of POLITIQUES) {
      if (!table[name]) continue;
      await queryInterface.changeColumn('compagnies', name, {
        type: Sequelize.JSON,
        allowNull: true,
        defaultValue: [],
      });
    }
  },

  async down(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('compagnies').catch(() => null);
    if (!table) return;

    for (const name of POLITIQUES) {
      if (!table[name]) continue;
      await queryInterface.changeColumn('compagnies', name, {
        type: Sequelize.JSON,
        allowNull: false,
        defaultValue: [],
      });
    }
  },
};
