'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const {
  createTrajetPlanning,
  getPlanningsByModele,
  updateTrajetPlanning,
  deleteTrajetPlanning,
} = require('../controllers/trajetPlanningControllers');

const router = express.Router();


router.get('/modele/:trajetModeleId', getPlanningsByModele);
router.post('/', authMiddleware, createTrajetPlanning);
router.put('/:id', authMiddleware, updateTrajetPlanning);
router.delete('/:id', authMiddleware, deleteTrajetPlanning);

module.exports = router;
