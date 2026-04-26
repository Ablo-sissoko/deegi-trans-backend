'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const {
  createTrajetRegle,
  getReglesByModele,
  updateTrajetRegle,
  deleteTrajetRegle,
} = require('../controllers/trajetRegleControllers');

const router = express.Router();

router.get('/modele/:trajetModeleId', authMiddleware, getReglesByModele);
router.post('/', authMiddleware, createTrajetRegle);
router.put('/:id', authMiddleware, updateTrajetRegle);
router.delete('/:id', authMiddleware, deleteTrajetRegle);

module.exports = router;
