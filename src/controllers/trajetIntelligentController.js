'use strict';

const { Op } = require('sequelize');
const {
  Trajet,
  TrajetModele,
  Ville,
  Compagnie,
  Bus,
} = require('../models');
const cacheService = require('../services/cacheService');

const TRAJET_TYPES = new Set(['ALLER_SIMPLE', 'ALLER_RETOUR']);

function normalizeTripType(raw) {
  const s = String(raw || 'ALLER_SIMPLE')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_');
  if (s.includes('RETOUR')) return 'ALLER_RETOUR';
  return 'ALLER_SIMPLE';
}

function parseQueryArray(val) {
  if (val == null || val === '') return [];
  if (Array.isArray(val)) return val.map(String);
  return String(val)
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
}

function computeScore(trajet, depId, arrId) {
  const tm = trajet.trajetModele;
  if (!tm) return 0;
  let s = 0;
  if (Number(tm.ville_depart_id) === depId && Number(tm.ville_arrivee_id) === arrId) s += 40;
  else s += 10;

  const h = parseInt(String(trajet.heure_depart || '0').split(':')[0], 10) || 0;
  if (h >= 6 && h <= 10) s += 20;
  else if (h <= 14) s += 15;
  else if (h <= 18) s += 10;
  else s += 5;

  const prix = parseFloat(trajet.prix) || 0;
  if (prix <= 10000) s += 15;
  else if (prix <= 15000) s += 10;
  else s += 5;

  const total = Number(trajet.places_total) || 1;
  const dispo = Number(trajet.places_disponibles) || 0;
  const ratio = dispo / total;
  if (ratio > 0.7) s += 15;
  else if (ratio > 0.3) s += 10;
  else s += 5;

  s += 5;
  return s;
}

