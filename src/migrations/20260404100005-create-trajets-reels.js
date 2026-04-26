'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('trajets', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      trajet_modele_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'trajet_modeles', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      date_depart: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      heure_depart: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      prix: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
      },
      places_disponibles: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      statut: {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue: 'OUVERT',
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

    await queryInterface.addIndex('trajets', ['trajet_modele_id', 'date_depart', 'heure_depart'], {
      unique: true,
      name: 'trajets_modele_date_heure_unique',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('trajets', 'trajets_modele_date_heure_unique');
    await queryInterface.dropTable('trajets');
  },
};
