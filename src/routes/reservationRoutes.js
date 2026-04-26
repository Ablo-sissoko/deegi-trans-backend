'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const {
  createReservation,
  getMesReservations,
  getReservationById,
  getReservationsParCompagnie,
  annulerReservation,
  scanBillet,
  previewBilletEntree,
  validerEmbarquementBillets,
} = require('../controllers/reservationControllers');

const router = express.Router();

router.post('/', authMiddleware, createReservation);
router.get('/mes-reservations', authMiddleware, getMesReservations);
/** Réservations groupées par compagnie (agent / admin) — avant /:id */
router.get('/par-compagnie', authMiddleware, getReservationsParCompagnie);
/** Lecture seule : infos billet + éligibilité, sans changer le statut */
router.post('/billets/preview-entree', previewBilletEntree);
/** Multiselection : marque les billets UTILISE (JWT agent/admin compagnie) */
router.post(
  '/billets/valider-embarquement',
  authMiddleware,
  validerEmbarquementBillets,
);
router.post('/scan', scanBillet);
router.get('/:id', authMiddleware, getReservationById);
router.post('/:id/annuler', authMiddleware, annulerReservation);

module.exports = router;

