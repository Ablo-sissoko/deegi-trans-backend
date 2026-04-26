'use strict';

const {
  TrajetPlanning,
  TrajetPlanningSlot,
  TrajetModele,
  Ville,
  Bus,
  TrajetPlanningBus,
} = require('../models');
const { assertStaffForCompagnie } = require('../utils/staffCompagnie');
const {
  normalizeJoursSemaine,
  normalizeHeures,
} = require('../utils/trajetPlanningFields');

async function loadModeleStaff(req, modeleId) {
  const mid = Number(modeleId);
  if (!mid || Number.isNaN(mid)) return { ok: false, status: 400, message: 'trajet_modele_id invalide' };
  const modele = await TrajetModele.findByPk(mid);
  if (!modele) return { ok: false, status: 404, message: 'Modèle de trajet introuvable' };
  const staff = await assertStaffForCompagnie(req, modele.compagnie_id);
  if (!staff.ok) return { ok: false, status: staff.status, message: staff.message };
  return { ok: true, modele };
}

function normalizeSlotsPayload(rawSlots) {
  if (!Array.isArray(rawSlots) || rawSlots.length === 0) {
    return {
      error: 'slots doit être un tableau non vide ({ jour_semaine, heure_depart, bus_id })',
    };
  }

  const slots = [];
  const dedup = new Set();
  for (const item of rawSlots) {
    const day = Number(item?.jour_semaine);
    const heure = String(item?.heure_depart || '').trim();
    const busId = Number(item?.bus_id);
    if (!Number.isInteger(day) || day < 1 || day > 7) {
      return { error: 'jour_semaine invalide (attendu 1..7)' };
    }
    if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(heure)) {
      return { error: `heure_depart invalide (${heure})` };
    }
    if (Number.isNaN(busId) || busId <= 0) {
      return { error: `bus_id invalide pour ${day}/${heure}` };
    }
    const key = `${day}|${heure}`;
    if (dedup.has(key)) {
      return { error: `slot dupliqué (${day}/${heure})` };
    }
    dedup.add(key);
    slots.push({
      jour_semaine: day,
      heure_depart: heure,
      bus_id: busId,
    });
  }

  slots.sort((a, b) => {
    if (a.jour_semaine !== b.jour_semaine) return a.jour_semaine - b.jour_semaine;
    return String(a.heure_depart).localeCompare(String(b.heure_depart), 'fr');
  });

  return { value: slots };
}

function derivePlanningFieldsFromSlots(slots) {
  const jours = [...new Set(slots.map((s) => Number(s.jour_semaine)))].sort((a, b) => a - b);
  const heures = [...new Set(slots.map((s) => String(s.heure_depart).trim()))].sort();

  const byHeure = new Map();
  for (const s of slots) {
    const h = String(s.heure_depart).trim();
    const busId = Number(s.bus_id);
    if (!byHeure.has(h)) {
      byHeure.set(h, busId);
      continue;
    }
    if (byHeure.get(h) !== busId) {
      return {
        error:
          `Bus incohérent pour l'heure ${h}. ` +
          'Le système actuel impose un bus unique par heure sur ce planning.',
      };
    }
  }

  const busAffectations = [...byHeure.entries()]
    .map(([heure_depart, bus_id]) => ({ heure_depart, bus_id }))
    .sort((a, b) => String(a.heure_depart).localeCompare(String(b.heure_depart), 'fr'));

  return { value: { jours, heures, busAffectations } };
}

function buildSlotsFromLegacyPayload({ jours_semaine, heures, bus_affectations }) {
  if (!Array.isArray(jours_semaine) || !Array.isArray(heures)) {
    return { error: 'jours_semaine et heures doivent être des tableaux' };
  }
  const jRes = normalizeJoursSemaine(jours_semaine);
  if (jRes.error) return { error: jRes.error };
  const hRes = normalizeHeures(heures);
  if (hRes.error) return { error: hRes.error };
  if (!Array.isArray(bus_affectations)) {
    return { error: 'bus_affectations doit être un tableau' };
  }
  if (bus_affectations.length !== hRes.value.length) {
    return { error: 'Le nombre de bus_affectations doit être égal au nombre d\'heures' };
  }

  const byHeure = new Map();
  for (const item of bus_affectations) {
    const heure = String(item?.heure_depart || '').trim();
    const busId = Number(item?.bus_id);
    if (!heure || Number.isNaN(busId) || busId <= 0) {
      return { error: 'Chaque affectation doit contenir heure_depart et bus_id valides' };
    }
    if (!hRes.value.includes(heure)) {
      return { error: `Heure ${heure} absente du planning` };
    }
    if (byHeure.has(heure)) {
      return { error: `Heure dupliquée dans les affectations (${heure})` };
    }
    byHeure.set(heure, busId);
  }

  const missing = hRes.value.filter((h) => !byHeure.has(h));
  if (missing.length > 0) {
    return { error: `Aucun bus affecté pour: ${missing.join(', ')}` };
  }

  const slots = [];
  for (const day of jRes.value) {
    for (const heure of hRes.value) {
      slots.push({
        jour_semaine: day,
        heure_depart: heure,
        bus_id: byHeure.get(heure),
      });
    }
  }
  return { value: slots };
}

