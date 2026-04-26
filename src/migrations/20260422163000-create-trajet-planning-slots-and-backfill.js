'use strict';

function coerceJsonArray(raw) {
  if (raw == null) return [];
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    const t = raw.trim();
    if (!t) return [];
    try {
      const p = JSON.parse(t);
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  }
  return [];
}

function normalizeDays(raw) {
  return [...new Set(coerceJsonArray(raw).map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))]
    .sort((a, b) => a - b);
}

function normalizeTimes(raw) {
  return [...new Set(
    coerceJsonArray(raw)
      .map((h) => (h == null ? '' : String(h).trim()))
      .filter((h) => /^([01]\d|2[0-3]):([0-5]\d)$/.test(h)),
  )].sort();
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('trajet_planning_slots', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      trajet_planning_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'trajet_plannings', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      jour_semaine: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      heure_depart: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      bus_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'bus', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex(
      'trajet_planning_slots',
      ['trajet_planning_id', 'jour_semaine', 'heure_depart'],
      {
        unique: true,
        name: 'ux_trajet_planning_slots_day_time_planning',
      },
    );

    await queryInterface.addIndex(
      'trajet_planning_slots',
      ['jour_semaine', 'heure_depart', 'trajet_planning_id'],
      {
        name: 'idx_trajet_planning_slots_day_time_planning',
      },
    );

    const [plannings] = await queryInterface.sequelize.query(
      'SELECT id, jours_semaine, heures FROM trajet_plannings',
    );
    const [affectations] = await queryInterface.sequelize.query(
      'SELECT trajet_planning_id, heure_depart, bus_id FROM trajet_planning_bus',
    );

    const busByPlanningAndHour = new Map();
    for (const a of affectations || []) {
      const key = `${Number(a.trajet_planning_id)}|${String(a.heure_depart || '').trim()}`;
      const busId = Number(a.bus_id);
      if (!Number.isNaN(busId) && busId > 0) {
        busByPlanningAndHour.set(key, busId);
      }
    }

    const rows = [];
    const dedup = new Set();
    const now = new Date();
    for (const p of plannings || []) {
      const pid = Number(p.id);
      if (Number.isNaN(pid) || pid <= 0) continue;
      const days = normalizeDays(p.jours_semaine);
      const times = normalizeTimes(p.heures);
      for (const day of days) {
        for (const hhmm of times) {
          const busId = busByPlanningAndHour.get(`${pid}|${hhmm}`);
          if (!busId) continue;
          const k = `${pid}|${day}|${hhmm}`;
          if (dedup.has(k)) continue;
          dedup.add(k);
          rows.push({
            trajet_planning_id: pid,
            jour_semaine: day,
            heure_depart: hhmm,
            bus_id: busId,
            createdAt: now,
            updatedAt: now,
          });
        }
      }
    }

    if (rows.length > 0) {
      await queryInterface.bulkInsert('trajet_planning_slots', rows);
    }
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('trajet_planning_slots', 'idx_trajet_planning_slots_day_time_planning');
    await queryInterface.removeIndex('trajet_planning_slots', 'ux_trajet_planning_slots_day_time_planning');
    await queryInterface.dropTable('trajet_planning_slots');
  },
};
