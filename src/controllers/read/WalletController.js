'use strict';

const walletReadService = require('../../services/finance/walletReadService');

async function balance(req, res) {
  try {
    const data = await walletReadService.getBalance(req);
    return res.json({ wallets: data });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function ledger(req, res) {
  try {
    const data = await walletReadService.getLedger(req);
    return res.json(data);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function transactions(req, res) {
  try {
    const data = await walletReadService.getTransactionsLinked(req);
    return res.json({ transactions: data });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function stats(req, res) {
  try {
    const data = await walletReadService.getStats(req);
    return res.json(data);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function summary(req, res) {
  try {
    const data = await walletReadService.getSummary(req);
    return res.json(data);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

module.exports = {
  balance,
  ledger,
  transactions,
  stats,
  summary,
};
