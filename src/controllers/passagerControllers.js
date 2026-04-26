'use strict';

const {
  Passager,
  Reservation,
  Trajet,
  TrajetModele,
  Ville,
  User,
  Compagnie,
} = require('../models');

const VILLE_ATTRS = ['id', 'nom', 'place_id', 'latitude', 'longitude'];

function passagerInclude(compagnieIdFilter) {
  const modeleInclude = {
    model: TrajetModele,
    as: 'trajetModele',
    required: true,
    ...(compagnieIdFilter != null && !Number.isNaN(compagnieIdFilter)
      ? { where: { compagnie_id: Number(compagnieIdFilter) } }
      : {}),
    attributes: ['id', 'compagnie_id', 'ville_depart_id', 'ville_arrivee_id', 'prix'],
    include: [
      { model: Ville, as: 'villeDepart', attributes: VILLE_ATTRS },
      { model: Ville, as: 'villeArrivee', attributes: VILLE_ATTRS },
      {
        model: Compagnie,
        as: 'compagnie',
        attributes: ['id', 'nom_compagnie'],
      },
    ],
  };

  return {
    model: Reservation,
    as: 'reservation',
    required: true,
    include: [
      {
        model: User,
        as: 'user',
        attributes: ['id', 'nom', 'prenom', 'numero_telephone', 'email'],
      },
      {
        model: Trajet,
        as: 'trajet',
        required: true,
        include: [modeleInclude],
      },
    ],
  };
}

/**
 * Liste les passagers dont la réservation concerne un trajet d’un modèle de la compagnie.
 * - Agent / admin avec compagnie_id : toujours filtré sur leur compagnie.
 * - Agent / admin sans compagnie_id : obligatoire ?compagnie_id= (back-office multi-compagnies).
 */
const getPassagersParCompagnie = async (req, res) => {
  try {
    const actor = await User.findByPk(req.user.id);
    if (!actor) {
      return res.status(401).json({ message: 'Utilisateur introuvable' });
    }
    const role = String(actor.role || '').toUpperCase();
    if (role !== 'AGENT' && role !== 'ADMIN') {
      return res.status(403).json({
        message: 'Réservé aux agents ou administrateurs',
      });
    }

    let filterCid =
      actor.compagnie_id != null ? Number(actor.compagnie_id) : null;

    if (filterCid != null && Number.isNaN(filterCid)) {
      return res.status(403).json({ message: 'Compagnie invalide pour cet utilisateur' });
    }

    if (filterCid == null) {
      const raw = req.query.compagnie_id;
      if (raw === undefined || raw === null || String(raw).trim() === '') {
        return res.status(400).json({
          message: 'compagnie_id requis (query) pour un compte non rattaché à une compagnie',
        });
      }
      filterCid = Number(raw);
      if (Number.isNaN(filterCid) || filterCid < 1) {
        return res.status(400).json({ message: 'compagnie_id invalide' });
      }
    }

    let limit = Number.parseInt(String(req.query.limit || ''), 10);
    if (Number.isNaN(limit) || limit < 1) limit = 500;
    if (limit > 2000) limit = 2000;

    const passagers = await Passager.findAll({
      include: [passagerInclude(filterCid)],
      order: [['id', 'DESC']],
      limit,
    });

    return res.status(200).json({
      compagnie_id: filterCid,
      count: passagers.length,
      passagers,
    });
  } catch (e) {
    console.error('getPassagersParCompagnie error:', e);
    return res.status(500).json({ message: e.message || 'Erreur serveur' });
  }
};

module.exports = {
  getPassagersParCompagnie,
};
