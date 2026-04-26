'use strict';

/**
 * Remplace NULL par un tableau JSON vide. Compatible MySQL et MariaDB
 * (pas de CAST(... AS JSON) ni JSON_VALID, refusés ou limités selon les versions MariaDB).
 */
const COLS = [
  'politique_embarquement_compagnie',
  'politique_annulation_compagnie',
  'politique_bagages_compagnie',
];

module.exports = {
  async up(queryInterface) {
    const dialect = queryInterface.sequelize.getDialect();
    if (dialect !== 'mysql' && dialect !== 'mariadb') return;

    for (const col of COLS) {
      await queryInterface.sequelize.query(
        `UPDATE compagnies SET \`${col}\` = '[]' WHERE \`${col}\` IS NULL`,
      );
    }
  },

  async down() {},
};
