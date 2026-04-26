'use strict';

module.exports = (sequelize, DataTypes) => {
  const Politique = sequelize.define('Politique', {
    compagnie_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    politique_embarquement: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: [],
    },
    politique_annulation: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: [],
    },
    politique_bagages: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: [],
    },
    politique_paiement: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: [],
    },
  }, {
    tableName: 'politiques',
  });

  return Politique;
};
