'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('colis').catch(() => null);
    if (!table || table.agent_id) {
      return;
    }

    await queryInterface.addColumn('colis', 'agent_id', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: {
        model: 'users',
        key: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    });
  },

  async down(queryInterface) {
    const table = await queryInterface.describeTable('colis').catch(() => null);
    if (!table || !table.agent_id) {
      return;
    }
    await queryInterface.removeColumn('colis', 'agent_id');
  },
};
