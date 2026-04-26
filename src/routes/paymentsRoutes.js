'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const internalFinanceSecret = require('../middleware/internalFinanceSecret');
const PaymentController = require('../controllers/operational/PaymentController');

const router = express.Router();

router.post('/booking/initiate', authMiddleware, PaymentController.initiateBooking);
router.post('/booking/finalize', authMiddleware, PaymentController.finalizeBooking);
router.post('/booking/deegipay/option', authMiddleware, PaymentController.deegipayOption);
router.post('/booking/deegipay/finalize', authMiddleware, PaymentController.deegipayFinalize);
router.post('/initiate', authMiddleware, PaymentController.initiate);
router.post('/webhook/internal', internalFinanceSecret, PaymentController.internalWebhook);
router.post('/callback/:gateway', PaymentController.callback);
router.get('/status/:reference', authMiddleware, PaymentController.status);
router.post('/:id/retry', authMiddleware, PaymentController.retry);
router.get('/:id', authMiddleware, PaymentController.getById);

module.exports = router;


