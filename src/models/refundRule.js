'use strict';

module.exports = (sequelize, DataTypes) => {
  const RefundRule = sequelize.define(
    'RefundRule',
    {
      refund_policy_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      min_avant_depart: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      max_avant_depart: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      pourcentage_remboursement: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: false,
      },
    },
    {
      tableName: 'refund_rules',
      underscored: false,
      updatedAt: false,
    },
  );

  return RefundRule;
};
