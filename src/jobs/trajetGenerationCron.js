'use strict';

const cron = require('node-cron');
const { runGenerateTrajetsFromPlanning } = require('./generateTrajetsFromPlanning');
const { CRON_TRAJETS_SCHEDULE } = require('../config/businessRules');

function startTrajetsGenerationCron() {
  if (String(process.env.DISABLE_TRAJET_CRON).toLowerCase() === 'true') {
    console.log('[cron] Génération trajets désactivée (DISABLE_TRAJET_CRON)');
    return null;
  }

  const cronOpts = {};
  if (process.env.CRON_TZ) cronOpts.timezone = process.env.CRON_TZ;

  const task = cron.schedule(
    CRON_TRAJETS_SCHEDULE,
    async () => {
      try {
        console.log('[cron] Génération des trajets à partir des plannings…');
        const { created, skipped } = await runGenerateTrajetsFromPlanning();
        console.log(`[cron] Trajets: ${created} créé(s), ${skipped} déjà présent(s).`);
      } catch (e) {
        console.error('[cron] Erreur génération trajets:', e.message);
      }
    },
    cronOpts,
  );

  console.log(`[cron] Planification trajets: ${CRON_TRAJETS_SCHEDULE}`);
  return task;
}

module.exports = { startTrajetsGenerationCron };
