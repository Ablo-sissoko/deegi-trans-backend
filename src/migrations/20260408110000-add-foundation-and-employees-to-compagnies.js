'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('compagnies', 'date_fondation_compagnie', {
      type: Sequelize.DATEONLY,
      allowNull: true,
    });
    await queryInterface.addColumn('compagnies', 'nombre_employes_compagnie', {
      type: Sequelize.INTEGER,
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('compagnies', 'nombre_employes_compagnie');
    await queryInterface.removeColumn('compagnies', 'date_fondation_compagnie');
  },
};
