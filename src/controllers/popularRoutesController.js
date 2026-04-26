'use strict';

const { Op, QueryTypes } = require('sequelize');
const {
  Trajet,
  TrajetModele,
  Ville,
  HistoriqueRecherche,
  sequelize,
} = require('../models');

const getRandomImage = () => {
  const images = [
    'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=800&q=80',
    'https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?w=800&q=80',
    'https://images.unsplash.com/photo-1499951360447-b19be8fe80f5?w=800&q=80',
    'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=800&q=80',
    'https://images.unsplash.com/photo-1473580044384-7ba9967e16a0?w=800&q=80',
  ];
  return images[Math.floor(Math.random() * images.length)];
};

const getRoutePrice = async (villeDepartId, villeArriveeId) => {
  const route = await TrajetModele.findOne({
    where: {
      ville_depart_id: villeDepartId,
      ville_arrivee_id: villeArriveeId,
    },
    order: [['prix', 'ASC']],
  });
  if (route) {
    return `${parseInt(String(route.prix), 10).toLocaleString('fr-FR')} FCFA`;
  }
  return 'Prix sur demande';
};

const getPopularRoutes = async (req, res) => {
  try {
    const limit = Math.min(30, Math.max(1, parseInt(req.query.limit, 10) || 5));
    const uidRaw = req.query.user_id;
    const uid = uidRaw != null && uidRaw !== '' ? Number(uidRaw) : NaN;

    let routes = [];

    if (!Number.isNaN(uid)) {
      const userRoutes = await HistoriqueRecherche.findAll({
        where: {
          user_id: uid,
          type_recherche: 'trajet',
          ville_depart_id: { [Op.ne]: null },
          ville_arrivee_id: { [Op.ne]: null },
        },
        attributes: [
          'ville_depart_id',
          'ville_arrivee_id',
          [sequelize.fn('SUM', sequelize.col('nombre_recherches')), 'search_count'],
        ],
        include: [
          { model: Ville, as: 'villeDepart', attributes: ['id', 'nom'] },
          { model: Ville, as: 'villeArrivee', attributes: ['id', 'nom'] },
        ],
        group: [
          'HistoriqueRecherche.ville_depart_id',
          'HistoriqueRecherche.ville_arrivee_id',
          'villeDepart.id',
          'villeDepart.nom',
          'villeArrivee.id',
          'villeArrivee.nom',
        ],
        order: [[sequelize.literal('search_count'), 'DESC']],
        limit,
        subQuery: false,
      });

      routes = await Promise.all(
        userRoutes.map(async (route) => {
          const vd = route.ville_depart_id;
          const va = route.ville_arrivee_id;
          const sc = route.get('search_count') ?? route.dataValues?.search_count ?? 0;
          return {
            id: `${vd}-${va}`,
            ville_depart_id: vd,
            ville_arrivee_id: va,
            from: route.villeDepart?.nom || 'Inconnue',
            to: route.villeArrivee?.nom || 'Inconnue',
            price: await getRoutePrice(vd, va),
            image: getRandomImage(),
            type: 'historique',
            searchCount: parseInt(String(sc), 10) || 0,
          };
        }),
      );
    }

    const limBooked = Math.max(0, limit - routes.length);
    let formattedBooked = [];

    if (limBooked > 0) {
      const today = new Date().toISOString().slice(0, 10);
      const bookedRows = await sequelize.query(
        `SELECT tm.ville_depart_id AS ville_depart_id, tm.ville_arrivee_id AS ville_arrivee_id,
                COUNT(r.id) AS booking_count
         FROM reservations r
         INNER JOIN trajets t ON r.trajet_id = t.id
         INNER JOIN trajet_modeles tm ON t.trajet_modele_id = tm.id
         WHERE t.statut = 'OUVERT' AND t.date_depart >= :today
         GROUP BY tm.ville_depart_id, tm.ville_arrivee_id
         ORDER BY booking_count DESC
         LIMIT :lim`,
        { replacements: { today, lim: limBooked + routes.length }, type: QueryTypes.SELECT },
      );

      const seenIds = new Set(routes.map((r) => r.id));
      formattedBooked = await Promise.all(
        bookedRows
          .filter((row) => !seenIds.has(`${row.ville_depart_id}-${row.ville_arrivee_id}`))
          .slice(0, limBooked)
          .map(async (row) => {
            const vd = row.ville_depart_id;
            const va = row.ville_arrivee_id;
            const [vdRow, vaRow] = await Promise.all([
              Ville.findByPk(vd, { attributes: ['nom'] }),
              Ville.findByPk(va, { attributes: ['nom'] }),
            ]);
            return {
              id: `${vd}-${va}`,
              ville_depart_id: vd,
              ville_arrivee_id: va,
              from: vdRow?.nom || 'Inconnue',
              to: vaRow?.nom || 'Inconnue',
              price: await getRoutePrice(vd, va),
              image: getRandomImage(),
              type: 'populaire',
              bookingCount: Number(row.booking_count),
            };
          }),
      );
    }

    let merged = [...routes, ...formattedBooked];
    const seen = new Set();
    merged = merged.filter((r) => {
      if (seen.has(r.id)) return false;
      seen.add(r.id);
      return true;
    });

    if (merged.length === 0) {
      const availableRoutes = await TrajetModele.findAll({
        include: [
          { model: Ville, as: 'villeDepart', attributes: ['id', 'nom'] },
          { model: Ville, as: 'villeArrivee', attributes: ['id', 'nom'] },
        ],
        limit,
        order: sequelize.literal('RAND()'),
      });

      merged = availableRoutes.map((route) => ({
        id: String(route.id),
        ville_depart_id: route.ville_depart_id,
        ville_arrivee_id: route.ville_arrivee_id,
        from: route.villeDepart?.nom || 'Inconnue',
        to: route.villeArrivee?.nom || 'Inconnue',
        price: `${parseInt(String(route.prix), 10).toLocaleString('fr-FR')} FCFA`,
        image: getRandomImage(),
        type: 'disponible',
      }));
    }

    return res.status(200).json(merged.slice(0, limit));
  } catch (error) {
    console.error('Erreur routes populaires:', error);
    try {
      const simpleRoutes = await TrajetModele.findAll({
        include: [
          { model: Ville, as: 'villeDepart', attributes: ['id', 'nom'] },
          { model: Ville, as: 'villeArrivee', attributes: ['id', 'nom'] },
        ],
        limit: 5,
        order: [['prix', 'ASC']],
      });
      const routes = simpleRoutes.map((route) => ({
        id: String(route.id),
        ville_depart_id: route.ville_depart_id,
        ville_arrivee_id: route.ville_arrivee_id,
        from: route.villeDepart?.nom || 'Non définie',
        to: route.villeArrivee?.nom || 'Non définie',
        price: `${parseInt(String(route.prix), 10).toLocaleString('fr-FR')} FCFA`,
        image: getRandomImage(),
      }));
      return res.status(200).json(routes);
    } catch (fallbackError) {
      return res.status(500).json({
        message: 'Erreur lors de la récupération des routes populaires',
        error: fallbackError.message,
      });
    }
  }
};

