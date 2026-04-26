'use strict';

const refundPolicyAdminService = require('../../services/finance/refundPolicyAdminService');

async function create(req, res) {
  try {
    const row = await refundPolicyAdminService.createPolicy(req.body);
    return res.status(201).json({ policy: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function update(req, res) {
  try {
    const row = await refundPolicyAdminService.updatePolicy(Number(req.params.id), req.body);
    return res.json({ policy: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function toggle(req, res) {
  try {
    const row = await refundPolicyAdminService.togglePolicy(Number(req.params.id));
    return res.json({ policy: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function list(req, res) {
  try {
    const rows = await refundPolicyAdminService.listPolicies(req.query);
    return res.json({ policies: rows });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function getById(req, res) {
  try {
    const row = await refundPolicyAdminService.getPolicy(Number(req.params.id));
    if (!row) return res.status(404).json({ message: 'Introuvable' });
    return res.json({ policy: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function addRules(req, res) {
  try {
    const rules = req.body?.rules;
    if (!Array.isArray(rules)) return res.status(400).json({ message: 'rules[] requis' });
    const rows = await refundPolicyAdminService.addRules(Number(req.params.id), rules);
    return res.status(201).json({ rules: rows });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function simulate(req, res) {
  try {
    const out = await refundPolicyAdminService.simulate(req.body || {});
    return res.json(out);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function duplicate(req, res) {
  try {
    const row = await refundPolicyAdminService.duplicatePolicy(Number(req.params.id));
    return res.status(201).json({ policy: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function history(req, res) {
  try {
    const out = await refundPolicyAdminService.policyHistory(Number(req.params.id));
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
  addRules,
  simulate,
  duplicate,
  history,
};
