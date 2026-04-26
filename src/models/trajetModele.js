'use strict';

module.exports = (sequelize, DataTypes) => {
  const TrajetModele = sequelize.define(
    'TrajetModele',
    {
      compagnie_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      ville_depart_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      ville_arrivee_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      prix: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
      },
    },
    {
      tableName: 'trajet_modeles',
      underscored: false,
    },
  );

  return TrajetModele;
};
