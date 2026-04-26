'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('bus', 'type', {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: 'STANDARD',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('bus', 'type');
  },
};

