'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
   await queryInterface.createTable('colis', {
 
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true,
      autoIncrement: true,
  },
  expediteur_id: {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
  },
  destinataire_id: {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
  },
  compagnie_id: {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: {
        model: 'compagnies',
        key: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
  },
  agent_id: {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
  },
  nom_colis: {
      type: Sequelize.STRING,
      allowNull: false,
  },
  description_colis: {
      type: Sequelize.STRING,
      allowNull: false,
  },
  poids_colis: {
      type: Sequelize.FLOAT,
      allowNull: false,
  },
  dimensions_colis: {
      type: Sequelize.STRING,
      allowNull: false,
  },
  valeur_declaree_colis: {
      type: Sequelize.FLOAT,
      allowNull: false,
  },
  Numero_suivi_colis: {
      type: Sequelize.STRING,
      allowNull: false,
      unique: true,
  },
  statut_colis: {
      type: Sequelize.STRING,
      allowNull: false,
  },
  date_enregistrement_colis: {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
  },
  date_livraison_colis: {
      type: Sequelize.DATE,
      allowNull: false,
  },
  images_colis: {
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

  async down (queryInterface, Sequelize) {
    await queryInterface.dropTable('colis');
  }
};
