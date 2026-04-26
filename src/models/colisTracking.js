'use strict';

module.exports = (sequelize, DataTypes) => {
  const ColisTracking = sequelize.define(
    'ColisTracking',
    {
      colis_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      statut: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      description: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      location: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      tableName: 'colis_trackings',
      underscored: false,
    },
  );

  return ColisTracking;
};

