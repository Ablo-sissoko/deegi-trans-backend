'use strict';

const accountService = require('../../services/accountService');

const ADMIN = ['admin', 'superadmin'];

function isAdminRole(role) {
  return ADMIN.includes(String(role || '').toLowerCase());
}

/**
 * Vérifie que l'utilisateur connecté peut consulter ce compte.
 */
function canViewAccount(req, account) {
  if (isAdminRole(req.user.role)) return true;
  const uid = Number(req.user.id);
  const compagnieId =
    req.user.compagnie_id != null ? Number(req.user.compagnie_id) : null;

  if (account.type === 'user' && Number(account.owner_id) === uid) return true;
  if (
    account.type === 'compagnie' &&
    compagnieId != null &&
    Number(account.owner_id) === compagnieId
  ) {
    return true;
  }
  return false;
}

async function create(req, res) {
  try {
    const { type, owner_id, devise } = req.body || {};
    const account = await accountService.ensureAccount({
      type,
      owner_id,
      devise: devise || 'XOF',
    });
    return res.status(201).json({ account });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function list(req, res) {
  try {
    const { type, owner_id, limit, offset } = req.query || {};
    const out = await accountService.listAccounts({
      type,
      owner_id,
      limit,
      offset,
    });
    return res.json(out);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function mine(req, res) {
  try {
    const account = await accountService.ensureAccount({
      type: 'user',
      owner_id: req.user.id,
      devise: 'XOF',
    });
    return res.json({ account });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function getOne(req, res) {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ message: 'id invalide' });

    const account = await accountService.findById(id);
    if (!account) return res.status(404).json({ message: 'Compte introuvable' });

    if (!canViewAccount(req, account)) {
      return res.status(403).json({ message: 'Accès refusé' });
    }

    return res.json({ account });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function update(req, res) {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ message: 'id invalide' });

    const account = await accountService.findById(id);
    if (!account) return res.status(404).json({ message: 'Compte introuvable' });

    const { wallet_statut } = req.body || {};

    if (wallet_statut != null) {
      if (!isAdminRole(req.user.role) && !canViewAccount(req, account)) {
        return res.status(403).json({ message: 'Accès refusé' });
      }
      if (!isAdminRole(req.user.role)) {
        return res.status(403).json({
          message: 'Seuls les administrateurs peuvent modifier le statut du wallet',
        });
      }
      const updated = await accountService.updateWalletStatut(id, wallet_statut);
      return res.json({ account: updated });
    }

    return res.status(400).json({
      message: 'Aucune modification fournie (ex. wallet_statut)',
    });
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

module.exports = {
  create,
  list,
  mine,
  getOne,
  update,
};
