'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('trajets', 'places_total', {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 50,
    });
    await queryInterface.sequelize.query(`
      UPDATE trajets
      SET places_total = GREATEST(places_total, IFNULL(places_disponibles, 0))
    `);
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('trajets', 'places_total');
  },
};
