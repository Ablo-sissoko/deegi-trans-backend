'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const {
  createTrajet,
  getTrajets,
  getTrajetById,
  getTrajetsByModeleAndDate,
  updateTrajet,
} = require('../controllers/trajetReelControllers');

const router = express.Router();

router.get('/', getTrajets);
router.post('/modele/:trajetModeleId/date', getTrajetsByModeleAndDate);
router.get('/:id', getTrajetById);
router.post('/', authMiddleware, createTrajet);
router.put('/:id', authMiddleware, updateTrajet);

module.exports = router;
