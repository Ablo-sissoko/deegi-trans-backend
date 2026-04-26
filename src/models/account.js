'use strict';

module.exports = (sequelize, DataTypes) => {
  const Account = sequelize.define(
    'Account',
    {
      type: {
        type: DataTypes.ENUM('platform', 'compagnie', 'user'),
        allowNull: false,
      },
      owner_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
    },
    {
      tableName: 'accounts',
      underscored: false,
    },
  );

  return Account;
};
