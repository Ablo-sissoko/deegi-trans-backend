'use strict';

/**
 * Réponses DeegiPay très variables (Sandbox / prod). Détermine si le paiement est accepté.
 */
function deegipayPayloadIndicatesSuccess(data) {
  if (!data || typeof data !== 'object') return false;
  if (data.status === 1 || data.status === '1') return true;
  if (data.success === true || data.succes === true) return true;

  const code = data.code;
  if (code === 200 || code === '200' || code === 0 || code === '0') return true;

  const nested = data.resultat ?? data.data ?? data.result ?? data.details;
  if (nested && typeof nested === 'object') {
    if (nested.status === 1 || nested.status === '1') return true;
    if (nested.success === true || nested.succes === true) return true;
  }

  
  return false;
}

module.exports = { deegipayPayloadIndicatesSuccess };
