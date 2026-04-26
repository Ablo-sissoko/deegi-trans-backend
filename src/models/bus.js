'use strict';

module.exports = (sequelize, DataTypes) => {
  const Bus = sequelize.define('Bus', {
    compagnie_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    nom_bus: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    numero_bus: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    places: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    type: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'STANDARD',
    },
    climatisation: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    wifi: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    prise_electrique: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    caracteristiques_bus: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: [],
    },
  }, {
    tableName: 'bus',
  });

  return Bus;
};
