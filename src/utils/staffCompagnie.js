'use strict';

const { User } = require('../models');

async function assertStaffForCompagnie(req, compagnieId) {
  const user = await User.findByPk(req.user.id);
  if (!user) {
    return { ok: false, status: 401, message: 'Utilisateur introuvable' };
  }
  const role = String(user.role).toUpperCase();
  if (role !== 'ADMIN' && role !== 'AGENT') {
    return {
      ok: false,
      status: 403,
      message: 'Seuls les administrateurs et agents peuvent effectuer cette action',
    };
  }
  if (user.compagnie_id == null || Number(user.compagnie_id) !== Number(compagnieId)) {
    return {
      ok: false,
      status: 403,
      message: 'Action réservée à votre compagnie',
    };
  }
  return { ok: true, user };
}

module.exports = { assertStaffForCompagnie };
