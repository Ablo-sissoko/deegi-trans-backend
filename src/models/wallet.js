'use strict';

module.exports = (sequelize, DataTypes) => {
  const Wallet = sequelize.define(
    'Wallet',
    {
      account_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      balance: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false,
        defaultValue: 0,
      },
      devise: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: 'XOF',
      },
      statut: {
        type: DataTypes.ENUM('active', 'suspended'),
        allowNull: false,
        defaultValue: 'active',
      },
    },
    {
      tableName: 'wallets',
      underscored: false,
    },
  );

  return Wallet;
};
