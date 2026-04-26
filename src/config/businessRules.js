'use strict';

/** Fenêtre calendaire commune : génération cron et réservation (jours à partir d’aujourd’hui, inclus). */
const MAX_TRAJET_HORIZON_DAYS = Math.max(
  1,
  Number.parseInt(process.env.MAX_TRAJET_HORIZON_DAYS, 10) || 30,
);

const DEFAULT_TRAJET_PLACES_TOTAL = Math.max(
  1,
  Number.parseInt(process.env.DEFAULT_TRAJET_PLACES_TOTAL, 10) || 50,
);

/** Défaut : chaque minute (test). En prod : `CRON_TRAJETS_SCHEDULE=0 2 * * *` dans `.env`. */
const CRON_TRAJETS_SCHEDULE = process.env.CRON_TRAJETS_SCHEDULE || '* * * * *';

/** date_depart au format YYYY-MM-DD ; même fenêtre que la génération cron ([today .. today+MAX-1]). */
function assertTrajetDateWithinHorizon(dateDepartStr) {
  const [y, m, d] = String(dateDepartStr || '').split('-').map(Number);
  if (!y || !m || !d) {
    return { ok: false, message: 'date_depart invalide' };
  }
  
  const depart = new Date(y, m - 1, d);
  if (Number.isNaN(depart.getTime())) {
    return { ok: false, message: 'date_depart invalide' };
  }
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const maxD = new Date(today);
  maxD.setDate(maxD.getDate() + MAX_TRAJET_HORIZON_DAYS - 1);
  if (depart < today) {
    return { ok: false, message: 'Ce trajet est déjà passé' };
  }
  if (depart > maxD) {
    return { ok: false, message: 'Réservation trop loin dans le futur' };
  }
  return { ok: true };
}


module.exports = {
  MAX_TRAJET_HORIZON_DAYS,
  DEFAULT_TRAJET_PLACES_TOTAL,
  CRON_TRAJETS_SCHEDULE,
  assertTrajetDateWithinHorizon,
};
