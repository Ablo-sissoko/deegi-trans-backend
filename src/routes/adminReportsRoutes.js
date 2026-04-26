'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/requireRole');
const FinancialReportController = require('../controllers/admin/FinancialReportController');
const CompanyDashboardController = require('../controllers/admin/CompanyDashboardController');

const router = express.Router();
const ADMIN = ['ADMIN', 'superadmin'];

router.get('/export', authMiddleware, requireRole(ADMIN), FinancialReportController.exportReport);
router.get('/company-dashboard', authMiddleware, requireRole(ADMIN), CompanyDashboardController.companyDashboard);
router.get('/dashboard', authMiddleware, requireRole(ADMIN), FinancialReportController.dashboard);
router.get('/profit', authMiddleware, requireRole(ADMIN), FinancialReportController.profit);
router.get('/refund-losses', authMiddleware, requireRole(ADMIN), FinancialReportController.refundLosses);
router.get('/commissions', authMiddleware, requireRole(ADMIN), FinancialReportController.commissions);
router.get('/revenue', authMiddleware, requireRole(ADMIN), FinancialReportController.revenue);

module.exports = router;
