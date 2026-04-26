'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const WalletController = require('../controllers/read/WalletController');

const router = express.Router();

router.get('/wallets', authMiddleware, WalletController.balance);
router.get('/balance', authMiddleware, WalletController.balance);
router.get('/ledger', authMiddleware, WalletController.ledger);
router.get('/transactions', authMiddleware, WalletController.transactions);
router.get('/stats', authMiddleware, WalletController.stats);
router.get('/summary', authMiddleware, WalletController.summary);

module.exports = router;
