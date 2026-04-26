'use strict';

module.exports = (sequelize, DataTypes) => {
  const FinancialTransaction = sequelize.define(
    'FinancialTransaction',
    {
      type: {
        type: DataTypes.ENUM('paiement', 'commission', 'reversement', 'remboursement'),
        allowNull: false,
      },
      sens: {
        type: DataTypes.ENUM('in', 'out'),
        allowNull: false,
      },
      montant: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false,
      },
      devise: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: 'XOF',
      },
      statut: {
        type: DataTypes.STRING(32),
        allowNull: false,
        defaultValue: 'pending',
      },
      reference_externe: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      reference_interne: {
        type: DataTypes.UUID,
        allowNull: true,
        unique: true,
      },
      idempotency_key: {
        type: DataTypes.STRING(191),
        allowNull: true,
        unique: true,
      },
      billet_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      compagnie_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      source_wallet_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      destination_wallet_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      metadata: {
        type: DataTypes.JSON,
        allowNull: true,
      },
    },
    {
      tableName: 'transactions',
      underscored: false,
      updatedAt: false,
    },
  );

  return FinancialTransaction;
};
