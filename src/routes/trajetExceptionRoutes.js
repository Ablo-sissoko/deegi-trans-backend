'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const {
  createTrajetException,
  getExceptionsByModele,
  deleteTrajetException,
} = require('../controllers/trajetExceptionControllers');

const router = express.Router();

router.get('/modele/:trajetModeleId', authMiddleware, getExceptionsByModele);
router.post('/', authMiddleware, createTrajetException);
router.delete('/:id', authMiddleware, deleteTrajetException);

module.exports = router;
