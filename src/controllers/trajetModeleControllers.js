'use strict';

const { Op } = require('sequelize');
const { TrajetModele, Compagnie, Ville } = require('../models');
const { assertStaffForCompagnie } = require('../utils/staffCompagnie');

const VILLE_ATTRS = ['id', 'nom', 'place_id', 'latitude', 'longitude'];

const includeVilles = [
  { model: Ville, as: 'villeDepart', attributes: VILLE_ATTRS },
  { model: Ville, as: 'villeArrivee', attributes: VILLE_ATTRS },
];

const createTrajetModele = async (req, res) => {
  try {
    const { compagnie_id, ville_depart_id, ville_arrivee_id, prix } = req.body;
    const cid = Number(compagnie_id);
    if (!cid || Number.isNaN(cid)) {
      return res.status(400).json({ message: 'compagnie_id invalide' });
    }
    const staff = await assertStaffForCompagnie(req, cid);
    if (!staff.ok) return res.status(staff.status).json({ message: staff.message });

    const vd = Number(ville_depart_id);
    const va = Number(ville_arrivee_id);
    if (!vd || !va || Number.isNaN(vd) || Number.isNaN(va)) {
      return res.status(400).json({ message: 'ville_depart_id et ville_arrivee_id sont requis' });
    }
    if (vd === va) {
      return res.status(400).json({ message: 'La ville de départ et d\'arrivée doivent être différentes' });
    }

    const p = Number(prix);
    if (Number.isNaN(p) || p < 0) {
      return res.status(400).json({ message: 'prix invalide' });
    }

    const c = await Compagnie.findByPk(cid);
    if (!c) return res.status(404).json({ message: 'Compagnie introuvable' });

    const vDep = await Ville.findByPk(vd);
    const vArr = await Ville.findByPk(va);
    if (!vDep || !vArr) {
      return res.status(404).json({ message: 'Ville de départ ou d\'arrivée introuvable' });
    }

    const exists = await TrajetModele.findOne({
      where: {
        compagnie_id: cid,
        ville_depart_id: vd,
        ville_arrivee_id: va,
      },
    });
    if (exists) {
      return res.status(409).json({ message: 'Ce trajet existe déjà pour cette compagnie' });
    }

    const m = await TrajetModele.create({
      compagnie_id: cid,
      ville_depart_id: vd,
      ville_arrivee_id: va,
      prix: p,
    });

    const full = await TrajetModele.findByPk(m.id, { include: includeVilles });
    return res.status(201).json({ message: 'Modèle de trajet créé', trajetModele: full });
  } catch (e) {
    if (e.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Ce trajet existe déjà pour cette compagnie' });
    }
    return res.status(500).json({ message: e.message });
  }
};

const getTrajetModeles = async (req, res) => {
  try {
    const where = {};
    if (req.query.compagnie_id != null && req.query.compagnie_id !== '') {
      const cid = Number(req.query.compagnie_id);
      if (Number.isNaN(cid)) return res.status(400).json({ message: 'compagnie_id invalide' });
      where.compagnie_id = cid;
    }
    const list = await TrajetModele.findAll({
      where,
      include: includeVilles,
      order: [['id', 'ASC']],
    });
    return res.status(200).json({ trajetModeles: list });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};


const getTrajetModeleById = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ message: 'Identifiant invalide' });
    const m = await TrajetModele.findByPk(id, { include: includeVilles });
    if (!m) return res.status(404).json({ message: 'Modèle introuvable' });
    return res.status(200).json({ trajetModele: m });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

const updateTrajetModele = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ message: 'Identifiant invalide' });
    const m = await TrajetModele.findByPk(id);
    if (!m) return res.status(404).json({ message: 'Modèle introuvable' });

    const staff = await assertStaffForCompagnie(req, m.compagnie_id);
    if (!staff.ok) return res.status(staff.status).json({ message: staff.message });

    const payload = {};
    if (req.body.ville_depart_id != null) {
      const vd = Number(req.body.ville_depart_id);
      if (Number.isNaN(vd)) return res.status(400).json({ message: 'ville_depart_id invalide' });
      const v = await Ville.findByPk(vd);
      if (!v) return res.status(404).json({ message: 'Ville de départ introuvable' });
      payload.ville_depart_id = vd;
    }
    if (req.body.ville_arrivee_id != null) {
      const va = Number(req.body.ville_arrivee_id);
      if (Number.isNaN(va)) return res.status(400).json({ message: 'ville_arrivee_id invalide' });
      const v = await Ville.findByPk(va);
      if (!v) return res.status(404).json({ message: 'Ville d\'arrivée introuvable' });
      payload.ville_arrivee_id = va;
    }
    if (req.body.prix != null) {
      const p = Number(req.body.prix);
      if (Number.isNaN(p) || p < 0) return res.status(400).json({ message: 'prix invalide' });
      payload.prix = p;
    }

    const nextDep = payload.ville_depart_id ?? m.ville_depart_id;
    const nextArr = payload.ville_arrivee_id ?? m.ville_arrivee_id;
    if (Number(nextDep) === Number(nextArr)) {
      return res.status(400).json({ message: 'La ville de départ et d\'arrivée doivent être différentes' });
    }

    const duplicate = await TrajetModele.findOne({
      where: {
        compagnie_id: m.compagnie_id,
        ville_depart_id: nextDep,
        ville_arrivee_id: nextArr,
        id: { [Op.ne]: m.id },
      },
    });
    if (duplicate) {
      return res.status(409).json({ message: 'Ce trajet existe déjà pour cette compagnie' });
    }

    if (Object.keys(payload).length === 0) {
      return res.status(400).json({ message: 'Aucun champ à mettre à jour' });
    }
    await m.update(payload);
    const full = await TrajetModele.findByPk(m.id, { include: includeVilles });
    return res.status(200).json({ message: 'Modèle mis à jour', trajetModele: full });
  } catch (e) {
    if (e.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Ce trajet existe déjà pour cette compagnie' });
    }
    return res.status(500).json({ message: e.message });
  }
};

const deleteTrajetModele = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ message: 'Identifiant invalide' });
    const m = await TrajetModele.findByPk(id);
    if (!m) return res.status(404).json({ message: 'Modèle introuvable' });

    const staff = await assertStaffForCompagnie(req, m.compagnie_id);
    if (!staff.ok) return res.status(staff.status).json({ message: staff.message });

    await m.destroy();
    return res.status(200).json({ message: 'Modèle supprimé' });
  } catch (e) {
    if (e.name === 'SequelizeForeignKeyConstraintError') {
      return res.status(409).json({ message: 'Impossible de supprimer : plannings, trajets ou règles liés' });
    }
    return res.status(500).json({ message: e.message });
  }
};

module.exports = {
  createTrajetModele,
  getTrajetModeles,
  getTrajetModeleById,
  updateTrajetModele,
  deleteTrajetModele,
};
