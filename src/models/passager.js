'use strict';

module.exports = (sequelize, DataTypes) => {
  const Passager = sequelize.define(
    'Passager',
    {
      reservation_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      nom: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      prenom: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    {
      tableName: 'passagers',
      underscored: false,
    },
  );

  return Passager;
};
