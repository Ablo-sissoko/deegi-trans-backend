'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { getPassagersParCompagnie } = require('../controllers/passagerControllers');

const router = express.Router();

router.get('/', authMiddleware, getPassagersParCompagnie);

module.exports = router;
