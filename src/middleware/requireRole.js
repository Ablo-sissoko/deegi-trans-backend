'use strict';

/**
 * @param {string[]|string} allowed — rôle(s) autorisé(s)
 */
function requireRole(allowed) {
  const allowedRoles = Array.isArray(allowed) ? allowed : [allowed];
  const allowedNorm = allowedRoles.map((r) => String(r || '').toLowerCase());
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentification requise' });
    }
    const roleNorm = String(req.user.role || '').toLowerCase();
    if (!allowedNorm.includes(roleNorm)) {
      return res.status(403).json({ message: 'Rôle non autorisé pour cette ressource' });
    }
    next();
  };
}

module.exports = requireRole;
