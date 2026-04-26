'use strict';

function financeLog(scope, payload) {
  const line = {
    ts: new Date().toISOString(),
    scope,
    ...payload,
  };
  console.log('[FINANCE]', JSON.stringify(line));
}

module.exports = { financeLog };
