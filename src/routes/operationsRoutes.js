'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/requireRole');
const {
  getBoardingList,
  getTodayActivities,
} = require('../controllers/ajourdhuiController');

const router = express.Router();
const ALLOWED_ROLES = ['AGENT', 'ADMIN', 'superadmin'];

router.get('/boarding', authMiddleware, requireRole(ALLOWED_ROLES), getBoardingList);
router.get('/today', authMiddleware, requireRole(ALLOWED_ROLES), getTodayActivities);

module.exports = router;
