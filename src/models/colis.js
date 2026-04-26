'use strict';

module.exports = (sequelize, DataTypes) => {
  const Colis = sequelize.define(
    'Colis',
    {
      expediteur_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      destinataire_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      compagnie_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      agent_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      nom_colis: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      description_colis: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      poids_colis: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      dimensions_colis: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      valeur_declaree_colis: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      Numero_suivi_colis: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      statut_colis: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      date_enregistrement_colis: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: sequelize.literal('CURRENT_TIMESTAMP'),
      },
      date_livraison_colis: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      images_colis: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
    },
    {
      tableName: 'colis',
      underscored: false,
    },
  );

  return Colis;
};
