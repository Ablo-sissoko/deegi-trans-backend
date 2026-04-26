'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('compagnies', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      nom_compagnie: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      slogan_compagnie: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      description_compagnie: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      adresse_compagnie: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      telephone_compagnie: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      email_compagnie: {
        type: Sequelize.STRING,
        allowNull: false,
        unique: true,
      },
      site_web_compagnie: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      logo_compagnie: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      banner_compagnie: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      galeri_images_compagnie: {
        type: Sequelize.JSON,
        allowNull: false,
        defaultValue: [],
      },
      politique_embarquement_compagnie: {
        type: Sequelize.JSON,
        allowNull: true,
        defaultValue: [],
      },
      politique_annulation_compagnie: {
        type: Sequelize.JSON,
        allowNull: true,
        defaultValue: [],
      },
      politique_bagages_compagnie: {
        type: Sequelize.JSON,
        allowNull: true,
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
    await queryInterface.dropTable('compagnies');
  },
};
