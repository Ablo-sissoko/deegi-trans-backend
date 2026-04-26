'use strict';

module.exports = (sequelize, DataTypes) => {
  const TrajetRegle = sequelize.define(
    'TrajetRegle',
    {
      trajet_modele_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      type: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      date_debut: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      date_fin: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      valeur: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
      },
    },
    {
      tableName: 'trajet_regles',
      underscored: false,
    },
  );

  return TrajetRegle;
};
