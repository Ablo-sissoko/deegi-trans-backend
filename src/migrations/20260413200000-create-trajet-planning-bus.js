'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('trajet_planning_bus', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      trajet_planning_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'trajet_plannings', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      heure_depart: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      bus_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'bus', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex(
      'trajet_planning_bus',
      ['trajet_planning_id', 'heure_depart'],
      {
        unique: true,
        name: 'ux_trajet_planning_bus_heure',
      },
    );
    await queryInterface.addIndex(
      'trajet_planning_bus',
      ['trajet_planning_id', 'bus_id'],
      {
        unique: true,
        name: 'ux_trajet_planning_bus_bus_unique',
      },
    );
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('trajet_planning_bus', 'ux_trajet_planning_bus_bus_unique');
    await queryInterface.removeIndex('trajet_planning_bus', 'ux_trajet_planning_bus_heure');
    await queryInterface.dropTable('trajet_planning_bus');
  },
};
