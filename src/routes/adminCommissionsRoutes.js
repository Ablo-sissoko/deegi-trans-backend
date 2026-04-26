'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/requireRole');
const CommissionController = require('../controllers/admin/CommissionController');

const router = express.Router();
const ADMIN = ['admin', 'superadmin'];

router.post('/simulate', authMiddleware, requireRole(ADMIN), CommissionController.simulate);
router.get('/:id/history', authMiddleware, requireRole(ADMIN), CommissionController.history);
router.post('/:id/toggle', authMiddleware, requireRole(ADMIN), CommissionController.toggle);
router.put('/:id', authMiddleware, requireRole(ADMIN), CommissionController.update);
router.get('/:id', authMiddleware, requireRole(ADMIN), CommissionController.getById);
router.get('/', authMiddleware, requireRole(ADMIN), CommissionController.list);
router.post('/', authMiddleware, requireRole(ADMIN), CommissionController.create);

module.exports = router;