const getPopularRoutesSimple = async (req, res) => {
  try {
    const trajetModeles = await TrajetModele.findAll({
      include: [
        { model: Ville, as: 'villeDepart', attributes: ['id', 'nom'] },
        { model: Ville, as: 'villeArrivee', attributes: ['id', 'nom'] },
      ],
      limit: 10,
      order: [['prix', 'ASC']],
    });

    const routes = trajetModeles.map((route) => ({
      id: String(route.id),
      ville_depart_id: route.ville_depart_id,
      ville_arrivee_id: route.ville_arrivee_id,
      from: route.villeDepart?.nom || 'Non définie',
      to: route.villeArrivee?.nom || 'Non définie',
      price: `${parseInt(String(route.prix), 10).toLocaleString('fr-FR')} FCFA`,
      image: getRandomImage(),
    }));

    return res.status(200).json(routes);
  } catch (error) {
    console.error('Erreur routes populaires (simple):', error);
    return res.status(500).json({ message: 'Erreur lors de la récupération des routes' });
  }
};

const searchTrajets = async (req, res) => {
  try {
    const { depart, arrivee, date } = req.query;
    const depId = Number(depart);
    const arrId = Number(arrivee);
    if (!depId || !arrId || Number.isNaN(depId) || Number.isNaN(arrId)) {
      return res.status(400).json({ message: 'Départ et arrivée requis (ids villes)' });
    }

    const today = new Date().toISOString().slice(0, 10);
    const dateFilter = date ? { date_depart: String(date) } : { date_depart: { [Op.gte]: today } };

    const trajets = await Trajet.findAll({
      where: {
        ...dateFilter,
        statut: 'OUVERT',
        places_disponibles: { [Op.gt]: 0 },
      },
      include: [
        {
          model: TrajetModele,
          as: 'trajetModele',
          required: true,
          where: {
            ville_depart_id: depId,
            ville_arrivee_id: arrId,
          },
          include: [
            { model: Ville, as: 'villeDepart', attributes: ['id', 'nom'] },
            { model: Ville, as: 'villeArrivee', attributes: ['id', 'nom'] },
          ],
        },
      ],
      order: [
        ['date_depart', 'ASC'],
        ['heure_depart', 'ASC'],
      ],
      limit: 20,
    });

    return res.status(200).json(trajets);
  } catch (error) {
    console.error('Erreur recherche trajets:', error);
    return res.status(500).json({ message: 'Erreur recherche trajets' });
  }
};

module.exports = {
  getPopularRoutes,
  getPopularRoutesSimple,
  searchTrajets,
};
