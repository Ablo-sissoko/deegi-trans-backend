'use strict';

require('dotenv').config();

/**
 * Cron / jobs internes : header X-Internal-Secret doit matcher INTERNAL_FINANCE_SECRET.
 */
function internalFinanceSecret(req, res, next) {
  const expected = process.env.INTERNAL_FINANCE_SECRET;
  if (!expected) {
    return res.status(503).json({ message: 'INTERNAL_FINANCE_SECRET non configuré' });
  }
  const got = req.get('x-internal-secret') || req.get('X-Internal-Secret');
  if (got !== expected) {
    return res.status(403).json({ message: 'Secret interne invalide' });
  }
  next();
}

module.exports = internalFinanceSecret;
