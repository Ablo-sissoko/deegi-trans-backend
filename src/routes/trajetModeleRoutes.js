'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const {
  createTrajetModele,
  getTrajetModeles,
  getTrajetModeleById,
  updateTrajetModele,
  deleteTrajetModele,
} = require('../controllers/trajetModeleControllers');

const router = express.Router();


router.get('/', getTrajetModeles);
router.get('/:id', getTrajetModeleById);
router.post('/', authMiddleware, createTrajetModele);
router.put('/:id', authMiddleware, updateTrajetModele);
router.delete('/:id', authMiddleware, deleteTrajetModele);

module.exports = router;
