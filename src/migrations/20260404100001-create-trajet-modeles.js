'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('trajet_modeles', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      compagnie_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'compagnies', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      ville_depart_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'villes', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      ville_arrivee_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'villes', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      prix: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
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
      'trajet_modeles',
      ['compagnie_id', 'ville_depart_id', 'ville_arrivee_id'],
      {
        unique: true,
        name: 'trajet_modeles_compagnie_depart_arrivee_unique',
      },
    );
  },

  async down(queryInterface) {
    const name = 'trajet_modeles_compagnie_depart_arrivee_unique';
    const supportName = 'trajet_modeles_compagnie_id_idx';
    const indexes = await queryInterface.showIndex('trajet_modeles');
    if (indexes.some((i) => i.name === name)) {
      if (!indexes.some((i) => i.name === supportName)) {
        await queryInterface.addIndex('trajet_modeles', ['compagnie_id'], {
          name: supportName,
        });
      }
      await queryInterface.removeIndex('trajet_modeles', name);
    }
    await queryInterface.dropTable('trajet_modeles');
  },
};
