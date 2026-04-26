'use strict';

module.exports = (sequelize, DataTypes) => {
  const RefundRequest = sequelize.define(
    'RefundRequest',
    {
      billet_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      statut: {
        type: DataTypes.STRING(32),
        allowNull: false,
        defaultValue: 'requested',
      },
      montant_estime: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: true,
      },
      montant_final: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: true,
      },
      raison: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      traite_par: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      idempotency_key: {
        type: DataTypes.STRING(191),
        allowNull: true,
        unique: true,
      },
      cancelled_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      processed_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'refund_requests',
      underscored: false,
      updatedAt: false,
    },
  );

  return RefundRequest;
};
