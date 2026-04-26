'use strict';

module.exports = (sequelize, DataTypes) => {
  const Avis = sequelize.define('Avis', {
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    compagnie_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    etoiles: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 5,
    },
    commentaire: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  }, {
    tableName: 'avis',
  });

  return Avis;
};
