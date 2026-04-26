'use strict';

module.exports = (sequelize, DataTypes) => {
  const TrajetException = sequelize.define(
    'TrajetException',
    {
      trajet_modele_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      type: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'ANNULATION',
      },
    },
    {
      tableName: 'trajet_exceptions',
      underscored: false,
    },
  );

  return TrajetException;
};
