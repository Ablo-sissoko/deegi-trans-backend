'use strict';

const express = require('express');
const router = express.Router();
const {
  searchTrajetsIntelligent,
  searchTrajetsSimple,
  searchTrajetsAdvanced,
  getHorairesDisponibles,
} = require('../controllers/trajetIntelligentController');

router.get('/search/intelligent', searchTrajetsIntelligent);
router.get('/search/simple', searchTrajetsSimple);
router.get('/search/advanced', searchTrajetsAdvanced);
router.get('/horaires', getHorairesDisponibles);

module.exports = router;

