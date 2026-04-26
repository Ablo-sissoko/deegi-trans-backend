'use strict';

module.exports = (sequelize, DataTypes) => {
  const Commission = sequelize.define(
    'Commission',
    {
      type: {
        type: DataTypes.ENUM('global', 'compagnie', 'trajet'),
        allowNull: false,
      },
      compagnie_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      trajet_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      type_calcul: {
        type: DataTypes.ENUM('percentage', 'fixe', 'hybride'),
        allowNull: false,
      },
      pourcentage: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: true,
      },
      montant_fixe: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
      },
      date_debut: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      date_fin: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      actif: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      tableName: 'commissions',
      underscored: false,
    },
  );

  return Commission;
};
