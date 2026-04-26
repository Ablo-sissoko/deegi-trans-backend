'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/requireRole');
const TransactionController = require('../controllers/read/TransactionController');

const router = express.Router();
/** Aligné avec le reste de l’API (admin / superadmin, casse variable selon les comptes) */
const STAFF = ['admin', 'ADMIN', 'Admin', 'superadmin', 'Superadmin'];

router.get('/export', authMiddleware, requireRole(STAFF), TransactionController.exportCsv);
router.get('/reference/:ref', authMiddleware, requireRole(STAFF), TransactionController.byReference);
router.get('/:id/timeline', authMiddleware, requireRole(STAFF), TransactionController.timeline);
router.get('/:id', authMiddleware, requireRole(STAFF), TransactionController.getById);
router.get('/', authMiddleware, requireRole(STAFF), TransactionController.list);

module.exports = router;
