'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { getBilletsByCreatedAt } = require('../controllers/billetControllers');

const router = express.Router();

router.get('/', authMiddleware, getBilletsByCreatedAt);

module.exports = router;
