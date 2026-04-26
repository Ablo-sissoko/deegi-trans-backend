'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('historique_recherches', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      ville_depart_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'villes', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      ville_arrivee_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'villes', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      texte: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      type_recherche: {
        type: Sequelize.ENUM('ville', 'trajet'),
        allowNull: false,
        defaultValue: 'trajet',
      },
      nombre_recherches: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      derniere_recherche: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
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

    await queryInterface.addIndex('historique_recherches', ['user_id'], {
      name: 'idx_historique_user',
    });
    await queryInterface.addIndex(
      'historique_recherches',
      ['user_id', 'ville_depart_id', 'ville_arrivee_id'],
      {
        name: 'idx_historique_user_dep_arr',
        unique: true,
      },
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('historique_recherches');
  },
};
