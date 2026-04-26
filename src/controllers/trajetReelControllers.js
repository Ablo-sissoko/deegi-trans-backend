'use strict';

const { Op } = require('sequelize');
const { Trajet, TrajetModele, Ville } = require('../models');
const cacheService = require('../services/cacheService');
const { assertStaffForCompagnie } = require('../utils/staffCompagnie');
const {
  DEFAULT_TRAJET_PLACES_TOTAL,
  assertTrajetDateWithinHorizon,
} = require('../config/businessRules');

const VILLE_ATTRS = ['id', 'nom', 'place_id', 'latitude', 'longitude'];

const includeModele = {
  model: TrajetModele,
  as: 'trajetModele',
  attributes: ['id', 'compagnie_id', 'ville_depart_id', 'ville_arrivee_id', 'prix'],
  include: [
    { model: Ville, as: 'villeDepart', attributes: VILLE_ATTRS },
    { model: Ville, as: 'villeArrivee', attributes: VILLE_ATTRS },
  ],
};

const createTrajet = async (req, res) => {
  try {
    const {
      trajet_modele_id,
      date_depart,
      heure_depart,
      places_disponibles,
      places_total,
      prix,
    } = req.body;
    const mid = Number(trajet_modele_id);
    if (!mid || Number.isNaN(mid)) {
      return res.status(400).json({ message: 'trajet_modele_id invalide' });
    }
    const modele = await TrajetModele.findByPk(mid);
    if (!modele) return res.status(404).json({ message: 'Modèle introuvable' });

    const staff = await assertStaffForCompagnie(req, modele.compagnie_id);
    if (!staff.ok) return res.status(staff.status).json({ message: staff.message });

    if (!date_depart || !heure_depart || String(heure_depart).trim() === '') {
      return res.status(400).json({ message: 'date_depart et heure_depart sont requis' });
    }
    const horizon = assertTrajetDateWithinHorizon(date_depart);
    if (!horizon.ok) return res.status(400).json({ message: horizon.message });

    const total =
      places_total != null ? Number(places_total) : DEFAULT_TRAJET_PLACES_TOTAL;
    if (Number.isNaN(total) || total < 1 || !Number.isInteger(total)) {
      return res.status(400).json({ message: 'places_total doit être un entier ≥ 1' });
    }
    const places =
      places_disponibles != null ? Number(places_disponibles) : total;
    if (Number.isNaN(places) || places < 1 || !Number.isInteger(places)) {
      return res.status(400).json({ message: 'places_disponibles doit être un entier ≥ 1' });
    }
    if (places > total) {
      return res.status(400).json({ message: 'places_disponibles ne peut pas dépasser places_total' });
    }

    let finalPrix = prix != null ? Number(prix) : Number(modele.prix);
    if (Number.isNaN(finalPrix) || finalPrix < 0) {
      return res.status(400).json({ message: 'prix invalide' });
    }

    const t = await Trajet.create({
      trajet_modele_id: mid,
      date_depart,
      heure_depart: String(heure_depart).trim(),
      prix: finalPrix,
      places_total: total,
      places_disponibles: places,
      statut: 'OUVERT',
    });

    await cacheService.clear('trajet_search');

    const full = await Trajet.findByPk(t.id, { include: [includeModele] });
    return res.status(201).json({ message: 'Trajet créé', trajet: full });
  } catch (e) {
    if (e.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({
        message: 'Un trajet existe déjà pour ce modèle, cette date et cette heure',
      });
    }
    return res.status(500).json({ message: e.message });
  }
};

