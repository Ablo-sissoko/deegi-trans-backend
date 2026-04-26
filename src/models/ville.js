'use strict';

module.exports = (sequelize, DataTypes) => {
  const Ville = sequelize.define(
    'Ville',
    {
      nom: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      place_id: {
        type: DataTypes.STRING(255),
        allowNull: false,
        unique: true,
      },
      latitude: {
        type: DataTypes.DECIMAL(10, 8),
        allowNull: true,
      },
      longitude: {
        type: DataTypes.DECIMAL(11, 8),
        allowNull: true,
      },
    },
    {
      tableName: 'villes',
      underscored: false,
    },
  );

  return Ville;
};
