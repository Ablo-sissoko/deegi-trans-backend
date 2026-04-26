'use strict';

const crypto = require('crypto');
const { Op } = require('sequelize');
const { Ville, HistoriqueRecherche, sequelize } = require('../models');

/** Échappe les caractères spéciaux pour LIKE MySQL */
function escapeLikePattern(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

const getVilles = async (req, res) => {
  try {
    const list = await Ville.findAll({ order: [['nom', 'ASC']] });
    return res.status(200).json({ villes: list });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

const createVille = async (req, res) => {
  try {
    const { nom, place_id, latitude, longitude } = req.body;
    if (!nom || String(nom).trim() === '') {
      return res.status(400).json({ message: 'nom est requis' });
    }
    if (!place_id || String(place_id).trim() === '') {
      return res.status(400).json({ message: 'place_id (Google) est requis' });
    }

    const lat = latitude != null && latitude !== '' ? Number(latitude) : null;
    const lng = longitude != null && longitude !== '' ? Number(longitude) : null;
    if (lat != null && Number.isNaN(lat)) {
      return res.status(400).json({ message: 'latitude invalide' });
    }
    if (lng != null && Number.isNaN(lng)) {
      return res.status(400).json({ message: 'longitude invalide' });
    }

    const v = await Ville.create({
      nom: String(nom).trim(),
      place_id: String(place_id).trim(),
      latitude: lat,
      longitude: lng,
    });
    return res.status(201).json({ message: 'Ville créée', ville: v });
  } catch (e) {
    if (e.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Ce place_id est déjà enregistré' });
    }
    return res.status(500).json({ message: e.message });
  }
};

/**
 * Recherche de villes (pertinence + historique utilisateur + popularité globale).
 * q: min 2 caractères. user_id (query) optionnel pour personnaliser.
 */
const searchVilles = async (req, res) => {
  try {
    const { q, user_id: userIdRaw, limit: limitRaw } = req.query;
    const limit = Math.min(50, Math.max(1, parseInt(limitRaw, 10) || 10));

    if (!q || String(q).trim().length < 2) {
      return res.status(200).json([]);
    }

    const searchTerm = String(q).toLowerCase().trim();
    const likePattern = `%${escapeLikePattern(searchTerm)}%`;

    const villes = await Ville.findAll({
      where: sequelize.where(
        sequelize.fn('LOWER', sequelize.col('nom')),
        Op.like,
        likePattern,
      ),
      attributes: ['id', 'nom', 'latitude', 'longitude'],
      limit: limit * 3,
    });

    let userTexts = [];
    if (userIdRaw) {
      const uid = Number(userIdRaw);
      if (!Number.isNaN(uid)) {
        const rows = await HistoriqueRecherche.findAll({
          where: { user_id: uid, type_recherche: 'ville' },
          attributes: [
            'texte',
            [sequelize.fn('SUM', sequelize.col('nombre_recherches')), 'total'],
          ],
          group: ['texte'],
          order: [[sequelize.literal('total'), 'DESC']],
          limit: 20,
          subQuery: false,
        });
        userTexts = rows.map((r) => String(r.texte || '').toLowerCase()).filter(Boolean);
      }
    }

    const popularRows = await HistoriqueRecherche.findAll({
      where: { type_recherche: 'ville' },
      attributes: [
        'texte',
        [sequelize.fn('COUNT', sequelize.col('HistoriqueRecherche.id')), 'cnt'],
      ],
      group: ['texte'],
      order: [[sequelize.literal('cnt'), 'DESC']],
      limit: 20,
      subQuery: false,
    });
    const popularTexts = popularRows.map((r) => String(r.texte || '').toLowerCase()).filter(Boolean);

    const scored = villes.map((ville) => {
      const nomLower = String(ville.nom || '').toLowerCase();
      let score = 1;
      if (nomLower.startsWith(searchTerm)) score = 3;
      else if (nomLower.includes(` ${searchTerm}`) || nomLower.includes(`-${searchTerm}`)) score = 2;
      if (userTexts.includes(nomLower)) score += 2;
      if (popularTexts.includes(nomLower)) score += 1;
      return { ...ville.toJSON(), score };
    });

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.nom.localeCompare(b.nom, 'fr');
    });

    return res.status(200).json(scored.slice(0, limit));
  } catch (error) {
    console.error('Erreur recherche villes:', error);
    return res.status(500).json({
      message: 'Erreur lors de la recherche des villes',
      error: error.message,
    });
  }
};

const searchVillesQuick = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || String(q).trim().length < 2) {
      return res.status(200).json([]);
    }

    const search = String(q).toLowerCase().trim();
    const likePattern = `%${escapeLikePattern(search)}%`;

    const villes = await Ville.findAll({
      where: sequelize.where(
        sequelize.fn('LOWER', sequelize.col('nom')),
        Op.like,
        likePattern,
      ),
      attributes: ['id', 'nom', 'latitude', 'longitude'],
      limit: 30,
    });

    const sorted = [...villes].sort((a, b) => {
      const an = String(a.nom).toLowerCase();
      const bn = String(b.nom).toLowerCase();
      const aStarts = an.startsWith(search);
      const bStarts = bn.startsWith(search);
      if (aStarts && !bStarts) return -1;
      if (!aStarts && bStarts) return 1;
      if (an === search && bn !== search) return -1;
      if (an !== search && bn === search) return 1;
      return a.nom.localeCompare(b.nom, 'fr');
    });

    return res.status(200).json(sorted.slice(0, 10));
  } catch (error) {
    console.error('Erreur recherche villes rapide:', error);
    return res.status(500).json({ message: 'Erreur recherche villes' });
  }
};

