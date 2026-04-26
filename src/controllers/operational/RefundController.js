'use strict';

const db = require('../../models');
const { FinancialTransaction } = db;
const refundService = require('../../services/finance/refundService');

async function request(req, res) {
  try {
    const { billetId, raison } = req.body || {};
    if (!billetId) return res.status(400).json({ message: 'billetId requis' });
    const out = await refundService.createRefundRequest({
      userId: req.user.id,
      billetId: Number(billetId),
      raison,
    });
    return res.status(201).json(out);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function preview(req, res) {
  try {
    const admin = req.user.role === 'admin' || req.user.role === 'superadmin';
    const data = await refundService.previewByTransactionId(
      Number(req.params.transactionId),
      admin ? null : req.user.id,
    );
    return res.json(data);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function execute(req, res) {
  try {
    const idempotencyKey = req.get('idempotency-key') || req.get('Idempotency-Key') || null;
    const out = await refundService.executeRefundRequest(Number(req.params.requestId), {
      idempotencyKey,
      adminBypassAuto: req.user.role === 'admin' || req.user.role === 'superadmin',
    });
    return res.json(out);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function getById(req, res) {
  try {
    const row = await refundService.getRefundRequest(Number(req.params.id));
    if (!row) return res.status(404).json({ message: 'Demande introuvable' });
    if (req.user.role !== 'admin' && Number(row.user_id) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Accès refusé' });
    }
    return res.json({ request: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function byTransaction(req, res) {
  try {
    const txId = Number(req.params.transactionId);
    const pay = await FinancialTransaction.findByPk(txId);
    if (!pay) return res.status(404).json({ message: 'Transaction introuvable' });
    const admin = req.user.role === 'admin' || req.user.role === 'superadmin';
    if (!admin && pay.user_id != null && Number(pay.user_id) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Accès refusé' });
    }
    const list = await refundService.listByTransactionId(txId);
    return res.json({ requests: list });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function approve(req, res) {
  try {
    const row = await refundService.approveRefundRequest(Number(req.params.id), req.user.id);
    return res.json({ request: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function reject(req, res) {
  try {
    const row = await refundService.rejectRefundRequest(Number(req.params.id), req.user.id);
    return res.json({ request: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function cancel(req, res) {
  try {
    const row = await refundService.cancelRefundRequest(Number(req.params.id), req.user.id);
    return res.json({ request: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

module.exports = {
  request,
  preview,
  execute,
  getById,
  byTransaction,
  approve,
  reject,
  cancel,
};