async function validateCompanyBuses({ slots, compagnieId }) {
  const busIds = [...new Set(slots.map((s) => Number(s.bus_id)).filter((n) => !Number.isNaN(n) && n > 0))];
  const buses = await Bus.findAll({ where: { id: busIds, compagnie_id: compagnieId } });
  if (buses.length !== busIds.length) {
    return { ok: false, message: 'Un ou plusieurs bus ne sont pas rattachés à la compagnie du modèle' };
  }
  return { ok: true };
}

async function upsertPlanningDerivedData({ planningId, slots }) {
  const derivedRes = derivePlanningFieldsFromSlots(slots);
  if (derivedRes.error) {
    return { ok: false, message: derivedRes.error };
  }
  const { jours, heures, busAffectations } = derivedRes.value;
  await TrajetPlanning.update(
    {
      jours_semaine: jours,
      heures,
    },
    { where: { id: planningId } },
  );
  await TrajetPlanningSlot.destroy({ where: { trajet_planning_id: planningId } });
  await TrajetPlanningBus.destroy({ where: { trajet_planning_id: planningId } });

  await TrajetPlanningSlot.bulkCreate(
    slots.map((s) => ({
      trajet_planning_id: planningId,
      jour_semaine: s.jour_semaine,
      heure_depart: s.heure_depart,
      bus_id: s.bus_id,
    })),
  );
  await TrajetPlanningBus.bulkCreate(
    busAffectations.map((x) => ({
      trajet_planning_id: planningId,
      heure_depart: x.heure_depart,
      bus_id: x.bus_id,
    })),
  );
  return {
    ok: true,
    value: {
      jours,
      heures,
      busAffectations,
    },
  };
}

function planningNestedInclude() {
  return [
    { model: TrajetPlanningBus, as: 'busAffectations', include: [{ model: Bus, as: 'bus' }] },
    { model: TrajetPlanningSlot, as: 'slots', include: [{ model: Bus, as: 'bus' }] },
  ];
}

const createTrajetPlanning = async (req, res) => {
  try {
    const { trajet_modele_id, jours_semaine, heures, bus_affectations, slots } = req.body || {};
    const gate = await loadModeleStaff(req, trajet_modele_id);
    if (!gate.ok) return res.status(gate.status).json({ message: gate.message });

    const slotRes = Array.isArray(slots)
      ? normalizeSlotsPayload(slots)
      : buildSlotsFromLegacyPayload({ jours_semaine, heures, bus_affectations });
    if (slotRes.error) return res.status(400).json({ message: slotRes.error });

    const busValid = await validateCompanyBuses({
      slots: slotRes.value,
      compagnieId: gate.modele.compagnie_id,
    });
    if (!busValid.ok) return res.status(400).json({ message: busValid.message });

    const derivedRes = derivePlanningFieldsFromSlots(slotRes.value);
    if (derivedRes.error) return res.status(400).json({ message: derivedRes.error });
    const { jours, heures: heuresCanon } = derivedRes.value;

    const existing = await TrajetPlanning.findOne({
      where: { trajet_modele_id: gate.modele.id },
    });
    if (existing) {
      return res.status(409).json({
        message: 'Un planning existe déjà pour ce modèle de trajet (un seul planning par modèle)',
      });
    }

    const p = await TrajetPlanning.create({
      trajet_modele_id: gate.modele.id,
      jours_semaine: jours,
      heures: heuresCanon,
    });
    const upsert = await upsertPlanningDerivedData({ planningId: p.id, slots: slotRes.value });
    if (!upsert.ok) return res.status(400).json({ message: upsert.message });

    const created = await TrajetPlanning.findByPk(p.id, {
      include: planningNestedInclude(),
    });
    return res.status(201).json({ message: 'Planning créé', trajetPlanning: created });
  } catch (e) {
    if (e.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({
        message: 'Un planning existe déjà pour ce modèle de trajet (un seul planning par modèle)',
      });
    }
    return res.status(500).json({ message: e.message });
  }
};

