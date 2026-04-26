'use strict';

/**
 * Restreint les endpoints wallet au compte **compagnie** du JWT (`compagnie_id`).
 */
function companyFinanceScope(req, res, next) {
  const cid = req.user?.compagnie_id != null ? Number(req.user.compagnie_id) : NaN;
  if (!Number.isFinite(cid) || cid <= 0) {
    return res.status(403).json({
      message: 'Accès réservé aux utilisateurs rattachés à une compagnie',
    });
  }
  req.companyFinanceId = cid;
  next();
}

module.exports = companyFinanceScope;
