'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/requireRole');
const RefundController = require('../controllers/operational/RefundController');

const router = express.Router();
const ADMIN = ['admin', 'superadmin'];

router.post('/request', authMiddleware, RefundController.request);
router.get(
  '/preview/:transactionId',
  authMiddleware,
  RefundController.preview,
);
router.post('/execute/:requestId', authMiddleware, RefundController.execute);
router.post('/approve/:id', authMiddleware, requireRole(ADMIN), RefundController.approve);
router.post('/reject/:id', authMiddleware, requireRole(ADMIN), RefundController.reject);
router.post('/cancel/:id', authMiddleware, RefundController.cancel);
router.get('/transaction/:transactionId', authMiddleware, RefundController.byTransaction);
router.get('/:id', authMiddleware, RefundController.getById);

module.exports = router;
