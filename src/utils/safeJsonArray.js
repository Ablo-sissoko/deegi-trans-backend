'use strict';

/**
 * Retourne un tableau JSON sûr pour colonnes MySQL/MariaDB JSON (pas de trous, objets sérialisés).
 */
function safeJsonArray(val) {
  let raw = [];
  if (val == null) raw = [];
  else if (Array.isArray(val)) raw = val;
  else if (typeof val === 'string') {
    const t = val.trim();
    if (t === '') raw = [];
    else {
      try {
        const p = JSON.parse(t);
        raw = Array.isArray(p) ? p : [p];
      } catch {
        raw = [val];
      }
    }
  } else {
    raw = [val];
  }

  const out = raw.map((item) => {
    if (item === null || item === undefined) return '';
    if (typeof item === 'object') return JSON.stringify(item);
    return String(item);
  });

  return JSON.parse(JSON.stringify(out));
}

module.exports = { safeJsonArray };
