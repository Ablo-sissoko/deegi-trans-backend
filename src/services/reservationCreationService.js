'use strict';

/**
 * Création réservation + billet dans une transaction existante (paiement ou HTTP).
 */

const crypto = require('crypto');
const QRCode = require('qrcode');
const { Transaction, Op } = require('sequelize');
const {
  sequelize,
  Trajet,
  TrajetModele,
  Ville,
  Reservation,
  Passager,
  Billet,
  Bus,
} = require('../models');
const { assertTrajetDateWithinHorizon } = require('../config/businessRules');

const VILLE_ATTRS = ['id', 'nom', 'place_id', 'latitude', 'longitude'];

async function syncTrajetAvailabilityByCapacity(trajet, transaction) {
  const lockedTrajet = await Trajet.findByPk(trajet.id, {
    transaction,
    lock: Transaction.LOCK.UPDATE,
    include: [{ model: Bus, as: 'bus', attributes: ['id', 'places'] }],
  });
  if (!lockedTrajet) {
    throw new Error('Trajet introuvable');
  }

  const capacity = Number(lockedTrajet.bus?.places || lockedTrajet.places_total || 0);
  const reserved = Number(
    (await Reservation.sum('nombre_places', {
      where: {
        trajet_id: lockedTrajet.id,
        statut: { [Op.ne]: 'ANNULE' },
      },
      transaction,
    })) || 0,
  );
  const available = Math.max(0, capacity - reserved);

  await lockedTrajet.update(
    {
      places_total: capacity,
      places_disponibles: available,
    },
    { transaction },
  );

  return { trajet: lockedTrajet, capacity, reserved, available };
}

function generateNumeroBillet() {
  return `BILLET-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

const QR_SECRET = process.env.QR_SECRET || 'deegitrans-default-secret';
const signQrPayload = (payload) => crypto.createHmac('sha256', QR_SECRET).update(payload).digest('hex');

const buildQrSignString = (numero, trajetId) =>
  `${String(numero || '').trim()}|${String(trajetId === undefined || trajetId === null ? '' : trajetId)}`;

function resolveBilletType(trajet, rawType) {
  let billetType = 'ALLER_SIMPLE';
  if (rawType !== undefined && rawType !== null && String(rawType).trim() !== '') {
    const ty = String(rawType).toUpperCase().replace(/\s+/g, '_');
    billetType = ty.includes('RETOUR') ? 'ALLER_RETOUR' : 'ALLER_SIMPLE';
  } else {
    const trajetType = String(trajet?.type || '').toUpperCase();
    billetType = trajetType.includes('RETOUR') ? 'ALLER_RETOUR' : 'ALLER_SIMPLE';
  }
  return billetType;
}

/**
 * Crée réservation + passagers + billet (sans commit).
 * @param {{ userId: number, trajet_id: number, passagers: Array, nombre_places?: number, type?: * }} payload
 */
async function createReservationAndBilletCore(payload, t) {
  const { userId, trajet_id: rawTid, passagers, nombre_places, type: rawType } = payload;
  const trajetId = Number(rawTid);
  if (!trajetId || Number.isNaN(trajetId)) throw new Error('trajet_id invalide');
  if (!Array.isArray(passagers) || passagers.length < 1) {
    throw new Error('passagers doit être un tableau non vide');
  }
  for (const p of passagers) {
    if (!p || !String(p.nom || '').trim() || !String(p.prenom || '').trim()) {
      throw new Error('Chaque passager doit avoir nom et prenom');
    }
  }

  const requestedPlaces =
    nombre_places != null ? Number(nombre_places) : passagers.length;
  if (!Number.isInteger(requestedPlaces) || requestedPlaces < 1) {
    throw new Error('nombre_places invalide');
  }
  if (requestedPlaces !== passagers.length) {
    throw new Error('nombre_places doit correspondre au nombre de passagers');
  }

  const trajet = await Trajet.findByPk(trajetId, {
    transaction: t,
    lock: Transaction.LOCK.UPDATE,
  });

  if (!trajet) throw new Error('Trajet introuvable');
  if (String(trajet.statut).toUpperCase() !== 'OUVERT') {
    throw new Error("Ce trajet n'accepte plus de réservations");
  }

  const horizon = assertTrajetDateWithinHorizon(trajet.date_depart);
  if (!horizon.ok) throw new Error(horizon.message);

  const syncBefore = await syncTrajetAvailabilityByCapacity(trajet, t);
  if (syncBefore.available < requestedPlaces) {
    throw new Error(`Places insuffisantes (${syncBefore.available} disponible(s))`);
  }

  const billetType = resolveBilletType(trajet, rawType);

  const reservation = await Reservation.create(
    {
      user_id: userId,
      trajet_id: trajetId,
      nombre_places: requestedPlaces,
      statut: 'CONFIRME',
    },
    { transaction: t },
  );

  await Passager.bulkCreate(
    passagers.map((p) => ({
      reservation_id: reservation.id,
      nom: String(p.nom).trim(),
      prenom: String(p.prenom).trim(),
    })),
    { transaction: t },
  );
  await syncTrajetAvailabilityByCapacity(trajet, t);

  const numero_billet = generateNumeroBillet();
  const qrSignString = buildQrSignString(numero_billet, trajetId);
  const signature = signQrPayload(qrSignString);
  const qrCodeDataUrl = await QRCode.toDataURL(
    JSON.stringify({
      numero: numero_billet,
      trajet_id: trajetId,
      signature,
    }),
  );
  const passagersCreated = await Passager.findAll({
    where: { reservation_id: reservation.id },
    transaction: t,
    order: [['id', 'ASC']],
  });
  const trajetFull = await Trajet.findByPk(trajetId, {
    transaction: t,
    include: [
      {
        model: TrajetModele,
        as: 'trajetModele',
        attributes: ['id', 'compagnie_id', 'ville_depart_id', 'ville_arrivee_id', 'prix'],
        include: [
          { model: Ville, as: 'villeDepart', attributes: VILLE_ATTRS },
          { model: Ville, as: 'villeArrivee', attributes: VILLE_ATTRS },
        ],
      },
    ],
  });

  const fileName = `billet-${numero_billet}.pdf`;

  const expiration = new Date(`${trajet.date_depart}T${trajet.heure_depart || '00:00'}:00`);
  expiration.setHours(expiration.getHours() + 2);

  const prixUnitaire = Number(trajetFull?.trajetModele?.prix ?? trajetFull?.prix ?? trajet.prix ?? 0);
  const prixTotal = Number((prixUnitaire * requestedPlaces).toFixed(2));

  const billet = await Billet.create(
    {
      reservation_id: reservation.id,
      trajet_id: trajetId,
      numero_billet,
      pdf_url: `/billets/${fileName}`,
      statut: 'VALIDE',
      date_expiration: expiration,
      prix_unitaire: prixUnitaire,
      prix_total: prixTotal,
      type: billetType,
    },
    { transaction: t },
  );

  return {
    reservation,
    billet,
    trajetFull,
    passagersCreated,
    qrCodeDataUrl,
    prixUnitaire,
    prixTotal,
    billetType,
    numero_billet,
  };
}

module.exports = {
  createReservationAndBilletCore,
  syncTrajetAvailabilityByCapacity,
};
