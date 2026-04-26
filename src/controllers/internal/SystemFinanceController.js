'use strict';

const systemFinanceService = require('../../services/finance/systemFinanceService');
const paymentService = require('../../services/finance/paymentService');

async function runPayouts(req, res) {
  try {
    const out = await systemFinanceService.runDuePayouts(req.body || {});
    return res.json(out);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function reconcile(req, res) {
  try {
    const out = await systemFinanceService.reconcile();
    return res.json(out);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function retryFailed(req, res) {
  try {
    const out = await systemFinanceService.retryFailedPayments();
    return res.json(out);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function paymentDecision(req, res) {
  try {
    const out = await paymentService.applyGatewayDecision(req.body.reference_interne, {
      success: Boolean(req.body.success),
      gatewayPayload: { internal: true, ...req.body.payload },
    });
    return res.json(out);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

module.exports = {
  runPayouts,
  reconcile,
  retryFailed,
  paymentDecision,
};
