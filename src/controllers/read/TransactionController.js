'use strict';

const transactionReadService = require('../../services/finance/transactionReadService');

async function list(req, res) {
  try {
    const { count, rows } = await transactionReadService.listTransactions(req.query);
    return res.json({ total: count, transactions: rows });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function getById(req, res) {
  try {
    const row = await transactionReadService.getById(Number(req.params.id));
    if (!row) return res.status(404).json({ message: 'Transaction introuvable' });
    return res.json({ transaction: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function byReference(req, res) {
  try {
    const row = await transactionReadService.getByReference(req.params.ref);
    if (!row) return res.status(404).json({ message: 'Transaction introuvable' });
    return res.json({ transaction: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function exportCsv(req, res) {
  try {
    const csv = await transactionReadService.exportCsv(req.query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="transactions.csv"');
    return res.send(csv);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function timeline(req, res) {
  try {
    const data = await transactionReadService.getTimeline(Number(req.params.id));
    if (!data) return res.status(404).json({ message: 'Transaction introuvable' });
    return res.json(data);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

module.exports = {
  list,
  getById,
  byReference,
  exportCsv,
  timeline,
};
