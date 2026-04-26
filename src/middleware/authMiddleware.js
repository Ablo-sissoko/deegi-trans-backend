const jwt = require('jsonwebtoken');
const { secret } = require('../config/jwt');

function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  const token =
    header && header.startsWith('Bearer ') ? header.slice(7).trim() : null;

  if (!token) {
    return res.status(401).json({ message: 'Token requis (Authorization: Bearer …)' });
  }

  try {
    const payload = jwt.verify(token, secret);
    req.user = {
      ...payload,
      id: payload.sub,
    };

    console.log(req.user);
    next();
  } catch {
    return res.status(403).json({ message: 'Token invalide ou expiré' });
  }
}

module.exports = authMiddleware;
