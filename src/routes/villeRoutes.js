'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const {
  getVilles,
  createVille,
  enrichirVilleCompagnie,
  searchVilles,
  searchVillesQuick,
  getPopularCities,
} = require('../controllers/villeControllers');

const router = express.Router();

router.get('/search', searchVilles);
router.get('/search-quick', searchVillesQuick);
router.get('/popular', getPopularCities);
router.get('/', getVilles);
/** Compagnie : ajouter une ville absente (JWT + compagnie_id) */
router.post('/enrichir-compagnie', authMiddleware, enrichirVilleCompagnie);
router.post('/', authMiddleware, createVille);

module.exports = router;
