'use strict';

module.exports = (sequelize, DataTypes) => {
  const TrajetPlanning = sequelize.define(
    'TrajetPlanning',
    {
      trajet_modele_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      jours_semaine: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      heures: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
    },
    {
      tableName: 'trajet_plannings',
      underscored: false,
    },
  );

  return TrajetPlanning;
};
