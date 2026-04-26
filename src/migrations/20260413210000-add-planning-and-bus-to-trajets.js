'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('trajets');

    if (!table.trajet_planning_id) {
      await queryInterface.addColumn('trajets', 'trajet_planning_id', {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'trajet_plannings', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      });
      await queryInterface.addIndex('trajets', ['trajet_planning_id'], {
        name: 'idx_trajets_trajet_planning_id',
      });
    }

    if (!table.bus_id) {
      await queryInterface.addColumn('trajets', 'bus_id', {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'bus', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      });
      await queryInterface.addIndex('trajets', ['bus_id'], {
        name: 'idx_trajets_bus_id',
      });
    }
  },

  async down(queryInterface) {
    const table = await queryInterface.describeTable('trajets');

    if (table.bus_id) {
      await queryInterface.removeIndex('trajets', 'idx_trajets_bus_id');
      await queryInterface.removeColumn('trajets', 'bus_id');
    }
    if (table.trajet_planning_id) {
      await queryInterface.removeIndex('trajets', 'idx_trajets_trajet_planning_id');
      await queryInterface.removeColumn('trajets', 'trajet_planning_id');
    }
  },
};
