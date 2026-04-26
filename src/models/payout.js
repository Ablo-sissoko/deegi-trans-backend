'use strict';

module.exports = (sequelize, DataTypes) => {
  const Payout = sequelize.define(
    'Payout',
    {
      compagnie_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      montant: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false,
      },
      statut: {
        type: DataTypes.STRING(32),
        allowNull: false,
        defaultValue: 'pending',
      },
      methode: {
        type: DataTypes.ENUM('mobile_money', 'bank', 'cash'),
        allowNull: false,
      },
      reference_paiement: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      date_paiement: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      wallet_transaction_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      idempotency_key: {
        type: DataTypes.STRING(191),
        allowNull: true,
        unique: true,
      },
    },
    {
      tableName: 'payouts',
      underscored: false,
      updatedAt: false,
    },
  );

  return Payout;
};
