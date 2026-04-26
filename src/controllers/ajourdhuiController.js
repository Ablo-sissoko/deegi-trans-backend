'use strict';

const { Op } = require('sequelize');
const {
  User,
  Trajet,
  TrajetModele,
  TrajetPlanning,
  TrajetPlanningSlot,
  Ville,
  Bus,
  Billet,
  Reservation,
  Passager,
} = require('../models');

const VILLE_ATTRS = ['id', 'nom', 'place_id', 'latitude', 'longitude'];

function parseYmd(s) {
  if (s == null || typeof s !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

function ymdLocal(date) {
  const y = date.getFullYear();
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${mo}-${d}`;
}

function combineDateAndTime(dateStr, timeStr) {
  if (!dateStr || !timeStr) return null;
  const d = parseYmd(String(dateStr));
  if (!d) return null;
  const m = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(timeStr).trim());
  if (!m) return null;
  const hours = Number(m[1]);
  const minutes = Number(m[2]);
  const seconds = Number(m[3] || 0);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) {
    return null;
  }
  const [y, mo, day] = d.split('-').map(Number);
  return new Date(y, mo - 1, day, hours, minutes, seconds, 0);
}

function startOfDay(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

function endOfDay(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d, 23, 59, 59, 999);
}

function normalizeMinutes(raw, fallback) {
  const n = Number.parseInt(String(raw ?? ''), 10);
  if (Number.isNaN(n) || n < 0) return fallback;
  if (n > 12 * 60) return 12 * 60;
  return n;
}

function trajectoryInclude(actorCid) {
  const modeleFilter =
    actorCid != null && !Number.isNaN(Number(actorCid))
      ? { where: { compagnie_id: Number(actorCid) }, required: true }
      : {};
  return {
    model: TrajetModele,
    as: 'trajetModele',
    attributes: ['id', 'compagnie_id', 'ville_depart_id', 'ville_arrivee_id', 'prix'],
    ...modeleFilter,
    include: [
      { model: Ville, as: 'villeDepart', attributes: VILLE_ATTRS },
      { model: Ville, as: 'villeArrivee', attributes: VILLE_ATTRS },
    ],
  };
}

async function resolveActor(req) {
  const actor = await User.findByPk(req.user.id);
  if (!actor) {
    return { ok: false, status: 401, message: 'Utilisateur introuvable' };
  }

  const role = String(actor.role || '').toUpperCase();
  if (role !== 'AGENT' && role !== 'ADMIN') {
    return { ok: false, status: 403, message: 'Réservé aux agents ou administrateurs' };
  }

  const actorCid =
    actor.compagnie_id != null ? Number(actor.compagnie_id) : null;
  if (actorCid != null && Number.isNaN(actorCid)) {
    return { ok: false, status: 403, message: 'Compagnie invalide pour cet utilisateur' };
  }

  return { ok: true, actor, actorCid };
}

function billetIsValidForBoarding(billetRow) {
  const billetStatus = String(billetRow?.statut || '').toUpperCase();
  if (billetStatus !== 'VALIDE') return false;
  const reservationStatus = String(billetRow?.reservation?.statut || '').toUpperCase();
  return reservationStatus !== 'ANNULE';
}

function billetIsCountedForToday(billetRow) {
  const billetStatus = String(billetRow?.statut || '').toUpperCase();
  if (billetStatus === 'ANNULE') return false;
  const reservationStatus = String(billetRow?.reservation?.statut || '').toUpperCase();
  return reservationStatus !== 'ANNULE';
}

function reservationPlacesFromBillet(billetRow) {
  const p = Number(billetRow?.reservation?.nombre_places || 0);
  if (!Number.isNaN(p) && p > 0) return p;
  const passengers = billetRow?.reservation?.passagers;
  if (Array.isArray(passengers) && passengers.length > 0) return passengers.length;
  return 1;
}

function round2(n) {
  return Number(Number(n || 0).toFixed(2));
}

function isoWeekdayMonToSun(d) {
  const js = d.getDay();
  return js === 0 ? 7 : js;
}

function weekdayLabelFr(isoDay) {
  const map = {
    1: 'Lundi',
    2: 'Mardi',
    3: 'Mercredi',
    4: 'Jeudi',
    5: 'Vendredi',
    6: 'Samedi',
    7: 'Dimanche',
  };
  return map[isoDay] || null;
}

function formatHm(date) {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function slotStatus(now, start, end) {
  if (now >= start && now <= end) return 'BOARDING';
  if (now < start) return 'UPCOMING';
  return 'ENDED';
}

const getBoardingList = async (req, res) => {
  try {
    const actorResolved = await resolveActor(req);
    if (!actorResolved.ok) {
      return res.status(actorResolved.status).json({ message: actorResolved.message });
    }
    const { actorCid } = actorResolved;

    const now = new Date();
    const graceMinutes = normalizeMinutes(req.query.grace_minutes, 10);
    const today = ymdLocal(now);
    const isoDay = isoWeekdayMonToSun(now);
    const planningModeleFilter =
      actorCid != null && !Number.isNaN(Number(actorCid))
        ? { where: { compagnie_id: Number(actorCid) }, required: true }
        : {};

    const planningSlots = await TrajetPlanningSlot.findAll({
      where: { jour_semaine: isoDay },
      include: [
        {
          model: TrajetPlanning,
          as: 'trajetPlanning',
          required: true,
          include: [
            {
              model: TrajetModele,
              as: 'trajetModele',
              required: true,
              attributes: ['id', 'compagnie_id', 'ville_depart_id', 'ville_arrivee_id', 'prix'],
              ...planningModeleFilter,
              include: [
                { model: Ville, as: 'villeDepart', attributes: VILLE_ATTRS },
                { model: Ville, as: 'villeArrivee', attributes: VILLE_ATTRS },
              ],
            },
          ],
        },
        {
          model: Bus,
          as: 'bus',
          attributes: ['id', 'nom_bus', 'numero_bus', 'places'],
        },
      ],
      order: [
        ['heure_depart', 'ASC'],
        ['id', 'ASC'],
      ],
    });
    const planningIds = [
      ...new Set(
        planningSlots
          .map((s) => Number(s.trajet_planning_id))
          .filter((n) => !Number.isNaN(n) && n > 0),
      ),
    ];

    const slotsFromPlanning = [];
    for (const s of planningSlots) {
      const h = String(s.heure_depart || '').trim();
      if (!h) continue;
      const departureAt = combineDateAndTime(today, h);
      if (!departureAt) continue;
      slotsFromPlanning.push({
        planning_id: Number(s.trajet_planning_id),
        heure_depart: h,
        departureAt,
        graceEndAt: new Date(departureAt.getTime() + graceMinutes * 60 * 1000),
        bus: s.bus || null,
        trajetModele: s.trajetPlanning?.trajetModele || null,
      });
    }

    slotsFromPlanning.sort((a, b) => {
      if (a.departureAt.getTime() !== b.departureAt.getTime()) {
        return a.departureAt.getTime() - b.departureAt.getTime();
      }
      return a.planning_id - b.planning_id;
    });

    const trajets = planningIds.length
      ? await Trajet.findAll({
          where: {
            date_depart: today,
            trajet_planning_id: { [Op.in]: planningIds },
          },
          include: [
            {
              model: Bus,
              as: 'bus',
              attributes: ['id', 'nom_bus', 'numero_bus', 'places'],
            },
            trajectoryInclude(actorCid),
            {
              model: Billet,
              as: 'billets',
              required: false,
              attributes: ['id', 'trajet_id', 'reservation_id', 'numero_billet', 'statut', 'prix_total'],
              include: [
                {
                  model: Reservation,
                  as: 'reservation',
                  required: false,
                  attributes: ['id', 'statut', 'nombre_places'],
                  include: [{ model: Passager, as: 'passagers', attributes: ['id', 'nom', 'prenom'] }],
                },
              ],
            },
          ],
        })
      : [];

    const trajetBySlotKey = new Map();
    for (const t of trajets) {
      const key = `${Number(t.trajet_planning_id)}|${String(t.heure_depart || '').trim()}`;
      trajetBySlotKey.set(key, t);
    }

    const slots = [];
    for (const s of slotsFromPlanning) {
      const key = `${s.planning_id}|${s.heure_depart}`;
      const trajet = trajetBySlotKey.get(key);
      if (!trajet) continue; // On ne garde que les instances du jour réellement générées.
      slots.push({
        ...s,
        trajet,
      });
    }

    let selectedSlot = null;
    let selectedIndex = -1;
    for (let i = 0; i < slots.length; i += 1) {
      const s = slots[i];
      const st = slotStatus(now, s.departureAt, s.graceEndAt);
      if (st === 'BOARDING' || st === 'UPCOMING') {
        selectedSlot = s;
        selectedIndex = i;
        break;
      }
    }

    const mapTrajetToBoarding = (slot) => {
      const trajet = slot.trajet;
      const status = slotStatus(now, slot.departureAt, slot.graceEndAt);
      const billetsValides = Array.isArray(trajet.billets)
        ? trajet.billets.filter(billetIsValidForBoarding)
        : [];

      const passagers = [];
      for (const billet of billetsValides) {
        const psgs = Array.isArray(billet?.reservation?.passagers)
          ? billet.reservation.passagers
          : [];
        for (const p of psgs) {
          passagers.push({
            nom: p.nom,
            prenom: p.prenom,
            seat: null,
            ticket_number: billet.numero_billet,
          });
        }
      }

      return {
        trajet_id: trajet.id,
        date_depart: trajet.date_depart,
        status,
        ville_depart:
          trajet.trajetModele?.villeDepart?.nom || slot.trajetModele?.villeDepart?.nom || null,
        ville_arrivee:
          trajet.trajetModele?.villeArrivee?.nom || slot.trajetModele?.villeArrivee?.nom || null,
        departure_time: trajet.heure_depart,
        departure_at: slot.departureAt.toISOString(),
        grace_end_at: slot.graceEndAt.toISOString(),
        bus: trajet.bus?.nom_bus || slot.bus?.nom_bus || null,
        passagers,
      };
    };

    const currentTrajet = selectedSlot ? mapTrajetToBoarding(selectedSlot) : null;
    const nextSlot = selectedIndex >= 0 ? slots[selectedIndex + 1] || null : null;
    const nextTrajet = nextSlot
      ? {
          trajet_id: nextSlot.trajet.id,
          date_depart: nextSlot.trajet.date_depart,
          heure_depart: nextSlot.trajet.heure_depart,
          departure_at: nextSlot.departureAt.toISOString(),
          bus: nextSlot.trajet.bus?.nom_bus || nextSlot.bus?.nom_bus || null,
        }
      : null;

    const activeWindow = currentTrajet
      ? {
          start: currentTrajet.departure_at,
          end: currentTrajet.grace_end_at,
          grace_minutes: graceMinutes,
        }
      : null;

    return res.status(200).json({
      now: now.toISOString(),
      now_hm: formatHm(now),
      date: today,
      jour_semaine: {
        numero: isoDay,
        libelle: weekdayLabelFr(isoDay),
      },
      rule: {
        switch_after_departure_minutes: graceMinutes,
      },
      window: activeWindow,
      current_trajet: currentTrajet,
      next_trajet: nextTrajet,
      // Compatibilité front historique.
      boardings: currentTrajet ? [currentTrajet] : [],
      next_departure: nextTrajet
        ? {
            date_depart: nextTrajet.date_depart,
            departure_time: nextTrajet.heure_depart,
            departure_at: nextTrajet.departure_at,
          }
        : null,
    });
  } catch (e) {
    console.error('getBoardingList error:', e);
    return res.status(500).json({ message: e.message || 'Erreur serveur' });
  }
};

const getTodayActivities = async (req, res) => {
  try {
    const actorResolved = await resolveActor(req);
    if (!actorResolved.ok) {
      return res.status(actorResolved.status).json({ message: actorResolved.message });
    }
    const { actorCid } = actorResolved;

    let dateStr = parseYmd(req.query.date);
    if (!dateStr) dateStr = ymdLocal(new Date());

    const dayStart = startOfDay(dateStr);
    const dayEnd = endOfDay(dateStr);
    const isoDay = isoWeekdayMonToSun(dayStart);

    const trajets = await Trajet.findAll({
      where: {
        date_depart: {
          [Op.between]: [ymdLocal(dayStart), ymdLocal(dayEnd)],
        },
      },
      include: [
        {
          model: Bus,
          as: 'bus',
          attributes: ['id', 'nom_bus', 'numero_bus', 'places'],
        },
        trajectoryInclude(actorCid),
        {
          model: Billet,
          as: 'billets',
          required: false,
          attributes: ['id', 'statut', 'prix_total'],
          include: [
            {
              model: Reservation,
              as: 'reservation',
              required: false,
              attributes: ['id', 'statut', 'nombre_places'],
              include: [{ model: Passager, as: 'passagers', attributes: ['id'] }],
            },
          ],
        },
      ],
      order: [
        ['heure_depart', 'ASC'],
        ['id', 'ASC'],
      ],
    });

    const busIds = new Set();
    let billetsTotal = 0;
    let revenuTotal = 0;

    const formattedTrajets = trajets.map((trajet) => {
      if (trajet.bus?.id != null) {
        busIds.add(Number(trajet.bus.id));
      }

      const billetsActifs = Array.isArray(trajet.billets)
        ? trajet.billets.filter(billetIsCountedForToday)
        : [];

      const billetsVendus = billetsActifs.reduce(
        (sum, b) => sum + reservationPlacesFromBillet(b),
        0,
      );

      const revenuTrajet = billetsActifs.reduce((sum, b) => {
        const prixTotalBillet = Number(b.prix_total);
        if (!Number.isNaN(prixTotalBillet) && prixTotalBillet > 0) {
          return sum + prixTotalBillet;
        }
        const prixTrajet = Number(trajet.prix || trajet.trajetModele?.prix || 0);
        return sum + prixTrajet * reservationPlacesFromBillet(b);
      }, 0);

      const capacite = Number(trajet.bus?.places || trajet.places_total || 0);
      const tauxRemplissage =
        capacite > 0 ? round2((billetsVendus / capacite) * 100) : 0;

      billetsTotal += billetsVendus;
      revenuTotal += revenuTrajet;

      return {
        trajet_id: trajet.id,
        heure_depart: trajet.heure_depart,
        bus: trajet.bus?.nom_bus || null,
        capacite,
        billets_vendus: billetsVendus,
        taux_remplissage: tauxRemplissage,
      };
    });

    return res.status(200).json({
      date: dateStr,
      jour_semaine: {
        numero: isoDay,
        libelle: weekdayLabelFr(isoDay),
      },
      summary: {
        trajets_total: trajets.length,
        bus_total: busIds.size,
        billets_total: billetsTotal,
        revenu_total: round2(revenuTotal),
      },
      trajets: formattedTrajets,
    });
  } catch (e) {
    console.error('getTodayActivities error:', e);
    return res.status(500).json({ message: e.message || 'Erreur serveur' });
  }
};

module.exports = {
  getBoardingList,
  getTodayActivities,
};