const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const {
  createAvis,
  getAvisByCompagnie,
  getAllAvis,
  updateAvis,
} = require('../controllers/avisControllers');

const router = express.Router();

router.get('/', getAllAvis);
router.get('/compagnie/:compagnieId', getAvisByCompagnie);
router.post('/', authMiddleware, createAvis);
router.put('/:id', authMiddleware, updateAvis);

module.exports = router;
