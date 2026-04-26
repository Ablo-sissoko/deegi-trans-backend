'use strict';

const paymentService = require('../../services/finance/paymentService');
const { financeLog } = require('../../utils/financeLog');
const { deegipayPayloadIndicatesSuccess } = require('../../utils/deegipayResponse');

function deegipayBaseUrl() {
  return (process.env.DEEGIPAY_API_BASE || 'https://deegipay.com/payment/api/v1').replace(/\/+$/, '');
}

/**
 * Étape 1 (sandbox / doc DeegiPay) — enregistre la commande côté passerelle avant `/marchands/pay/option`.
 * Activé uniquement si DEEGIPAY_CLIENT_ID et DEEGIPAY_CLIENT_SECRET sont définis.
 */
async function deegipayStep1RegisterOrder({ reference_interne, montant }) {
  const skip =
    process.env.DEEGIPAY_SKIP_STEP1 === '1' || process.env.DEEGIPAY_SKIP_STEP1 === 'true';
  if (skip) return { skipped: true };

  const clientId = process.env.DEEGIPAY_CLIENT_ID;
  const clientSecret = process.env.DEEGIPAY_CLIENT_SECRET;
  if (!clientId || !clientSecret) return { skipped: true };

  const base = deegipayBaseUrl();
  const step1Path =
    process.env.DEEGIPAY_STEP1_PATH || '/marchands/test/pay/all';
  const url = `${base}${step1Path.startsWith('/') ? '' : '/'}${step1Path}`;

  const callbackDefault = `${base}/marchands/test/callback`;
  const successUrl = process.env.DEEGIPAY_SUCCESS_URL || callbackDefault;
  const failedUrl = process.env.DEEGIPAY_FAILED_URL || callbackDefault;
  const urlCalback = process.env.DEEGIPAY_URL_CALLBACK || process.env.DEEGIPAY_URL_CALBACK || callbackDefault;

  
  const body = {
    client_id: clientId,
    client_secret: clientSecret,
    reference_produit: reference_interne,
    montant: Number(montant),
    successUrl,
    failedUrl,
    urlCalback,
  };

  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const msg = data?.message || data?.error || `Étape 1 DeegiPay HTTP ${resp.status}`;
    throw new Error(msg);
  }
  financeLog('http.payment.deegipay.step1', { reference_interne, ok: true });
  return { skipped: false, data };
}

