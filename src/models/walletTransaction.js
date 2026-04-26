'use strict';

module.exports = (sequelize, DataTypes) => {
  const WalletTransaction = sequelize.define(
    'WalletTransaction',
    {
      wallet_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      type: {
        type: DataTypes.ENUM('credit', 'debit'),
        allowNull: false,
      },
      montant: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false,
      },
      balance_avant: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false,
      },
      balance_apres: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false,
      },
      transaction_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      description: {
        type: DataTypes.STRING(512),
        allowNull: true,
      },
      metadata: {
        type: DataTypes.JSON,
        allowNull: true,
      },
    },
    {
      tableName: 'wallet_transactions',
      underscored: false,
      updatedAt: false,
    },
  );

  return WalletTransaction;
};
