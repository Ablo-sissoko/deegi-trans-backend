'use strict';

module.exports = (sequelize, DataTypes) => {
  const TrajetPlanningBus = sequelize.define(
    'TrajetPlanningBus',
    {
      trajet_planning_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      heure_depart: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      bus_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
    },
    {
      tableName: 'trajet_planning_bus',
      underscored: false,
      indexes: [
        {
          name: 'ux_trajet_planning_bus_heure',
          unique: true,
          fields: ['trajet_planning_id', 'heure_depart'],
        },
        {
          name: 'ux_trajet_planning_bus_bus_unique',
          unique: true,
          fields: ['trajet_planning_id', 'bus_id'],
        },
      ],
    },
  );

  return TrajetPlanningBus;
};