function calculateArrivalTime(departureTime) {
  const parts = String(departureTime || '00:00').split(':');
  const hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;
  const arrivalHour = (hours + 4) % 24;
  return `${String(arrivalHour).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function getAmenitiesFromBus(bus) {
  const amenities = [];
  if (!bus) return amenities;
  if (bus.climatisation) amenities.push('Climatisation');
  if (bus.wifi) amenities.push('WiFi');
  if (bus.prise_electrique) amenities.push('Prise électrique');
  const chars = bus.caracteristiques_bus;
  if (Array.isArray(chars) && chars.some((c) => String(c).toUpperCase().includes('TV'))) {
    amenities.push('TV');
  }
  return amenities;
}

async function getBusMapByCompagnies(compagnieIds) {
  if (!compagnieIds.length) return new Map();
  const buses = await Bus.findAll({
    where: { compagnie_id: { [Op.in]: compagnieIds } },
    attributes: [
      'compagnie_id',
      'type',
      'climatisation',
      'wifi',
      'prise_electrique',
      'caracteristiques_bus',
    ],
  });
  const busMap = new Map();
  for (const bus of buses) {
    const cid = bus.compagnie_id;
    if (!busMap.has(cid)) busMap.set(cid, []);
    busMap.get(cid).push(bus);
  }
  return busMap;
}

function formatTrajetResponse(trajet, busMap, score, forcedType) {
  const compagnie = trajet.trajetModele?.compagnie;
  const companyBuses = busMap.get(compagnie?.id) || [];
  const bus = companyBuses[0] || null;
  const tm = trajet.trajetModele;

  return {
    id: trajet.id,
    type: forcedType || 'ALLER_SIMPLE',
    score,
    isExactMatch: true,
    compagnie: {
      id: compagnie?.id,
      nom: compagnie?.nom_compagnie,
      logo: compagnie?.logo_compagnie,
      rating: 4.0,
      totalReviews: 0,
      isPremium: bus?.type === 'VIP',
    },
    departure: {
      id: tm?.villeDepart?.id,
      nom: tm?.villeDepart?.nom,
      time: trajet.heure_depart,
      date: trajet.date_depart,
      location: `Gare de ${tm?.villeDepart?.nom || ''}`,
    },
    arrival: {
      id: tm?.villeArrivee?.id,
      nom: tm?.villeArrivee?.nom,
      time: calculateArrivalTime(trajet.heure_depart),
      date: trajet.date_depart,
      location: `Gare de ${tm?.villeArrivee?.nom || ''}`,
    },
    duration: '4h30',
    price: parseFloat(trajet.prix) || 0,
    price_formatted: `${Math.round(parseFloat(trajet.prix) || 0).toLocaleString('fr-FR')} FCFA`,
    availableSeats: trajet.places_disponibles,
    totalSeats: trajet.places_total,
    occupancyRate: trajet.places_total
      ? Math.round(
          ((Number(trajet.places_total) - Number(trajet.places_disponibles)) /
            Number(trajet.places_total)) *
            100,
        )
      : 0,
    busType: bus?.type || 'STANDARD',
    amenities: getAmenitiesFromBus(bus),
  };
}

function calculateMetadata(formattedList) {
  if (!formattedList.length) {
    return { fastest: null, cheapest: null, recommended: null };
  }
  const cheapest = [...formattedList].sort((a, b) => a.price - b.price)[0];
  const fastest = [...formattedList].sort((a, b) => {
    const ta = a.departure.time.split(':').map(Number);
    const tb = b.departure.time.split(':').map(Number);
    return ta[0] * 60 + ta[1] - (tb[0] * 60 + tb[1]);
  })[0];
  const recommended = [...formattedList].sort((a, b) => b.score - a.score)[0];
  return {
    cheapest: cheapest ? { id: cheapest.id, price: cheapest.price } : null,
    fastest: fastest ? { id: fastest.id, departureTime: fastest.departure.time } : null,
    recommended: recommended ? { id: recommended.id, score: recommended.score } : null,
  };
}

function buildInclude(depId, arrId, compId) {
  return [
    {
      model: TrajetModele,
      as: 'trajetModele',
      required: true,
      where: {
        ville_depart_id: depId,
        ville_arrivee_id: arrId,
        ...(compId ? { compagnie_id: compId } : {}),
      },
      include: [
        {
          model: Compagnie,
          as: 'compagnie',
          attributes: ['id', 'nom_compagnie', 'logo_compagnie'],
        },
        { model: Ville, as: 'villeDepart', attributes: ['id', 'nom'] },
        { model: Ville, as: 'villeArrivee', attributes: ['id', 'nom'] },
      ],
    },
  ];
}

async function fetchReturnTrips({
  depId,
  arrId,
  dateStr,
  compId,
  minPrice,
  maxPrice,
  departureTimeStart,
  departureTimeEnd,
}) {
  const trajetWhere = {
    date_depart: dateStr,
    statut: 'OUVERT',
    places_disponibles: { [Op.gt]: 0 },
    heure_depart: { [Op.between]: [departureTimeStart, departureTimeEnd] },
  };
  const prixCond = {};
  if (minPrice != null && minPrice !== '') prixCond[Op.gte] = parseFloat(minPrice);
  if (maxPrice != null && maxPrice !== '') prixCond[Op.lte] = parseFloat(maxPrice);
  if (Object.keys(prixCond).length) trajetWhere.prix = prixCond;

  const rows = await Trajet.findAll({
    where: trajetWhere,
    include: buildInclude(depId, arrId, compId),
    order: [['heure_depart', 'ASC']],
    limit: 20,
  });

  const compIds = [...new Set(rows.map((t) => t.trajetModele?.compagnie?.id).filter(Boolean))];
  const busMap = await getBusMapByCompagnies(compIds);

  return rows.map((trajet) => ({
    ...formatTrajetResponse(trajet, busMap, computeScore(trajet, depId, arrId), 'ALLER_RETOUR'),
    leg: 'RETOUR',
  }));
}

const searchTrajetsIntelligent = async (req, res) => {
  const startTime = Date.now();
  try {
    const departureId = req.query.departureId || req.query.depart;
    const arrivalId = req.query.arrivalId || req.query.arrivee;
    let date = req.query.date;
    const tripType = normalizeTripType(req.query.tripType);
    const returnDate = req.query.returnDate || null;
    const compagnieId = req.query.compagnieId;
    const minPrice = req.query.minPrice;
    const maxPrice = req.query.maxPrice;
    const departureTimeStart = req.query.departureTimeStart || '00:00';
    const departureTimeEnd = req.query.departureTimeEnd || '23:59';
    const busTypes = parseQueryArray(req.query.busTypes);
    const sortBy = String(req.query.sortBy || 'score').toLowerCase();
    const sortOrder = String(req.query.sortOrder || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageLimit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const offset = (page - 1) * pageLimit;
    const useCache = String(req.query.useCache || 'true') === 'true';
    const filterTrajetType = req.query.filterTrajetType;

    if (!departureId || !arrivalId) {
      return res.status(400).json({
        success: false,
        message: 'Les IDs de départ et d\'arrivée sont requis (departureId & arrivalId, ou depart & arrivee)',
      });
    }

    if (!date) {
      date = new Date().toISOString().slice(0, 10);
    }

    const depId = parseInt(departureId, 10);
    const arrId = parseInt(arrivalId, 10);
    if (Number.isNaN(depId) || Number.isNaN(arrId)) {
      return res.status(400).json({ success: false, message: 'IDs de villes invalides' });
    }

    const compId =
      compagnieId != null && compagnieId !== '' ? parseInt(compagnieId, 10) : null;
    if (compId !== null && Number.isNaN(compId)) {
      return res.status(400).json({ success: false, message: 'compagnieId invalide' });
    }

    const cacheKey = cacheService.getKey('trajet_search', {
      departureId: depId,
      arrivalId: arrId,
      date,
      tripType,
      returnDate,
      compagnieId: compId,
      minPrice,
      maxPrice,
      departureTimeStart,
      departureTimeEnd,
      busTypes,
      sortBy,
      sortOrder,
      page,
      limit: pageLimit,
      filterTrajetType: filterTrajetType || '',
    });

    if (useCache) {
      const cached = await cacheService.get(cacheKey);
      if (cached) {
        return res.status(200).json({
          ...cached,
          meta: {
            ...cached.meta,
            executionTimeMs: Date.now() - startTime,
            cache: 'HIT',
          },
        });
      }
    }

    const [villeDepart, villeArrivee] = await Promise.all([
      Ville.findByPk(depId, { attributes: ['id', 'nom', 'latitude', 'longitude'] }),
      Ville.findByPk(arrId, { attributes: ['id', 'nom', 'latitude', 'longitude'] }),
    ]);

    if (!villeDepart || !villeArrivee) {
      return res.status(404).json({ success: false, message: 'Ville non trouvée' });
    }

    const trajetWhere = {
      date_depart: String(date),
      statut: 'OUVERT',
      places_disponibles: { [Op.gt]: 0 },
      heure_depart: { [Op.between]: [departureTimeStart, departureTimeEnd] },
    };

    const prixCond = {};
    if (minPrice != null && minPrice !== '') prixCond[Op.gte] = parseFloat(minPrice);
    if (maxPrice != null && maxPrice !== '') prixCond[Op.lte] = parseFloat(maxPrice);
    if (Object.keys(prixCond).length) trajetWhere.prix = prixCond;

    // NOTE: on ne filtre plus par `trajets.type` (le champ migre côté `billets.type`).

    const includeFull = buildInclude(depId, arrId, compId);

    const allRows = await Trajet.findAll({
      where: trajetWhere,
      include: includeFull,
      limit: 2000,
      order: [['heure_depart', 'ASC']],
    });

    let scored = allRows.map((trajet) => ({
      trajet,
      score: computeScore(trajet, depId, arrId),
    }));

    if (busTypes.length) {
      const compIdsPre = [...new Set(scored.map((x) => x.trajet.trajetModele?.compagnie_id).filter(Boolean))];
      const busMapPre = await getBusMapByCompagnies(compIdsPre);
      scored = scored.filter(({ trajet }) => {
        const buses = busMapPre.get(trajet.trajetModele?.compagnie_id) || [];
        return buses.some((b) => busTypes.includes(b.type));
      });
    }

    const dir = sortOrder === 'ASC' ? 1 : -1;
    scored.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'price') cmp = parseFloat(a.trajet.prix) - parseFloat(b.trajet.prix);
      else if (sortBy === 'departuretime' || sortBy === 'departure_time') {
        const ta = String(a.trajet.heure_depart).split(':').map(Number);
        const tb = String(b.trajet.heure_depart).split(':').map(Number);
        cmp = ta[0] * 60 + ta[1] - (tb[0] * 60 + tb[1]);
      } else cmp = a.score - b.score;
      if (cmp !== 0) return cmp * dir;
      return a.trajet.id - b.trajet.id;
    });

    const total = scored.length;
    const pageSlice = scored.slice(offset, offset + pageLimit);

    const compIds = [
      ...new Set(pageSlice.map((x) => x.trajet.trajetModele?.compagnie?.id).filter(Boolean)),
    ];
    const busMap = await getBusMapByCompagnies(compIds);

    const formattedResults = pageSlice.map(({ trajet, score }) =>
      formatTrajetResponse(trajet, busMap, score, tripType),
    );

    const metadata = calculateMetadata(formattedResults);

    const response = {
      success: true,
      meta: {
        executionTimeMs: Date.now() - startTime,
        cache: useCache ? 'MISS' : 'DISABLED',
        pagination: {
          currentPage: page,
          perPage: pageLimit,
          total,
          totalPages: Math.ceil(total / pageLimit) || 0,
          hasNext: offset + pageLimit < total,
          hasPrev: page > 1,
        },
        metadata,
        searchCriteria: {
          departure: villeDepart,
          arrival: villeArrivee,
          date,
          tripType,
          returnDate: returnDate || null,
          filters: {
            compagnieId: compId,
            priceRange: { min: minPrice || null, max: maxPrice || null },
            timeRange: `${departureTimeStart} - ${departureTimeEnd}`,
            busTypes: busTypes.length ? busTypes : null,
          },
        },
      },
      data: formattedResults,
    };

    if (tripType === 'ALLER_RETOUR' && returnDate) {
      const returnTrips = await fetchReturnTrips({
        depId: arrId,
        arrId: depId,
        dateStr: String(returnDate),
        compId,
        minPrice,
        maxPrice,
        departureTimeStart,
        departureTimeEnd,
      });
      response.meta.return = { date: returnDate, count: returnTrips.length };
      response.returnTrips = returnTrips;
    }

    if (useCache) {
      const toCache = JSON.parse(JSON.stringify(response));
      await cacheService.set(cacheKey, toCache, 60000);
    }

    return res.status(200).json(response);
  } catch (error) {
    console.error('Erreur recherche intelligente:', error);
    return res.status(500).json({
      success: false,
      message: 'Erreur lors de la recherche',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

const searchTrajetsSimple = (req, res) => {
  req.query.departureId = req.query.departureId || req.query.depart;
  req.query.arrivalId = req.query.arrivalId || req.query.arrivee;
  if (req.query.useCache == null) req.query.useCache = 'true';
  return searchTrajetsIntelligent(req, res);
};

const searchTrajetsAdvanced = async (req, res) =>
  res.status(501).json({
    success: false,
    message: 'Recherche avancée non implémentée (utilisez /search/intelligent)',
  });

const getHorairesDisponibles = async (req, res) => {
  try {
    const departureId = req.query.departureId || req.query.depart;
    const arrivalId = req.query.arrivalId || req.query.arrivee;
    const date = req.query.date || new Date().toISOString().slice(0, 10);
    if (!departureId || !arrivalId) {
      return res.status(400).json({ message: 'departureId et arrivalId requis' });
    }
    const depId = parseInt(departureId, 10);
    const arrId = parseInt(arrivalId, 10);
    if (Number.isNaN(depId) || Number.isNaN(arrId)) {
      return res.status(400).json({ message: 'IDs invalides' });
    }

    const rows = await Trajet.findAll({
      where: {
        date_depart: String(date),
        statut: 'OUVERT',
        places_disponibles: { [Op.gt]: 0 },
      },
      include: [
        {
          model: TrajetModele,
          as: 'trajetModele',
          required: true,
          where: { ville_depart_id: depId, ville_arrivee_id: arrId },
          attributes: [],
        },
      ],
      attributes: ['heure_depart'],
      order: [['heure_depart', 'ASC']],
    });

    const horaires = [...new Set(rows.map((r) => r.heure_depart))];
    return res.status(200).json({ date, departureId: depId, arrivalId: arrId, horaires });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

module.exports = {
  searchTrajetsIntelligent,
  searchTrajetsSimple,
  searchTrajetsAdvanced,
  getHorairesDisponibles,
};
