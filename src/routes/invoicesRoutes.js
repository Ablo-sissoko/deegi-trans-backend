'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/requireRole');
const InvoiceController = require('../controllers/operational/InvoiceController');

const router = express.Router();
const ADMIN = ['admin', 'superadmin'];

router.post('/generate', authMiddleware, requireRole(ADMIN), InvoiceController.generate);
router.post('/generate-company', authMiddleware, requireRole(ADMIN), InvoiceController.generateCompany);
router.get('/:id', authMiddleware, requireRole(ADMIN), InvoiceController.download);
router.get('/', authMiddleware, requireRole(ADMIN), InvoiceController.list);

module.exports = router;
