'use strict';

/**
 * Pour les bases déjà migrées sans l’index unique sur trajet_modeles.
 */
module.exports = {
  async up(queryInterface) {
    const indexes = await queryInterface.showIndex('trajet_modeles');
    const name = 'trajet_modeles_compagnie_depart_arrivee_unique';
    if (indexes.some((i) => i.name === name)) {
      return;
    }
    await queryInterface.addIndex(
      'trajet_modeles',
      ['compagnie_id', 'ville_depart_id', 'ville_arrivee_id'],
      {
        unique: true,
        name,
      },
    );
  },

  async down(queryInterface) {
    const name = 'trajet_modeles_compagnie_depart_arrivee_unique';
    const supportName = 'trajet_modeles_compagnie_id_idx';
    const indexes = await queryInterface.showIndex('trajet_modeles');
    if (!indexes.some((i) => i.name === name)) {
      return;
    }
    // L’index unique sert aussi de support à la FK compagnie_id ; sans index sur compagnie_id, MySQL/MariaDB refuse le DROP.
    if (!indexes.some((i) => i.name === supportName)) {
      await queryInterface.addIndex('trajet_modeles', ['compagnie_id'], {
        name: supportName,
      });
    }
    await queryInterface.removeIndex('trajet_modeles', name);
  },
};
