'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('politiques', {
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
      politique_embarquement: {
        type: Sequelize.JSON,
        allowNull: false,
        defaultValue: [],
      },
      politique_annulation: {
        type: Sequelize.JSON,
        allowNull: false,
        defaultValue: [],
      },
      politique_bagages: {
        type: Sequelize.JSON,
        allowNull: false,
        defaultValue: [],
      },
      politique_paiement: {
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
    await queryInterface.dropTable('politiques');
  },
};
