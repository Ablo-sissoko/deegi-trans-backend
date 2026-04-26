'use strict';

module.exports = (sequelize, DataTypes) => {
  const RefundPolicy = sequelize.define(
    'RefundPolicy',
    {
      scope: {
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
      type_remboursement: {
        type: DataTypes.ENUM('full', 'partial', 'progressive'),
        allowNull: false,
      },
      remboursement_commission: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      mode_traitement: {
        type: DataTypes.ENUM('auto', 'manuel'),
        allowNull: false,
        defaultValue: 'manuel',
      },
      frais_annulation: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
        defaultValue: 0,
      },
      pourcentage_remboursement: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: true,
      },
      actif: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      tableName: 'refund_policies',
      underscored: false,
    },
  );

  return RefundPolicy;
};
