'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/requireRole');
const internalFinanceSecret = require('../middleware/internalFinanceSecret');
const PayoutController = require('../controllers/operational/PayoutController');

const router = express.Router();
const ADMIN = ['admin', 'superadmin'];

router.get('/preview/:companyId', authMiddleware, requireRole(ADMIN), PayoutController.preview);
router.get('/balance/:companyId', authMiddleware, requireRole(ADMIN), PayoutController.balance);
router.post('/execute', authMiddleware, requireRole(ADMIN), PayoutController.execute);
router.post('/execute-batch', authMiddleware, requireRole(ADMIN), PayoutController.executeBatch);
router.get('/due', internalFinanceSecret, PayoutController.due);
router.get('/history', authMiddleware, requireRole(ADMIN), PayoutController.history);
router.post('/:id/retry', authMiddleware, requireRole(ADMIN), PayoutController.retry);
router.get('/:id', authMiddleware, requireRole(ADMIN), PayoutController.getById);

module.exports = router;
