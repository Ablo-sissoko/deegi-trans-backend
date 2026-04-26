'use strict';

/**
 * Un seul planning par trajet_modele_id.
 * Supprime les doublons (on garde l’id le plus petit par modèle).
 */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`
      DELETE t1 FROM trajet_plannings t1
      INNER JOIN trajet_plannings t2
        ON t1.trajet_modele_id = t2.trajet_modele_id
        AND t1.id > t2.id
    `);

    const indexes = await queryInterface.showIndex('trajet_plannings');
    const name = 'trajet_plannings_trajet_modele_id_unique';
    if (indexes.some((i) => i.name === name)) {
      return;
    }
    await queryInterface.addIndex('trajet_plannings', ['trajet_modele_id'], {
      unique: true,
      name,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('trajet_plannings', 'trajet_plannings_trajet_modele_id_unique');
  },
};
