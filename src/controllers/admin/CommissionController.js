'use strict';

const commissionAdminService = require('../../services/finance/commissionAdminService');

async function create(req, res) {
  try {
    const row = await commissionAdminService.createCommission(req.body);
    return res.status(201).json({ commission: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function update(req, res) {
  try {
    const row = await commissionAdminService.updateCommission(Number(req.params.id), req.body);
    return res.json({ commission: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function toggle(req, res) {
  try {
    const row = await commissionAdminService.toggleCommission(Number(req.params.id));
    return res.json({ commission: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function list(req, res) {
  try {
    const rows = await commissionAdminService.listCommissions(req.query);
    return res.json({ commissions: rows });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function getById(req, res) {
  try {
    const row = await commissionAdminService.getCommission(Number(req.params.id));
    if (!row) return res.status(404).json({ message: 'Introuvable' });
    return res.json({ commission: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function simulate(req, res) {
  try {
    const out = await commissionAdminService.simulate(req.body || {});
    return res.json(out);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function history(req, res) {
  try {
    const out = await commissionAdminService.history(Number(req.params.id));
    return res.json(out);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

module.exports = {
  create,
  update,
  toggle,
  list,
  getById,
  simulate,
  history,
};
