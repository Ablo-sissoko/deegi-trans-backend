'use strict';

module.exports = (sequelize, DataTypes) => {
  const TrajetPlanningSlot = sequelize.define(
    'TrajetPlanningSlot',
    {
      trajet_planning_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      jour_semaine: {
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
      tableName: 'trajet_planning_slots',
      underscored: false,
      indexes: [
        {
          name: 'ux_trajet_planning_slots_day_time_planning',
          unique: true,
          fields: ['trajet_planning_id', 'jour_semaine', 'heure_depart'],
        },
        {
          name: 'idx_trajet_planning_slots_day_time_planning',
          fields: ['jour_semaine', 'heure_depart', 'trajet_planning_id'],
        },
      ],
    },
  );

  return TrajetPlanningSlot;
};
