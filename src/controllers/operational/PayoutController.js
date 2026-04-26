'use strict';

const payoutService = require('../../services/finance/payoutService');

async function preview(req, res) {
  try {
    const data = await payoutService.previewCompagnie(Number(req.params.companyId));
    return res.json(data);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function execute(req, res) {
  try {
    const idempotencyKey = req.get('idempotency-key') || req.get('Idempotency-Key') || null;
    const { compagnieId, montant, methode, reference_paiement } = req.body || {};
    if (!compagnieId || !montant || !methode) {
      return res.status(400).json({ message: 'compagnieId, montant, methode requis' });
    }
    const out = await payoutService.executePayout({
      compagnieId: Number(compagnieId),
      montant: Number(montant),
      methode,
      idempotencyKey,
      reference_paiement,
    });
    return res.status(201).json(out);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function executeBatch(req, res) {
  try {
    const { items, idempotencyKey } = req.body || {};
    if (!Array.isArray(items)) return res.status(400).json({ message: 'items[] requis' });
    const out = await payoutService.executeBatch(items, idempotencyKey);
    return res.json({ results: out });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function due(req, res) {
  try {
    const min = req.query.minBalance != null ? Number(req.query.minBalance) : 1;
    const list = await payoutService.dueCompagnies(min);
    return res.json({ due: list });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function history(req, res) {
  try {
    const compagnieId = req.query.compagnie_id ? Number(req.query.compagnie_id) : undefined;
    const list = await payoutService.history({
      compagnieId,
      limit: Number(req.query.limit) || 50,
      offset: Number(req.query.offset) || 0,
    });
    return res.json({ payouts: list });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function balance(req, res) {
  try {
    const data = await payoutService.previewCompagnie(Number(req.params.companyId));
    return res.json(data);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function getById(req, res) {
  try {
    const row = await payoutService.getPayout(Number(req.params.id));
    if (!row) return res.status(404).json({ message: 'Payout introuvable' });
    return res.json({ payout: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function retry(req, res) {
  try {
    const out = await payoutService.retryPayout(Number(req.params.id));
    return res.json(out);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

module.exports = {
  preview,
  execute,
  executeBatch,
  due,
  history,
  balance,
  getById,
  retry,
};
