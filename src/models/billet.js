'use strict';

module.exports = (sequelize, DataTypes) => {
  const Billet = sequelize.define(
    'Billet',
    {
      reservation_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        unique: true,
      },
      trajet_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      numero_billet: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      pdf_url: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      statut: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'VALIDE',
      },
      date_expiration: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      /**
       * Le type (Aller simple / Aller-retour) est défini par le billet,
       * c'est-à-dire par l'intention du passager au moment de la réservation.
       */
      type: {
        type: DataTypes.ENUM('ALLER_SIMPLE', 'ALLER_RETOUR'),
        allowNull: false,
        defaultValue: 'ALLER_SIMPLE',
      },
      /** Prix unitaire (trajet / modèle) au moment de la réservation */
      prix_unitaire: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      /** prix_unitaire × nombre de passagers de la réservation */
      prix_total: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      /** Montant commission plateforme au moment de l’achat (ne pas recalculer) */
      commission_appliquee: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      /** Part reversée à la compagnie au moment de l’achat */
      montant_compagnie: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      /** Politique de remboursement figée à l’émission (JSON) */
      refund_policy_snapshot: {
        type: DataTypes.JSON,
        allowNull: true,
      },
    },
    {
      tableName: 'billets',
      underscored: false,
      indexes: [
        {
          name: 'idx_billets_numero_billet',
          fields: ['numero_billet'],
        },
      ],
    },
  );

  return Billet;
};
