'use strict';

const path = require('path');

function normalizeSecret(value) {
  if (value == null) return '';
  let s = String(value).trim().replace(/\r/g, '').replace(/\n/g, '');
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'"))
  ) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

/**
 * Création de comptes superadmin : header X-Superadmin-Register-Secret
 * = SUPERADMIN_REGISTER_SECRET (.env à la racine du projet).
 */
function superAdminRegisterSecret(req, res, next) {
  require('dotenv').config({ path: path.join(__dirname, '../../.env') });

  const expected = normalizeSecret(process.env.SUPERADMIN_REGISTER_SECRET);
  if (!expected) {
    return res.status(503).json({
      message:
        'SUPERADMIN_REGISTER_SECRET non configuré dans .env (endpoint désactivé)',
    });
  }

  const raw =
    req.get('x-superadmin-register-secret') ||
    req.get('X-Superadmin-Register-Secret') ||
    req.get('x-setup-secret') ||
    '';
  const got = normalizeSecret(raw);

  if (got.length === 0 || got !== expected) {
    return res.status(403).json({
      message: 'Secret d’enregistrement superadmin invalide',
      hint:
        'Envoyer le header X-Superadmin-Register-Secret avec exactement la valeur de SUPERADMIN_REGISTER_SECRET (sans guillemets ni espace). Redémarrer le serveur après modification du .env.',
    });
  }
  next();
}

module.exports = superAdminRegisterSecret;
