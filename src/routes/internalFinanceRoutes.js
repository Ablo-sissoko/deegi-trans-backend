'use strict';

const express = require('express');
const internalFinanceSecret = require('../middleware/internalFinanceSecret');
const SystemFinanceController = require('../controllers/internal/SystemFinanceController');

const router = express.Router();

router.post('/payouts/run', internalFinanceSecret, SystemFinanceController.runPayouts);
router.post('/reconcile', internalFinanceSecret, SystemFinanceController.reconcile);
router.post('/retry-failed', internalFinanceSecret, SystemFinanceController.retryFailed);
router.post('/payments/decision', internalFinanceSecret, SystemFinanceController.paymentDecision);

module.exports = router;
