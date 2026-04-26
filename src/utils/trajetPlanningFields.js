'use strict';

/** Jours : 1 = lundi … 7 = dimanche (ISO weekday style). */
const HH_MM = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** MySQL/MariaDB JSON renvoie parfois une chaîne JSON au lieu d’un tableau. */
function coerceJsonArray(raw) {
  if (raw == null) return [];
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    const t = raw.trim();
    if (!t) return [];
    try {
      const p = JSON.parse(t);
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  }
  if (Buffer.isBuffer(raw)) {
    try {
      const p = JSON.parse(raw.toString('utf8'));
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  }
  return [];
}

function normalizeJoursFromDb(raw) {
  const arr = coerceJsonArray(raw);
  return [
    ...new Set(
      arr
        .map((d) => Number(d))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 7),
    ),
  ].sort((a, b) => a - b);
}

function normalizeHeuresFromDb(raw) {
  const arr = coerceJsonArray(raw);
  return [
    ...new Set(
      arr
        .map((h) => (h == null ? '' : String(h).trim()))
        .filter((h) => HH_MM.test(h)),
    ),
  ].sort();
}

function planningKey(joursCanon, heuresCanon) {
  return JSON.stringify({ j: joursCanon, h: heuresCanon });
}

/**
 * Valide et normalise jours_semaine (entiers 1–7, uniques, triés).
 */
function normalizeJoursSemaine(arr) {
  if (!Array.isArray(arr) || arr.length === 0) {
    return { error: 'jours_semaine invalide ou vide' };
  }
  const nums = arr.map((d) => Number(d));
  if (!nums.every((n) => Number.isInteger(n) && n >= 1 && n <= 7)) {
    return {
      error:
        'jours_semaine invalide (attendu 1–7 : 1=lundi … 7=dimanche)',
    };
  }
  const unique = [...new Set(nums)].sort((a, b) => a - b);
  return { value: unique };
}

/**
 * Valide et normalise heures (HH:mm, uniques, triées).
 */
function normalizeHeures(arr) {
  if (!Array.isArray(arr) || arr.length === 0) {
    return { error: 'heures invalide ou vide' };
  }
  const strs = arr.map((h) => (h == null ? '' : String(h).trim()));
  if (!strs.every((h) => HH_MM.test(h))) {
    return { error: 'Format heures invalide (HH:mm)' };
  }
  const unique = [...new Set(strs)].sort();
  return { value: unique };
}

module.exports = {
  HH_MM,
  coerceJsonArray,
  normalizeJoursFromDb,
  normalizeHeuresFromDb,
  planningKey,
  normalizeJoursSemaine,
  normalizeHeures,
};
