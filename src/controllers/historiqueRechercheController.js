'use strict';

const { Op } = require('sequelize');
const { HistoriqueRecherche, Ville } = require('../models');

const getUserId = (req) => req.user?.id ?? req.user?.sub;

/**
 * Incrémente le compteur si la même recherche existe (user issu du JWT).
 */
const saveSearch = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: 'Authentification requise' });
    }

    const {
      ville_depart_id,
      ville_arrivee_id,
      texte,
      type_recherche = 'trajet',
    } = req.body;

    const where = {
      user_id: userId,
      type_recherche,
    };
    if (ville_depart_id != null) where.ville_depart_id = ville_depart_id;
    if (ville_arrivee_id != null) where.ville_arrivee_id = ville_arrivee_id;
    if (texte != null && String(texte).trim() !== '') where.texte = String(texte).trim();

    const existingSearch = await HistoriqueRecherche.findOne({ where });

    if (existingSearch) {
      await existingSearch.update({
        nombre_recherches: existingSearch.nombre_recherches + 1,
        derniere_recherche: new Date(),
      });
      return res.status(200).json({
        message: 'Recherche mise à jour',
        count: existingSearch.nombre_recherches + 1,
      });
    }

    const search = await HistoriqueRecherche.create({
      user_id: userId,
      ville_depart_id: ville_depart_id ?? null,
      ville_arrivee_id: ville_arrivee_id ?? null,
      texte: texte != null ? String(texte).trim() : null,
      type_recherche,
      nombre_recherches: 1,
      derniere_recherche: new Date(),
    });

    return res.status(201).json({
      message: 'Recherche sauvegardée',
      search,
    });
  } catch (error) {
    console.error('Erreur sauvegarde historique:', error);
    return res.status(500).json({
      message: 'Erreur lors de la sauvegarde',
      error: error.message,
    });
  }
};

const getSearchHistory = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: 'Authentification requise' });
    }

    const { type_recherche, limit: limitRaw } = req.query;
    const limit = Math.min(100, Math.max(1, parseInt(limitRaw, 10) || 20));

    const whereClause = { user_id: userId };
    if (type_recherche) whereClause.type_recherche = type_recherche;

    const history = await HistoriqueRecherche.findAll({
      where: whereClause,
      include: [
        {
          model: Ville,
          as: 'villeDepart',
          attributes: ['id', 'nom', 'latitude', 'longitude'],
          required: false,
        },
        {
          model: Ville,
          as: 'villeArrivee',
          attributes: ['id', 'nom', 'latitude', 'longitude'],
          required: false,
        },
      ],
      order: [['derniere_recherche', 'DESC']],
      limit,
    });

    return res.status(200).json(history);
  } catch (error) {
    console.error('Erreur récupération historique:', error);
    return res.status(500).json({
      message: "Erreur lors de la récupération de l'historique",
      error: error.message,
    });
  }
};

const getRecentSearches = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: 'Authentification requise' });
    }

    const recentVilles = await HistoriqueRecherche.findAll({
      where: {
        user_id: userId,
        type_recherche: 'ville',
        texte: { [Op.ne]: null },
      },
      attributes: [
        'texte',
        [HistoriqueRecherche.sequelize.fn('MAX', HistoriqueRecherche.sequelize.col('derniere_recherche')), 'last_searched'],
      ],
      group: ['texte'],
      order: [[HistoriqueRecherche.sequelize.literal('last_searched'), 'DESC']],
      limit: 5,
      subQuery: false,
    });

    const recentTrajets = await HistoriqueRecherche.findAll({
      where: {
        user_id: userId,
        type_recherche: 'trajet',
        ville_depart_id: { [Op.ne]: null },
        ville_arrivee_id: { [Op.ne]: null },
      },
      include: [
        { model: Ville, as: 'villeDepart', attributes: ['id', 'nom'] },
        { model: Ville, as: 'villeArrivee', attributes: ['id', 'nom'] },
      ],
      order: [['derniere_recherche', 'DESC']],
      limit: 5,
    });

    return res.status(200).json({
      villes: recentVilles,
      trajets: recentTrajets,
    });
  } catch (error) {
    console.error('Erreur récupération recherches récentes:', error);
    return res.status(500).json({ message: 'Erreur récupération recherches récentes' });
  }
};

const deleteHistoryItem = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: 'Authentification requise' });
    }

    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      return res.status(400).json({ message: 'Identifiant invalide' });
    }

    const historyItem = await HistoriqueRecherche.findOne({
      where: { id, user_id: userId },
    });

    if (!historyItem) {
      return res.status(404).json({ message: 'Élément non trouvé' });
    }

    await historyItem.destroy();
    return res.status(200).json({ message: 'Élément supprimé avec succès' });
  } catch (error) {
    console.error('Erreur suppression historique:', error);
    return res.status(500).json({ message: 'Erreur lors de la suppression' });
  }
};

const clearAllHistory = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: 'Authentification requise' });
    }

    await HistoriqueRecherche.destroy({ where: { user_id: userId } });
    return res.status(200).json({ message: 'Historique vidé avec succès' });
  } catch (error) {
    console.error('Erreur vidage historique:', error);
    return res.status(500).json({ message: "Erreur lors du vidage de l'historique" });
  }
};

const getSearchStats = async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(401).json({ message: 'Authentification requise' });
    }

    const stats = await HistoriqueRecherche.findAll({
      where: { user_id: userId },
      attributes: [
        [HistoriqueRecherche.sequelize.fn('DATE', HistoriqueRecherche.sequelize.col('createdAt')), 'date'],
        [HistoriqueRecherche.sequelize.fn('COUNT', HistoriqueRecherche.sequelize.col('id')), 'total_searches'],
        [
          HistoriqueRecherche.sequelize.fn('SUM', HistoriqueRecherche.sequelize.col('nombre_recherches')),
          'total_count',
        ],
      ],
      group: [HistoriqueRecherche.sequelize.fn('DATE', HistoriqueRecherche.sequelize.col('createdAt'))],
      order: [[HistoriqueRecherche.sequelize.literal('date'), 'DESC']],
      limit: 30,
    });

    return res.status(200).json(stats);
  } catch (error) {
    console.error('Erreur statistiques:', error);
    return res.status(500).json({ message: 'Erreur récupération statistiques' });
  }
};

module.exports = {
  saveSearch,
  getSearchHistory,
  getRecentSearches,
  deleteHistoryItem,
  clearAllHistory,
  getSearchStats,
};
