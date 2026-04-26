'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('bus', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      compagnie_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'compagnies',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      nom_bus: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      numero_bus: {
        type: Sequelize.STRING,
        allowNull: false,
        unique: true,
      },
      places: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      climatisation: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      wifi: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      prise_electrique: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      caracteristiques_bus: {
        type: Sequelize.JSON,
        allowNull: false,
        defaultValue: [],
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
  },

  async down(queryInterface) {
    await queryInterface.dropTable('bus');
  },
};
