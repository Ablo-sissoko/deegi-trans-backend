'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('trajets', 'type', {
      type: Sequelize.ENUM('ALLER_SIMPLE', 'ALLER_RETOUR'),
      allowNull: false,
      defaultValue: 'ALLER_SIMPLE',
    });

    await queryInterface.addIndex('trajets', ['date_depart', 'statut'], {
      name: 'idx_trajets_date_statut',
    });
    await queryInterface.addIndex('trajets', ['type'], {
      name: 'idx_trajets_type',
    });
    await queryInterface.addIndex('trajets', ['prix'], {
      name: 'idx_trajets_prix',
    });
    await queryInterface.addIndex('trajets', ['statut', 'places_disponibles'], {
      name: 'idx_trajets_statut_places',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('trajets', 'idx_trajets_statut_places');
    await queryInterface.removeIndex('trajets', 'idx_trajets_prix');
    await queryInterface.removeIndex('trajets', 'idx_trajets_type');
    await queryInterface.removeIndex('trajets', 'idx_trajets_date_statut');
    await queryInterface.removeColumn('trajets', 'type');
  },
};
