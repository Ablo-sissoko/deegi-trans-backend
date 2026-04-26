'use strict';

const { User, TrajetModele, Trajet } = require('../models');

async function assertCompagnieStaff(req, compagnie_id) {
  const user = await User.findByPk(req.user.id);
  if (!user) {
    return { ok: false, status: 401, message: 'Utilisateur introuvable' };
  }
  const role = String(user.role).toUpperCase();
  if (role !== 'ADMIN' && role !== 'AGENT') {
    return {
      ok: false,
      status: 403,
      message: 'Seuls les administrateurs et agents peuvent effectuer cette action',
    };
  }
  if (user.compagnie_id == null || Number(user.compagnie_id) !== Number(compagnie_id)) {
    return {
      ok: false,
      status: 403,
      message: 'Accès réservé à votre compagnie',
    };
  }
  return { ok: true, user };
}

async function assertTrajetModeleStaff(req, trajet_modele_id) {
  const modele = await TrajetModele.findByPk(trajet_modele_id);
  if (!modele) {
    return { ok: false, status: 404, message: 'Modèle de trajet introuvable' };
  }
  const user = await User.findByPk(req.user.id);
  if (!user) {
    return { ok: false, status: 401, message: 'Utilisateur introuvable' };
  }
  const role = String(user.role).toUpperCase();
  if (role !== 'ADMIN' && role !== 'AGENT') {
    return {
      ok: false,
      status: 403,
      message: 'Seuls les administrateurs et agents peuvent effectuer cette action',
    };
  }
  if (user.compagnie_id == null || Number(user.compagnie_id) !== Number(modele.compagnie_id)) {
    return {
      ok: false,
      status: 403,
      message: 'Accès réservé à votre compagnie',
    };
  }
  return { ok: true, user, modele };
}

async function assertTrajetReelStaff(req, trajet_id) {
  const trajet = await Trajet.findByPk(trajet_id, {
    include: [{ model: TrajetModele, as: 'trajetModele', required: true }],
  });
  if (!trajet) {
    return { ok: false, status: 404, message: 'Trajet introuvable' };
  }
  const user = await User.findByPk(req.user.id);
  if (!user) {
    return { ok: false, status: 401, message: 'Utilisateur introuvable' };
  }
  const role = String(user.role).toUpperCase();
  if (role !== 'ADMIN' && role !== 'AGENT') {
    return {
      ok: false,
      status: 403,
      message: 'Seuls les administrateurs et agents peuvent effectuer cette action',
    };
  }
  const cid = trajet.trajetModele.compagnie_id;
  if (user.compagnie_id == null || Number(user.compagnie_id) !== Number(cid)) {
    return {
      ok: false,
      status: 403,
      message: 'Accès réservé à votre compagnie',
    };
  }
  return { ok: true, user, trajet };
}

module.exports = {
  assertCompagnieStaff,
  assertTrajetModeleStaff,
  assertTrajetReelStaff,
};
