'use strict';

const { Op } = require('sequelize');
const {
  TrajetPlanning,
  TrajetModele,
  Trajet,
  TrajetPlanningSlot,
  Bus,
} = require('../models');
const { MAX_TRAJET_HORIZON_DAYS, DEFAULT_TRAJET_PLACES_TOTAL } = require('../config/businessRules');

/** 1 = lundi … 7 = dimanche (aligné sur trajetPlanningFields). */
function isoWeekdayMonToSun(d) {
  const js = d.getDay();
  return js === 0 ? 7 : js;
}

function formatLocalDateOnly(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}


/**
 * Crée les trajets manquants pour chaque planning (modèle avec planning) sur la fenêtre [aujourd’hui … +MAX-1 jours].
 * Évite les doublons via findOne (index unique modele+date+heure en secours).
 */
async function runGenerateTrajetsFromPlanning() {
  const plannings = await TrajetPlanning.findAll({
    include: [
      { model: TrajetModele, as: 'trajetModele', required: true },
      { model: TrajetPlanningSlot, as: 'slots', required: false, include: [{ model: Bus, as: 'bus' }] },
    ],
  });

  const today = new Date();
  const horizonDates = [];
  for (let i = 0; i < MAX_TRAJET_HORIZON_DAYS; i++) {
    horizonDates.push(formatLocalDateOnly(new Date(today.getFullYear(), today.getMonth(), today.getDate() + i)));
  }
  const startDate = horizonDates[0];
  const endDate = horizonDates[horizonDates.length - 1];

  // Charge d'un coup tous les trajets déjà générés sur l'horizon pour éviter
  // les requêtes N+1 (findOne dans chaque boucle jour x heure).
  const modeleIds = [...new Set(plannings.map((p) => Number(p.trajet_modele_id)).filter(Boolean))];
  const existingByModele = new Map();
  if (modeleIds.length > 0 && startDate && endDate) {
    const existingRows = await Trajet.findAll({
      attributes: ['trajet_modele_id', 'date_depart', 'heure_depart'],
      where: {
        trajet_modele_id: { [Op.in]: modeleIds },
        date_depart: { [Op.between]: [startDate, endDate] },
      },
    });
    for (const row of existingRows) {
      const modeId = Number(row.trajet_modele_id);
      if (!existingByModele.has(modeId)) {
        existingByModele.set(modeId, new Set());
      }
      existingByModele.get(modeId).add(`${row.date_depart}_${row.heure_depart}`);
    }
  }

  let created = 0;
  let skipped = 0;

  for (const p of plannings) {
    const modele = p.trajetModele;
    if (!modele) continue;
    const slots = Array.isArray(p.slots) ? p.slots : [];
    if (slots.length === 0) continue;

    const prix = modele.prix;
    const modeId = Number(p.trajet_modele_id);
    if (!existingByModele.has(modeId)) {
      existingByModele.set(modeId, new Set());
    }
    const existingSet = existingByModele.get(modeId);
    const rowsToCreate = [];

    for (let i = 0; i < MAX_TRAJET_HORIZON_DAYS; i++) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      const day = isoWeekdayMonToSun(d);
      const dateStr = formatLocalDateOnly(d);
      const daySlots = slots.filter((s) => Number(s.jour_semaine) === day);
      if (daySlots.length === 0) continue;

      for (const s of daySlots) {
        const h = String(s.heure_depart || '').trim();
        if (!h) continue;
        const bus = s.bus || null;
        const placesTotal = Number(bus?.places || DEFAULT_TRAJET_PLACES_TOTAL);
        const key = `${dateStr}_${h}`;
        if (existingSet.has(key)) {
          skipped += 1;
          continue;
        }
        existingSet.add(key);
        rowsToCreate.push({
          trajet_modele_id: p.trajet_modele_id,
          trajet_planning_id: p.id,
          bus_id: bus?.id || null,
          date_depart: dateStr,
          heure_depart: h,
          prix,
          places_total: placesTotal,
          places_disponibles: placesTotal,
          statut: 'OUVERT',
        });
      }
    }

    if (rowsToCreate.length > 0) {
      try {
        await Trajet.bulkCreate(rowsToCreate);
        created += rowsToCreate.length;
      } catch (e) {
        if (e.name !== 'SequelizeUniqueConstraintError') {
          throw e;
        }
        // Conflit concurrent: fallback ligne par ligne pour conserver un comptage correct.
        for (const row of rowsToCreate) {
          try {
            await Trajet.create(row);
            created += 1;
          } catch (rowErr) {
            if (rowErr.name === 'SequelizeUniqueConstraintError') {
              skipped += 1;
            } else {
              throw rowErr;
            }
          }
        }
      }
    }
  }

  return { created, skipped };
}

module.exports = { runGenerateTrajetsFromPlanning };