/**
 * Les compagnies ajoutent une ville manquante : pas de doublon (nom insensible à la casse, ou place_id).
 * Si `place_id` est absent, génération d’un identifiant unique `manual-compagnie-{id}-…`.
 */
const enrichirVilleCompagnie = async (req, res) => {
  try {
    const compagnieId = req.user?.compagnie_id != null ? Number(req.user.compagnie_id) : NaN;
    if (!Number.isFinite(compagnieId) || compagnieId <= 0) {
      return res.status(403).json({ message: 'Réservé aux utilisateurs rattachés à une compagnie' });
    }

    const { nom, place_id: placeIdRaw, latitude, longitude } = req.body || {};
    const nomTrim = nom != null ? String(nom).trim() : '';
    if (!nomTrim) {
      return res.status(400).json({ message: 'nom est requis' });
    }

    const lat = latitude != null && latitude !== '' ? Number(latitude) : null;
    const lng = longitude != null && longitude !== '' ? Number(longitude) : null;
    if (lat != null && Number.isNaN(lat)) {
      return res.status(400).json({ message: 'latitude invalide' });
    }
    if (lng != null && Number.isNaN(lng)) {
      return res.status(400).json({ message: 'longitude invalide' });
    }

    const placeIdIn = placeIdRaw != null && String(placeIdRaw).trim() !== ''
      ? String(placeIdRaw).trim()
      : null;

    if (placeIdIn) {
      const byPlace = await Ville.findOne({ where: { place_id: placeIdIn } });
      if (byPlace) {
        return res.status(200).json({
          message: 'Cette ville est déjà référencée (place_id)',
          created: false,
          ville: byPlace,
        });
      }
    }

    const byNom = await Ville.findOne({
      where: sequelize.where(
        sequelize.fn('LOWER', sequelize.col('nom')),
        Op.eq,
        nomTrim.toLowerCase(),
      ),
    });
    if (byNom) {
      return res.status(200).json({
        message: 'Une ville avec ce nom existe déjà',
        created: false,
        ville: byNom,
      });
    }

    const place_id =
      placeIdIn || `manual-compagnie-${compagnieId}-${crypto.randomUUID()}`;

    const v = await Ville.create({
      nom: nomTrim,
      place_id,
      latitude: lat,
      longitude: lng,
    });

    return res.status(201).json({
      message: 'Ville ajoutée à la base',
      created: true,
      ville: v,
    });
  } catch (e) {
    if (e.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Doublon : ce place_id existe déjà' });
    }
    return res.status(500).json({ message: e.message });
  }
};

const getPopularCities = async (req, res) => {
  try {
    const { user_id: userIdRaw, limit: limitRaw } = req.query;
    const limit = Math.min(30, Math.max(1, parseInt(limitRaw, 10) || 5));

    let popularCities = [];

    if (userIdRaw) {
      const uid = Number(userIdRaw);
      if (!Number.isNaN(uid)) {
        popularCities = await HistoriqueRecherche.findAll({
          where: { user_id: uid, type_recherche: 'ville' },
          attributes: [
            'texte',
            [sequelize.fn('SUM', sequelize.col('nombre_recherches')), 'total'],
          ],
          include: [
            {
              model: Ville,
              as: 'ville',
              attributes: ['id', 'nom', 'latitude', 'longitude'],
              required: true,
            },
          ],
          group: [
            'HistoriqueRecherche.texte',
            'ville.id',
            'ville.nom',
            'ville.latitude',
            'ville.longitude',
          ],
          order: [[sequelize.literal('total'), 'DESC']],
          limit,
          subQuery: false,
        });
      }
    }

    if (popularCities.length < limit) {
      const need = limit - popularCities.length;
      const existingIds = new Set(
        popularCities.map((r) => r.ville?.id).filter(Boolean),
      );
      const globalCities = await Ville.findAll({
        attributes: ['id', 'nom', 'latitude', 'longitude'],
        limit: need + existingIds.size,
        order: [['nom', 'ASC']],
      });
      const formattedGlobal = globalCities
        .filter((c) => !existingIds.has(c.id))
        .slice(0, need)
        .map((city) => ({
          texte: city.nom,
          total: 0,
          ville: city.toJSON(),
        }));
      popularCities = [...popularCities, ...formattedGlobal];
    }

    return res.status(200).json(popularCities.slice(0, limit));
  } catch (error) {
    console.error('Erreur villes populaires:', error);
    return res.status(500).json({ message: 'Erreur récupération villes populaires' });
  }
};

module.exports = {
  getVilles,
  createVille,
  enrichirVilleCompagnie,
  searchVilles,
  searchVillesQuick,
  getPopularCities,
};