const getPlanningsByModele = async (req, res) => {
  try {
    const mid = Number.parseInt(req.params.trajetModeleId, 10);
    if (Number.isNaN(mid)) return res.status(400).json({ message: 'Identifiant invalide' });
    const modele = await TrajetModele.findByPk(mid, {
      attributes: ['id', 'compagnie_id', 'ville_depart_id', 'ville_arrivee_id', 'prix'],
      include: [
        { model: Ville, as: 'villeDepart', attributes: ['id', 'nom'] },
        { model: Ville, as: 'villeArrivee', attributes: ['id', 'nom'] },
      ],
    });
    if (!modele) return res.status(404).json({ message: 'Modèle introuvable' });
    const list = await TrajetPlanning.findAll({
      where: { trajet_modele_id: mid },
      include: planningNestedInclude(),
      order: [['id', 'ASC']],
    });
    return res.status(200).json({
      trajetModele: {
        id: modele.id,
        compagnie_id: modele.compagnie_id,
        ville_depart_id: modele.ville_depart_id,
        ville_arrivee_id: modele.ville_arrivee_id,
        ville_depart_nom: modele.villeDepart?.nom || '',
        ville_arrivee_nom: modele.villeArrivee?.nom || '',
        prix: Number(modele.prix || 0),
      },
      trajetPlannings: list,
    });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

const getPlanningsByCompagnie = async (req, res) => {
  try {
    const cid = Number(req.params.compagnieId);
    if (!cid || Number.isNaN(cid)) {
      return res.status(400).json({ message: 'compagnie_id invalide' });
    }

    const modeles = await TrajetModele.findAll({
      where: { compagnie_id: cid },
      attributes: ['id', 'compagnie_id', 'ville_depart_id', 'ville_arrivee_id', 'prix'],
      include: [
        { model: Ville, as: 'villeDepart', attributes: ['id', 'nom'] },
        { model: Ville, as: 'villeArrivee', attributes: ['id', 'nom'] },
        {
          model: TrajetPlanning,
          as: 'plannings',
          include: planningNestedInclude(),
        },
      ],
      order: [['id', 'ASC']],
    });

    const result = modeles.map((m) => ({
      trajetModele: {
        id: m.id,
        compagnie_id: m.compagnie_id,
        ville_depart_id: m.ville_depart_id,
        ville_arrivee_id: m.ville_arrivee_id,
        ville_depart_nom: m.villeDepart?.nom || '',
        ville_arrivee_nom: m.villeArrivee?.nom || '',
        prix: Number(m.prix || 0),
      },
      trajetPlannings: m.plannings || [],
    }));

    return res.status(200).json({ data: result });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

const updateTrajetPlanning = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ message: 'Identifiant invalide' });
    const row = await TrajetPlanning.findByPk(id, {
      include: planningNestedInclude(),
    });
    if (!row) return res.status(404).json({ message: 'Planning introuvable' });

    const gate = await loadModeleStaff(req, row.trajet_modele_id);
    if (!gate.ok) return res.status(gate.status).json({ message: gate.message });

    const currentSlots = Array.isArray(row.slots)
      ? row.slots.map((s) => ({
          jour_semaine: Number(s.jour_semaine),
          heure_depart: String(s.heure_depart || '').trim(),
          bus_id: Number(s.bus_id),
        }))
      : [];

    const currentDerived = derivePlanningFieldsFromSlots(currentSlots);
    if (currentDerived.error) {
      return res.status(400).json({ message: currentDerived.error });
    }

    const hasLegacyInput =
      req.body?.jours_semaine != null ||
      req.body?.heures != null ||
      req.body?.bus_affectations != null;
    const hasSlotsInput = Array.isArray(req.body?.slots);
    if (!hasSlotsInput && !hasLegacyInput) {
      return res.status(400).json({ message: 'Aucun champ à mettre à jour' });
    }

    const slotRes = hasSlotsInput
      ? normalizeSlotsPayload(req.body.slots)
      : buildSlotsFromLegacyPayload({
          jours_semaine: req.body?.jours_semaine ?? currentDerived.value.jours,
          heures: req.body?.heures ?? currentDerived.value.heures,
          bus_affectations: req.body?.bus_affectations ?? currentDerived.value.busAffectations,
        });
    if (slotRes.error) return res.status(400).json({ message: slotRes.error });

    const busValid = await validateCompanyBuses({
      slots: slotRes.value,
      compagnieId: gate.modele.compagnie_id,
    });
    if (!busValid.ok) return res.status(400).json({ message: busValid.message });

    const upsert = await upsertPlanningDerivedData({
      planningId: row.id,
      slots: slotRes.value,
    });
    if (!upsert.ok) return res.status(400).json({ message: upsert.message });

    const fresh = await TrajetPlanning.findByPk(row.id, {
      include: planningNestedInclude(),
    });
    return res.status(200).json({ message: 'Planning mis à jour', trajetPlanning: fresh });
  } catch (e) {
    if (e.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({
        message: 'Un planning existe déjà pour ce modèle de trajet (un seul planning par modèle)',
      });
    }
    return res.status(500).json({ message: e.message });
  }
};

const deleteTrajetPlanning = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ message: 'Identifiant invalide' });
    const row = await TrajetPlanning.findByPk(id);
    if (!row) return res.status(404).json({ message: 'Planning introuvable' });

    const gate = await loadModeleStaff(req, row.trajet_modele_id);
    if (!gate.ok) return res.status(gate.status).json({ message: gate.message });

    await row.destroy();
    return res.status(200).json({ message: 'Planning supprimé' });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

module.exports = {
  createTrajetPlanning,
  getPlanningsByModele,
  getPlanningsByCompagnie,
  updateTrajetPlanning,
  deleteTrajetPlanning,
};
