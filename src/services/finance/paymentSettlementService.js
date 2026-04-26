'use strict';

const { sequelize, Billet, Trajet, TrajetModele, FinancialTransaction } = require('../../models');
const { TX } = require('../../constants/financialStatuses');
const { financeLog } = require('../../utils/financeLog');
const { getCommissionForSale, computeCommissionAmount } = require('../commissionResolver');
const { getPlatformWallet, getUserWallet, getCompagnieWallet } = require('./walletEnsure');
const { applyWalletCredit, applyWalletDebit } = require('../walletLedger');

/**
 * Remplit commission / net compagnie une seule fois si absents (premier encaissement).
 */
async function ensureBilletFinancialSnapshot(billet, transaction) {
  const prixTotal = Number(billet.prix_total);
  if (!Number.isFinite(prixTotal) || prixTotal <= 0) {
    throw new Error('Billet sans prix_total valide');
  }
  if (billet.commission_appliquee != null && billet.montant_compagnie != null) {
    return billet;
  }
  const trajet = await Trajet.findByPk(billet.trajet_id, {
    transaction,
    include: [{ model: TrajetModele, as: 'trajetModele', attributes: ['id', 'compagnie_id'] }],
  });
  const compagnieId = trajet?.trajetModele?.compagnie_id;
  const commRow = await getCommissionForSale(db, {
    compagnieId,
    trajetId: billet.trajet_id,
    at: new Date(),
  });
  const commission = computeCommissionAmount(commRow, prixTotal);
  const net = Math.max(0, Number((prixTotal - commission).toFixed(2)));
  await billet.update(
    {
      commission_appliquee: Number(commission.toFixed(2)),
      montant_compagnie: net,
    },
    { transaction },
  );
  financeLog('billet.snapshot', { billet_id: billet.id, commission, net });
  return billet.reload({ transaction });
}

/**
 * Après paiement réussi : mouvements ledger (user → plateforme → compagnie + marge plateforme).
 */
async function settleTicketPayment(paymentTx, outerT) {
  const run = async (t) => {
    const txRow =
      typeof paymentTx.reload === 'function'
        ? await paymentTx.reload({ transaction: t, lock: t.LOCK.UPDATE })
        : await FinancialTransaction.findByPk(paymentTx.id, {
            transaction: t,
            lock: t.LOCK.UPDATE,
          });

    if (!txRow || txRow.type !== 'paiement') throw new Error('Transaction paiement invalide');
    if (txRow.statut === TX.SUCCEEDED) {
      financeLog('payment.settle.skip', { transaction_id: txRow.id, reason: 'already_succeeded' });
      return txRow;
    }
    if (txRow.statut !== TX.PROCESSING && txRow.statut !== TX.PENDING) {
      throw new Error(`Règlement impossible (statut ${txRow.statut})`);
    }

    const billet = await Billet.findByPk(txRow.billet_id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!billet) throw new Error('Billet introuvable');

    await ensureBilletFinancialSnapshot(billet, t);

    const total = Number(txRow.montant);
    const commission = Number(billet.commission_appliquee);
    const net = Number(billet.montant_compagnie);
    if (!Number.isFinite(total) || total <= 0) throw new Error('Montant transaction invalide');
    if (Math.abs(total - Number(billet.prix_total)) > 0.01) {
      throw new Error('Montant paiement incompatible avec prix_total du billet');
    }

    const trajet = await Trajet.findByPk(billet.trajet_id, {
      transaction: t,
      include: [{ model: TrajetModele, as: 'trajetModele', attributes: ['compagnie_id'] }],
    });
    const compagnieId = trajet?.trajetModele?.compagnie_id;
    if (!compagnieId) throw new Error('Compagnie introuvable pour le billet');

    const platformWallet = await getPlatformWallet(t);
    const compagnieWallet = await getCompagnieWallet(compagnieId, t);
    const funding = txRow.metadata?.funding_source || 'wallet';

    if (funding === 'external') {
      await applyWalletCredit(
        {
          sequelize,
          walletId: platformWallet.id,
          montant: total,
          transactionId: txRow.id,
          description: 'Encaissement gateway (externe)',
          metadata: { billet_id: billet.id, funding_source: 'external' },
        },
        t,
      );
    } else {
      const userWallet = await getUserWallet(txRow.user_id, t);
      await applyWalletDebit(
        {
          sequelize,
          walletId: userWallet.id,
          montant: total,
          transactionId: txRow.id,
          description: 'Paiement billet (débit utilisateur)',
          metadata: { billet_id: billet.id },
        },
        t,
      );

      await applyWalletCredit(
        {
          sequelize,
          walletId: platformWallet.id,
          montant: total,
          transactionId: txRow.id,
          description: 'Encaissement plateforme',
          metadata: { billet_id: billet.id },
        },
        t,
      );
    }

    await applyWalletDebit(
      {
        sequelize,
        walletId: platformWallet.id,
        montant: net,
        transactionId: txRow.id,
        description: 'Reversement net vers compagnie',
        metadata: { billet_id: billet.id, compagnie_id: compagnieId },
      },
      t,
    );

    await applyWalletCredit(
      {
        sequelize,
        walletId: compagnieWallet.id,
        montant: net,
        transactionId: txRow.id,
        description: 'Crédit compagnie (vente)',
        metadata: { billet_id: billet.id },
      },
      t,
    );

    financeLog('payment.settle.done', {
      transaction_id: txRow.id,
      billet_id: billet.id,
      total,
      commission,
      net,
    });

    return txRow;
  };

  if (outerT) return run(outerT);
  return sequelize.transaction(run);
}

module.exports = {
  ensureBilletFinancialSnapshot,
  settleTicketPayment,
};