/** Paiement puis réservation : montant calculé serveur, aucun billet avant encaissement. */
async function initiateBooking(req, res) {
  try {
    const idempotencyKey = req.get('idempotency-key') || req.get('Idempotency-Key') || null;
    const { trajet_id, passagers, nombre_places, type } = req.body || {};
    const out = await paymentService.initiateBookingCheckout({
      userId: req.user.id,
      trajet_id,
      passagers,
      nombre_places,
      type,
      gateway: req.body.gateway || 'orangemoney',
      fundingSource: req.body.fundingSource || 'external',
      idempotencyKey,
    });
    financeLog('http.payment.booking.initiate', { user_id: req.user.id, tx: out.transaction.id });
    return res.status(201).json({
      reused: out.reused,
      transaction: out.transaction,
      montant: Number(out.transaction.montant),
      reference_interne: out.transaction.reference_interne,
    });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

/** Après encaissement (ex. DeegiPay) — réservation + billet créés uniquement si success. */
async function finalizeBooking(req, res) {
  try {
    const { reference_interne, success, payload } = req.body || {};
    if (!reference_interne) return res.status(400).json({ message: 'reference_interne requis' });
    const existing = await paymentService.getStatusByReference(reference_interne);
    if (!existing) return res.status(404).json({ message: 'Transaction introuvable' });
    if (Number(existing.user_id) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Accès refusé' });
    }
    const out = await paymentService.applyGatewayDecision(reference_interne, {
      success: Boolean(success),
      gatewayPayload: payload && typeof payload === 'object' ? payload : {},
    });
    return res.json({ ok: true, transaction: out.transaction, alreadyFinal: out.alreadyFinal });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

/** Proxifie l’init DeegiPay avec secrets marchands (ne jamais exposer ces clés dans l’app). */
async function deegipayOption(req, res) {
  try {
    const reference_interne = req.body?.reference_interne || req.body?.order;
    if (!reference_interne) return res.status(400).json({ message: 'reference_interne requis' });
    const txRow = await paymentService.getStatusByReference(reference_interne);
    if (!txRow) return res.status(404).json({ message: 'Transaction introuvable' });
    if (Number(txRow.user_id) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Accès refusé' });
    }

    const merchant_id = process.env.DEEGIPAY_MERCHANT_ID;
    const user_id = process.env.DEEGIPAY_USER_ID;
    const codeMarchand = process.env.DEEGIPAY_CODE_MARCHAND;

    if (!merchant_id || !user_id || !codeMarchand) {
      return res.status(503).json({ message: 'Passerelle DeegiPay non configurée (variables serveur)' });
    }

    await deegipayStep1RegisterOrder({
      reference_interne,
      montant: txRow.montant,
    });

    const montantStr = String(Number(txRow.montant).toFixed(0));
    const optionPath = process.env.DEEGIPAY_OPTION_PATH || '/marchands/pay/option';
    const url = `${deegipayBaseUrl()}${optionPath.startsWith('/') ? '' : '/'}${optionPath}`;
    const body = {
      option: req.body.option || 'orangemoney',
      user_id,
      merchant_id,
      montant: montantStr,
      lang: req.body.lang || 'fr',
      choix: process.env.DEEGIPAY_CHOIX || 'Sandbox',
      codeMarchand,
      order: reference_interne,
    };

    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await resp.json().catch(() => ({}));
    const gateway_success = deegipayPayloadIndicatesSuccess(data);
    return res.status(resp.ok ? 200 : 502).json({
      ...data,
      gateway_success,
    });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

/**
 * Finalise Orange Money côté DeegiPay.
 * Doc récente : JSON { order, phone, otp } → POST .../marchands/pay/option/finaliser
 * Ancienne forme supportée : { pay_token, numero, otp } (finaliser/prod selon env).
 */
async function deegipayFinalize(req, res) {
  try {
    const b = req.body || {};
    const order = b.order || b.reference_interne;
    const phone = b.phone || b.numero;
    const otp = b.otp;
    const pay_token = b.pay_token;

    if (!phone || !otp) {
      return res.status(400).json({ message: 'phone (ou numero) et otp requis' });
    }

    if (order && req.user) {
      const owned = await paymentService.getStatusByReference(order);
      if (!owned || Number(owned.user_id) !== Number(req.user.id)) {
        return res.status(403).json({ message: 'Accès refusé' });
      }
    }

    const base = deegipayBaseUrl();

    let url;
    let upstreamBody;

    if (order) {
      const finalPath =
        process.env.DEEGIPAY_FINALIZE_PATH || '/marchands/pay/option/finaliser';
      url = `${base}${finalPath.startsWith('/') ? '' : '/'}${finalPath}`;
      upstreamBody = { order, phone, otp };
    } else if (pay_token) {
      const finalPath =
        process.env.DEEGIPAY_FINALIZE_PATH_LEGACY ||
        '/marchands/pay/option/finaliser/prod';
      url = `${base}${finalPath.startsWith('/') ? '' : '/'}${finalPath}`;
      upstreamBody = { pay_token, numero: phone, otp };
    } else {
      return res.status(400).json({
        message: 'order (ou reference_interne) requis, ou pay_token pour l’ancienne API',
      });
    }

    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(upstreamBody),
    });
    const data = await resp.json().catch(() => ({}));
    const gateway_success = deegipayPayloadIndicatesSuccess(data);
    return res.status(resp.ok ? 200 : 502).json({
      ...data,
      gateway_success,
    });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function initiate(req, res) {
  try {
    const idempotencyKey = req.get('idempotency-key') || req.get('Idempotency-Key') || null;
    const { billetId, montant, gateway, fundingSource } = req.body || {};
    if (!billetId) return res.status(400).json({ message: 'billetId requis' });
    const out = await paymentService.initiatePayment({
      userId: req.user.id,
      billetId: Number(billetId),
      montant,
      gateway: gateway || 'mock',
      idempotencyKey,
      fundingSource: fundingSource || 'external',
    });
    financeLog('http.payment.initiate', { user_id: req.user.id, tx: out.transaction.id });
    return res.status(201).json({
      reused: out.reused,
      transaction: out.transaction,
    });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function callback(req, res) {
  try {
    const gateway = req.params.gateway;
    const { reference_interne, success, payload } = req.body || {};
    if (!reference_interne) return res.status(400).json({ message: 'reference_interne requis' });
    const out = await paymentService.applyGatewayDecision(reference_interne, {
      success: Boolean(success),
      gatewayPayload: { gateway, ...payload },
    });
    return res.json({ ok: true, ...out });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function internalWebhook(req, res) {
  return callback(req, res);
}

async function status(req, res) {
  try {
    const row = await paymentService.getStatusByReference(req.params.reference);
    if (!row) return res.status(404).json({ message: 'Transaction introuvable' });
    if (req.user.role !== 'admin' && Number(row.user_id) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Accès refusé' });
    }
    return res.json({ transaction: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function getById(req, res) {
  try {
    const row = await paymentService.getById(Number(req.params.id));
    if (!row) return res.status(404).json({ message: 'Transaction introuvable' });
    if (req.user.role !== 'admin' && Number(row.user_id) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Accès refusé' });
    }
    return res.json({ transaction: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function retry(req, res) {
  try {
    const row = await paymentService.retryPayment(Number(req.params.id), req.user.id);
    return res.json({ transaction: row });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

module.exports = {
  initiateBooking,
  finalizeBooking,
  deegipayOption,
  deegipayFinalize,
  initiate,
  callback,
  internalWebhook,
  status,
  getById,
  retry,
};
