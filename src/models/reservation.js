'use strict';

module.exports = (sequelize, DataTypes) => {
  const Reservation = sequelize.define(
    'Reservation',
    {
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      trajet_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      nombre_places: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      statut: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'CONFIRME',
      },
    },
    {
      tableName: 'reservations',
      underscored: false,
    },
  );

  return Reservation;
};
