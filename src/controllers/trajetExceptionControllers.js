'use strict';

const { TrajetException, TrajetModele } = require('../models');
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
 * POST /api/trajet-exceptions
 * Body: { trajet_modele_id, date: "YYYY-MM-DD", type?: "ANNULATION" | ... }
 */
const createTrajetException = async (req, res) => {
  try {
    const { trajet_modele_id, date, type } = req.body;
    const gate = await loadModeleStaff(req, trajet_modele_id);
    if (!gate.ok) return res.status(gate.status).json({ message: gate.message });

    const dateNorm = parseYmd(date);
    if (!dateNorm) {
      return res.status(400).json({ message: 'date invalide (attendu YYYY-MM-DD)' });
    }

    const typeNorm = type ? String(type).trim().toUpperCase() : 'ANNULATION';
    if (!typeNorm) {
      return res.status(400).json({ message: 'type ne peut pas être vide' });
    }

    const existing = await TrajetException.findOne({
      where: {
        trajet_modele_id: gate.modele.id,
        date: dateNorm,
      },
    });
    if (existing) {
      return res.status(409).json({
        message: 'Une exception existe déjà pour ce modèle à cette date',
        trajetException: existing,
      });
    }

    const ex = await TrajetException.create({
      trajet_modele_id: gate.modele.id,
      date: dateNorm,
      type: typeNorm,
    });
    return res.status(201).json({ message: 'Exception enregistrée', trajetException: ex });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

/**
 * GET /api/trajet-exceptions/modele/:trajetModeleId (JWT agent/admin de la compagnie du modèle)
 */
const getExceptionsByModele = async (req, res) => {
  try {
    const mid = Number.parseInt(req.params.trajetModeleId, 10);
    if (Number.isNaN(mid)) return res.status(400).json({ message: 'Identifiant invalide' });
    const gate = await loadModeleStaff(req, mid);
    if (!gate.ok) return res.status(gate.status).json({ message: gate.message });

    const list = await TrajetException.findAll({
      where: { trajet_modele_id: mid },
      order: [['date', 'ASC']],
    });
    return res.status(200).json({ trajetExceptions: list });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

const deleteTrajetException = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ message: 'Identifiant invalide' });
    const row = await TrajetException.findByPk(id);
    if (!row) return res.status(404).json({ message: 'Exception introuvable' });

    const gate = await loadModeleStaff(req, row.trajet_modele_id);
    if (!gate.ok) return res.status(gate.status).json({ message: gate.message });

    await row.destroy();
    return res.status(200).json({ message: 'Exception supprimée' });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

module.exports = {
  createTrajetException,
  getExceptionsByModele,
  deleteTrajetException,
};
