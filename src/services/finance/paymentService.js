'use strict';

const crypto = require('crypto');
const { Op, Transaction } = require('sequelize');
const db = require('../../models');
const { sequelize, Billet, Reservation, FinancialTransaction, Trajet, TrajetModele } = db;
const { TX } = require('../../constants/financialStatuses');
const { financeLog } = require('../../utils/financeLog');
const { assertTrajetDateWithinHorizon } = require('../../config/businessRules');
const { settleTicketPayment } = require('./paymentSettlementService');
const {
  syncTrajetAvailabilityByCapacity,
  createReservationAndBilletCore,
} = require('../reservationCreationService');
const { generateAndSaveBilletPdf } = require('../../controllers/reservationControllers');

function newReferenceInterne() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return crypto.randomBytes(16).toString('hex');
}

async function initiatePayment({
  userId,
  billetId,
  montant: montantBody,
  gateway = 'mock',
  idempotencyKey,
  fundingSource = 'external',
}) {
  if (idempotencyKey) {
    const existing = await FinancialTransaction.findOne({
      where: { idempotency_key: idempotencyKey, user_id: userId },
    });
    if (existing) {
      financeLog('payment.initiate.idempotent', { transaction_id: existing.id });
      return { transaction: existing, reused: true };
    }
  }

  const billet = await Billet.findByPk(billetId, {
    include: [{ model: Reservation, as: 'reservation', attributes: ['id', 'user_id'] }],
  });
  if (!billet) throw new Error('Billet introuvable');
  if (Number(billet.reservation.user_id) !== Number(userId)) {
    throw new Error('Ce billet ne vous appartient pas');
  }

  const expected = Number(billet.prix_total);
  const montant = montantBody != null ? Number(montantBody) : expected;
  if (!Number.isFinite(montant) || montant <= 0) throw new Error('Montant invalide');
  if (Math.abs(montant - expected) > 0.01) throw new Error('Montant incompatible avec le billet');

  const reference_interne = newReferenceInterne();

  const txRow = await FinancialTransaction.create({
    type: 'paiement',
    sens: 'in',
    montant,
    statut: TX.PENDING,
    reference_interne,
    idempotency_key: idempotencyKey || null,
    billet_id: billet.id,
    user_id: userId,
    metadata: { gateway, funding_source: fundingSource },
  });

  financeLog('payment.initiate', { transaction_id: txRow.id, billet_id: billet.id, gateway });
  return { transaction: txRow, reused: false };
}

/**
 * Paiement avant réservation : calcule le montant côté serveur, crée une transaction pending sans billet.
 */
