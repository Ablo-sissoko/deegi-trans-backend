'use strict';

const express = require('express');
const router = express.Router();
const {
  getPopularRoutes,
  getPopularRoutesSimple,
  searchTrajets,
} = require('../controllers/popularRoutesController');

router.get('/popular', getPopularRoutes);
router.get('/popular-simple', getPopularRoutesSimple);
router.get('/search', searchTrajets);

module.exports = router;

