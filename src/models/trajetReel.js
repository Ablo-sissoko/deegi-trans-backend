'use strict';

module.exports = (sequelize, DataTypes) => {
  const Trajet = sequelize.define(
    'Trajet',
    {
      trajet_modele_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      date_depart: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      heure_depart: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      trajet_planning_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      bus_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      prix: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
      },
      places_total: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 50,
      },
      places_disponibles: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      statut: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'OUVERT',
      },
    },
    {
      tableName: 'trajets',
      underscored: false,
    },
  );

  return Trajet;
};