const getTrajets = async (req, res) => {
  try {
    const whereTrajet = {};
    if (req.query.date_debut) {
      whereTrajet.date_depart = { ...whereTrajet.date_depart, [Op.gte]: req.query.date_debut };
    }
    if (req.query.date_fin) {
      whereTrajet.date_depart = { ...whereTrajet.date_depart, [Op.lte]: req.query.date_fin };
    }
    if (req.query.statut) {
      whereTrajet.statut = String(req.query.statut).toUpperCase();
    }

    const include = [{ ...includeModele }];
    if (req.query.compagnie_id != null && req.query.compagnie_id !== '') {
      const cid = Number(req.query.compagnie_id);
      if (Number.isNaN(cid)) return res.status(400).json({ message: 'compagnie_id invalide' });
      include[0].where = { compagnie_id: cid };
      include[0].required = true;
    }

    const list = await Trajet.findAll({
      where: whereTrajet,
      include,
      order: [
        ['date_depart', 'ASC'],
        ['heure_depart', 'ASC'],
      ],
    });
    return res.status(200).json({ trajets: list });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

const getTrajetById = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ message: 'Identifiant invalide' });
    const t = await Trajet.findByPk(id, { include: [includeModele] });
    if (!t) return res.status(404).json({ message: 'Trajet introuvable' });
    return res.status(200).json({ trajet: t });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

const getTrajetsByModeleAndDate = async (req, res) => {
  try {
    const mid = Number.parseInt(req.params.trajetModeleId, 10);
    const date = String(req.body?.date || '').trim();

    if (Number.isNaN(mid)) {
      return res.status(400).json({ message: 'trajetModeleId invalide' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ message: 'date invalide (format attendu: YYYY-MM-DD)' });
    }

    const modele = await TrajetModele.findByPk(mid, {
      attributes: ['id', 'compagnie_id', 'ville_depart_id', 'ville_arrivee_id', 'prix'],
      include: [
        { model: Ville, as: 'villeDepart', attributes: VILLE_ATTRS },
        { model: Ville, as: 'villeArrivee', attributes: VILLE_ATTRS },
      ],
    });
    if (!modele) return res.status(404).json({ message: 'Modèle introuvable' });

    const trajets = await Trajet.findAll({
      where: {
        trajet_modele_id: mid,
        date_depart: date,
      },
      include: [{ ...includeModele }],
      order: [['heure_depart', 'ASC']],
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
      date,
      trajets,
    });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

const updateTrajet = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ message: 'Identifiant invalide' });
    const t = await Trajet.findByPk(id, { include: [includeModele] });
    if (!t) return res.status(404).json({ message: 'Trajet introuvable' });

    const cid = t.trajetModele.compagnie_id;
    const staff = await assertStaffForCompagnie(req, cid);
    if (!staff.ok) return res.status(staff.status).json({ message: staff.message });

    const payload = {};
    if (req.body.prix != null) {
      const p = Number(req.body.prix);
      if (Number.isNaN(p) || p < 0) return res.status(400).json({ message: 'prix invalide' });
      payload.prix = p;
    }
    if (req.body.places_total != null) {
      const pt = Number(req.body.places_total);
      if (Number.isNaN(pt) || pt < 1 || !Number.isInteger(pt)) {
        return res.status(400).json({ message: 'places_total invalide' });
      }
      payload.places_total = pt;
    }
    if (req.body.places_disponibles != null) {
      const pl = Number(req.body.places_disponibles);
      if (Number.isNaN(pl) || pl < 0 || !Number.isInteger(pl)) {
        return res.status(400).json({ message: 'places_disponibles invalide' });
      }
      payload.places_disponibles = pl;
    }
    if (req.body.statut != null) {
      payload.statut = String(req.body.statut).toUpperCase();
    }
    if (req.body.type != null && String(req.body.type).trim() !== '') {
      // Le type est désormais stocké dans `billets.type` lors de la réservation.
      // On ignore l'éventuelle valeur côté trajet.
    }
    if (Object.keys(payload).length === 0) {
      return res.status(400).json({ message: 'Aucun champ à mettre à jour' });
    }

    const nextTotal = payload.places_total != null ? payload.places_total : Number(t.places_total);
    const nextDispo =
      payload.places_disponibles != null ? payload.places_disponibles : Number(t.places_disponibles);
    if (nextDispo > nextTotal) {
      return res.status(400).json({ message: 'places_disponibles ne peut pas dépasser places_total' });
    }

    await t.update(payload);
    await cacheService.clear('trajet_search');
    await t.reload({ include: [includeModele] });
    return res.status(200).json({ message: 'Trajet mis à jour', trajet: t });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

module.exports = {
  createTrajet,
  getTrajets,
  getTrajetById,
  getTrajetsByModeleAndDate,
  updateTrajet,
};
