'use strict';

const { safeJsonArray } = require('../utils/safeJsonArray');

const JSON_ARRAY_FIELDS = [
  'galeri_images_compagnie',
  'politique_embarquement_compagnie',
  'politique_annulation_compagnie',
  'politique_bagages_compagnie',
];

module.exports = (sequelize, DataTypes) => {
  const Compagnie = sequelize.define(
    'Compagnie',
    {
      nom_compagnie: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      slogan_compagnie: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      description_compagnie: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      adresse_compagnie: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      telephone_compagnie: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      email_compagnie: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      site_web_compagnie: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      logo_compagnie: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      banner_compagnie: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      galeri_images_compagnie: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: [],
      },
      politique_embarquement_compagnie: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
      },
      politique_annulation_compagnie: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
      },
      politique_bagages_compagnie: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
      },
      date_fondation_compagnie: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      nombre_employes_compagnie: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
    },
    {
      tableName: 'compagnies',
      underscored: false,
      hooks: {
        beforeValidate(instance) {
          for (const f of JSON_ARRAY_FIELDS) {
            if (Object.prototype.hasOwnProperty.call(instance.dataValues, f)) {
              instance.setDataValue(f, safeJsonArray(instance.getDataValue(f)));
            }
          }
        },
      },
    },
  );

  return Compagnie;
};
