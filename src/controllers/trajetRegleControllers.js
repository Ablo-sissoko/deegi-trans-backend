'use strict';

const { TrajetRegle, TrajetModele } = require('../models');
const { assertStaffForCompagnie } = require('../utils/staffCompagnie');

function parseYmd(s) {
  if (s == null || typeof s !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

async function loadModeleStaff(req, modeleId) {
  const mid = Number(modeleId);
  if (!mid || Number.isNaN(mid)) return { ok: false, status: 400, message: 'trajet_modele_id invalide' };
  const modele = await TrajetModele.findByPk(mid);
  if (!modele) return { ok: false, status: 404, message: 'Modèle introuvable' };
  const staff = await assertStaffForCompagnie(req, modele.compagnie_id);
  if (!staff.ok) return { ok: false, status: staff.status, message: staff.message };
  return { ok: true, modele };
}

/**
 * POST /api/trajet-regles
 * Body: { trajet_modele_id, type: "PRIX" | ..., date_debut, date_fin?, valeur }
 */
const createTrajetRegle = async (req, res) => {
  try {
    const { trajet_modele_id, type, date_debut, date_fin, valeur } = req.body;
    const gate = await loadModeleStaff(req, trajet_modele_id);
    if (!gate.ok) return res.status(gate.status).json({ message: gate.message });

    if (!type || String(type).trim() === '') {
      return res.status(400).json({ message: 'type est requis (ex: PRIX)' });
    }
    const debut = parseYmd(date_debut);
    if (!debut) {
      return res.status(400).json({ message: 'date_debut invalide (attendu YYYY-MM-DD)' });
    }
    let fin = null;
    if (date_fin != null && String(date_fin).trim() !== '') {
      fin = parseYmd(date_fin);
      if (!fin) {
        return res.status(400).json({ message: 'date_fin invalide (attendu YYYY-MM-DD)' });
      }
      if (fin < debut) {
        return res.status(400).json({ message: 'date_fin doit être >= date_debut' });
      }
    }

    const v = Number(valeur);
    if (Number.isNaN(v)) return res.status(400).json({ message: 'valeur numérique invalide' });

    const r = await TrajetRegle.create({
      trajet_modele_id: gate.modele.id,
      type: String(type).trim().toUpperCase(),
      date_debut: debut,
      date_fin: fin,
      valeur: v,
    });
    return res.status(201).json({ message: 'Règle créée', trajetRegle: r });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

/**
 * GET /api/trajet-regles/modele/:trajetModeleId (JWT agent/admin de la compagnie du modèle)
 */
const getReglesByModele = async (req, res) => {
  try {
    const mid = Number.parseInt(req.params.trajetModeleId, 10);
    if (Number.isNaN(mid)) return res.status(400).json({ message: 'Identifiant invalide' });
    const gate = await loadModeleStaff(req, mid);
    if (!gate.ok) return res.status(gate.status).json({ message: gate.message });

    const list = await TrajetRegle.findAll({
      where: { trajet_modele_id: mid },
      order: [['date_debut', 'ASC']],
    });
    return res.status(200).json({ trajetRegles: list });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

const updateTrajetRegle = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ message: 'Identifiant invalide' });
    const row = await TrajetRegle.findByPk(id);
    if (!row) return res.status(404).json({ message: 'Règle introuvable' });

    const gate = await loadModeleStaff(req, row.trajet_modele_id);
    if (!gate.ok) return res.status(gate.status).json({ message: gate.message });

    const payload = {};
    if (req.body.type != null) payload.type = String(req.body.type).trim().toUpperCase();
    if (req.body.date_debut != null) {
      const d0 = parseYmd(req.body.date_debut);
      if (!d0) return res.status(400).json({ message: 'date_debut invalide (YYYY-MM-DD)' });
      payload.date_debut = d0;
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'date_fin')) {
      const rawFin = req.body.date_fin;
      if (rawFin == null || String(rawFin).trim() === '') {
        payload.date_fin = null;
      } else {
        const d1 = parseYmd(rawFin);
        if (!d1) return res.status(400).json({ message: 'date_fin invalide (YYYY-MM-DD)' });
        payload.date_fin = d1;
      }
    }
    if (req.body.valeur != null) {
      const v = Number(req.body.valeur);
      if (Number.isNaN(v)) return res.status(400).json({ message: 'valeur invalide' });
      payload.valeur = v;
    }
    if (Object.keys(payload).length === 0) {
      return res.status(400).json({ message: 'Aucun champ à mettre à jour' });
    }
    const nextDebut = payload.date_debut != null ? payload.date_debut : row.date_debut;
    const nextFin =
      Object.prototype.hasOwnProperty.call(payload, 'date_fin')
        ? payload.date_fin
        : row.date_fin;
    if (nextFin != null && String(nextFin) < String(nextDebut)) {
      return res.status(400).json({ message: 'date_fin doit être >= date_debut' });
    }
    await row.update(payload);
    await row.reload();
    return res.status(200).json({ message: 'Règle mise à jour', trajetRegle: row });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

const deleteTrajetRegle = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ message: 'Identifiant invalide' });
    const row = await TrajetRegle.findByPk(id);
    if (!row) return res.status(404).json({ message: 'Règle introuvable' });

    const gate = await loadModeleStaff(req, row.trajet_modele_id);
    if (!gate.ok) return res.status(gate.status).json({ message: gate.message });

    await row.destroy();
    return res.status(200).json({ message: 'Règle supprimée' });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

module.exports = {
  createTrajetRegle,
  getReglesByModele,
  updateTrajetRegle,
  deleteTrajetRegle,
};
