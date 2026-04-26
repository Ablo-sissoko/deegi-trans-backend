'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/requireRole');
const RefundPolicyController = require('../controllers/admin/RefundPolicyController');

const router = express.Router();
const ADMIN = ['admin', 'superadmin'];

router.post('/simulate', authMiddleware, requireRole(ADMIN), RefundPolicyController.simulate);
router.get('/:id/history', authMiddleware, requireRole(ADMIN), RefundPolicyController.history);
router.post('/:id/duplicate', authMiddleware, requireRole(ADMIN), RefundPolicyController.duplicate);
router.post('/:id/rules', authMiddleware, requireRole(ADMIN), RefundPolicyController.addRules);
router.post('/:id/toggle', authMiddleware, requireRole(ADMIN), RefundPolicyController.toggle);
router.put('/:id', authMiddleware, requireRole(ADMIN), RefundPolicyController.update);
router.get('/:id', authMiddleware, requireRole(ADMIN), RefundPolicyController.getById);
router.get('/', authMiddleware, requireRole(ADMIN), RefundPolicyController.list);
router.post('/', authMiddleware, requireRole(ADMIN), RefundPolicyController.create);

module.exports = router;
