const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const {
  createBus,
  getBusById,
  getBusesByCompagnie,
  getAllBuses,
  updateBus,
  deleteBus,
} = require('../controllers/busControllers');

const router = express.Router();

router.get('/', getAllBuses);
router.get('/compagnie/:compagnieId', getBusesByCompagnie);
router.get('/:id', getBusById);
router.post('/', authMiddleware, createBus);
router.put('/:id', authMiddleware, updateBus);
router.delete('/:id', authMiddleware, deleteBus);

module.exports = router;
