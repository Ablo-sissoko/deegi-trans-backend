'use strict';

module.exports = (sequelize, DataTypes) => {
  const HistoriqueRecherche = sequelize.define(
    'HistoriqueRecherche',
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: {
          notNull: { msg: "L'ID utilisateur est requis" },
        },
      },
      ville_depart_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      ville_arrivee_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      texte: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      type_recherche: {
        type: DataTypes.ENUM('ville', 'trajet'),
        allowNull: false,
        defaultValue: 'trajet',
      },
      nombre_recherches: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      derniere_recherche: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      tableName: 'historique_recherches',
      timestamps: true,
      underscored: false,
      indexes: [
        { fields: ['user_id'], name: 'idx_historique_user' },
        {
          fields: ['user_id', 'ville_depart_id', 'ville_arrivee_id'],
          name: 'idx_historique_user_dep_arr',
          unique: true,
        },
      ],
    },
  );

  return HistoriqueRecherche;
};
