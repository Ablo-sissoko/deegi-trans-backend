'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const companyFinanceScope = require('../middleware/companyFinanceScope');
const WalletController = require('../controllers/read/WalletController');

const router = express.Router();

router.use(authMiddleware, companyFinanceScope);

router.get('/wallets', WalletController.balance);
router.get('/ledger', WalletController.ledger);
router.get('/wallet-transactions', WalletController.transactions);
router.get('/wallet-stats', WalletController.stats);
router.get('/wallet-summary', WalletController.summary);

module.exports = router;