async function initiateBookingCheckout({
  userId,
  trajet_id,
  passagers,
  nombre_places,
  type: rawType,
  gateway = 'orangemoney',
  fundingSource = 'external',
  idempotencyKey,
}) {
  const trajetId = Number(trajet_id);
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

  if (idempotencyKey) {
    const existing = await FinancialTransaction.findOne({
      where: { idempotency_key: idempotencyKey, user_id: userId },
    });
    if (existing) {
      financeLog('payment.booking.initiate.idempotent', { transaction_id: existing.id });
      return { transaction: existing, reused: true };
    }
  }

  const normalizedPassagers = passagers.map((p) => ({
    nom: String(p.nom).trim(),
    prenom: String(p.prenom).trim(),
  }));

  const quote = await sequelize.transaction(async (t) => {
    const trajet = await Trajet.findByPk(trajetId, {
      transaction: t,
      lock: Transaction.LOCK.UPDATE,
      include: [
        {
          model: TrajetModele,
          as: 'trajetModele',
          attributes: ['id', 'compagnie_id', 'ville_depart_id', 'ville_arrivee_id', 'prix'],
        },
      ],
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

    const prixUnitaire = Number(trajet?.trajetModele?.prix ?? trajet?.prix ?? 0);
    const montant = Number((prixUnitaire * requestedPlaces).toFixed(2));
    if (!Number.isFinite(montant) || montant <= 0) throw new Error('Montant calculé invalide');

    return { montant, trajetId, requestedPlaces };
  });

  const reference_interne = newReferenceInterne();

  const txRow = await FinancialTransaction.create({
    type: 'paiement',
    sens: 'in',
    montant: quote.montant,
    statut: TX.PENDING,
    reference_interne,
    idempotency_key: idempotencyKey || null,
    billet_id: null,
    user_id: userId,
    metadata: {
      gateway,
      funding_source: fundingSource,
      pending_booking: {
        trajet_id: quote.trajetId,
        passagers: normalizedPassagers,
        nombre_places: quote.requestedPlaces,
        type: rawType != null ? rawType : undefined,
      },
    },
  });

  financeLog('payment.booking.initiate', {
    transaction_id: txRow.id,
    trajet_id: trajetId,
    montant: quote.montant,
    gateway,
  });

  return { transaction: txRow, reused: false };
}

async function applyGatewayDecision(referenceInterne, { success, gatewayPayload = {} }) {
  const txRow = await FinancialTransaction.findOne({
    where: { reference_interne: referenceInterne },
  });
  if (!txRow) throw new Error('Transaction introuvable');
  if (txRow.statut === TX.SUCCEEDED) {
    return { transaction: txRow, alreadyFinal: true };
  }
  /** Après un faux échec (réponse DeegiPay mal interprétée), la même commande peut être finalisée avec succès. */
  if (success && txRow.statut === TX.FAILED) {
    financeLog('payment.recover_pending', { transaction_id: txRow.id });
    await txRow.update({
      statut: TX.PENDING,
      metadata: {
        ...txRow.metadata,
        recovered_from_failed_at: new Date().toISOString(),
      },
    });
    await txRow.reload();
  }
  if (txRow.statut === TX.CANCELLED || txRow.statut === TX.FAILED) {
    throw new Error('Transaction terminée, mise à jour impossible');
  }

  let pdfPayload = null;

  await sequelize.transaction(async (t) => {
    const locked = await FinancialTransaction.findByPk(txRow.id, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (locked.statut === TX.SUCCEEDED) return;

    if (!success) {
      await locked.update(
        {
          statut: TX.FAILED,
          metadata: { ...locked.metadata, gatewayPayload },
        },
        { transaction: t },
      );
      financeLog('payment.failed', { transaction_id: locked.id });
      return;
    }

    await locked.update(
      {
        statut: TX.PROCESSING,
        metadata: { ...locked.metadata, gatewayPayload },
      },
      { transaction: t },
    );

    let working = await FinancialTransaction.findByPk(txRow.id, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (!working.billet_id && working.metadata?.pending_booking) {
      const pb = working.metadata.pending_booking;
      const created = await createReservationAndBilletCore(
        {
          userId: working.user_id,
          trajet_id: pb.trajet_id,
          passagers: pb.passagers,
          nombre_places: pb.nombre_places,
          type: pb.type,
        },
        t,
      );

      if (Math.abs(Number(created.billet.prix_total) - Number(working.montant)) > 0.01) {
        throw new Error('Montant billet incompatible avec la transaction (relancez le paiement)');
      }

      const clearedMeta = { ...working.metadata, gatewayPayload, pending_booking: null };
      await working.update(
        { billet_id: created.billet.id, metadata: clearedMeta },
        { transaction: t },
      );

      working = await FinancialTransaction.findByPk(txRow.id, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      pdfPayload = {
        numero_billet: created.numero_billet,
        trajetFull: created.trajetFull,
        passagersCreated: created.passagersCreated,
        qrCodeDataUrl: created.qrCodeDataUrl,
        prixUnitaire: created.prixUnitaire,
        prixTotal: created.prixTotal,
        billetType: created.billetType,
      };
    }

    await settleTicketPayment(working, t);

    await working.update({ statut: TX.SUCCEEDED }, { transaction: t });
    financeLog('payment.succeeded', { transaction_id: working.id });
  });

  if (pdfPayload) {
    generateAndSaveBilletPdf(pdfPayload).catch((err) => {
      console.error('Erreur génération PDF billet (paiement):', err?.message || err);
    });
  }

  return { transaction: await txRow.reload(), alreadyFinal: false };
}

async function getStatusByReference(reference) {
  const row = await FinancialTransaction.findOne({
    where: {
      [Op.or]: [{ reference_interne: reference }, { reference_externe: reference }],
    },
  });
  return row;
}

async function getById(id) {
  return FinancialTransaction.findByPk(id, {
    include: [
      { model: db.WalletTransaction, as: 'walletMouvements', required: false },
      { model: Billet, as: 'billet', required: false },
    ],
  });
}

async function retryPayment(transactionId, userId) {
  const txRow = await FinancialTransaction.findByPk(transactionId);
  if (!txRow) throw new Error('Transaction introuvable');
  if (userId && Number(txRow.user_id) !== Number(userId)) throw new Error('Accès refusé');
  if (txRow.type !== 'paiement') throw new Error('Type de transaction incompatible');
  if (txRow.statut !== TX.FAILED) {
    throw new Error('Seuls les paiements en échec peuvent être relancés');
  }
  await txRow.update({ statut: TX.PENDING, metadata: { ...txRow.metadata, retried_at: new Date().toISOString() } });
  financeLog('payment.retry', { transaction_id: txRow.id });
  return txRow;
}

module.exports = {
  initiatePayment,
  initiateBookingCheckout,
  applyGatewayDecision,
  getStatusByReference,
  getById,
  retryPayment,
};
