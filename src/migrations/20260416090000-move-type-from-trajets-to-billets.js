'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const billetsTable = await queryInterface.describeTable('billets');
    const trajetsTable = await queryInterface.describeTable('trajets');

    // 1) Ajouter `billets.type`
    if (!billetsTable.type) {
      await queryInterface.addColumn('billets', 'type', {
        type: Sequelize.ENUM('ALLER_SIMPLE', 'ALLER_RETOUR'),
        allowNull: false,
        defaultValue: 'ALLER_SIMPLE',
      });
    }

    // 2) Si `trajets.type` existe encore, copier vers `billets.type`
    if (trajetsTable.type) {
      // On copie depuis les trajets existants vers les billets.
      // (billets.trajet_id -> trajets.id)
      await queryInterface.sequelize.query(
        `
        UPDATE billets b
        JOIN trajets t ON t.id = b.trajet_id
        SET b.type = t.type
        `,
      );
    }

    // 3) Supprimer `trajets.type` (optionnel mais conforme à la demande)
    if (trajetsTable.type) {
      // Supprime l'index si nécessaire
      try {
        const indexes = await queryInterface.showIndex('trajets');
        const idx = indexes.find((i) => i.name === 'idx_trajets_type');
        if (idx) {
          await queryInterface.removeIndex('trajets', idx.name);
        }
      } catch {
        // ignore si l'index n'existe pas
      }
      await queryInterface.removeColumn('trajets', 'type');
    }
  },

  async down(queryInterface, Sequelize) {
    const billetsTable = await queryInterface.describeTable('billets');
    const trajetsTable = await queryInterface.describeTable('trajets');

    // 1) Recréer `trajets.type`
    if (!trajetsTable.type) {
      await queryInterface.addColumn('trajets', 'type', {
        type: Sequelize.ENUM('ALLER_SIMPLE', 'ALLER_RETOUR'),
        allowNull: false,
        defaultValue: 'ALLER_SIMPLE',
      });
    }

    // 2) Restaurer depuis `billets.type` (si possible)
    // (trajets.id -> billets.trajet_id)
    try {
      await queryInterface.sequelize.query(
        `
        UPDATE trajets t
        JOIN billets b ON b.trajet_id = t.id
        SET t.type = b.type
        `,
      );
    } catch {
      // ignore
    }

    // 3) Supprimer `billets.type` si présent
    if (billetsTable.type) {
      await queryInterface.removeColumn('billets', 'type');
    }
  },
};

