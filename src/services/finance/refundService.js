'use strict';

const db = require('../../models');
const { sequelize, FinancialTransaction, RefundRequest, Billet, Trajet, TrajetModele } = db;
const { TX, REFUND } = require('../../constants/financialStatuses');
const { financeLog } = require('../../utils/financeLog');
const { getRefundPolicyForBillet } = require('./refundPolicyResolver');
const { findProgressiveRefundRule } = require('../commissionResolver');
const { getPlatformWallet, getUserWallet, getCompagnieWallet } = require('./walletEnsure');
const { applyWalletCredit, applyWalletDebit } = require('../walletLedger');

function minutesUntilDeparture(trajet) {
  if (!trajet?.date_depart) return null;
  const t = `${trajet.date_depart}T${trajet.heure_depart || '00:00'}:00`;
  const depart = new Date(t);
  const diffMs = depart.getTime() - Date.now();
  return Math.floor(diffMs / 60000);
}

async function loadPolicyContextForBillet(billet) {
  if (billet.refund_policy_snapshot?.policy) {
    return { policy: billet.refund_policy_snapshot.policy, rules: billet.refund_policy_snapshot.rules || [] };
  }
  const trajet = await Trajet.findByPk(billet.trajet_id, {
    include: [{ model: TrajetModele, as: 'trajetModele', attributes: ['compagnie_id'] }],
  });
  const compagnieId = trajet?.trajetModele?.compagnie_id;
  const policy = await getRefundPolicyForBillet(db, {
    compagnieId,
    trajetId: billet.trajet_id,
  });
  if (!policy) return { policy: null, rules: [] };
  const full = await db.RefundPolicy.findByPk(policy.id, {
    include: [{ model: db.RefundRule, as: 'rules' }],
  });
  return { policy: full, rules: full?.rules || [] };
}

async function computeRefundEstimate(billet, policy, rules, minutesAvant) {
  const prix = Number(billet.prix_total);
  const frais = Number(policy?.frais_annulation || 0);
  if (!policy) {
    return { eligible: false, montant: 0, frais: 0, net: 0, reason: 'Aucune politique' };
  }

  let pct = 100;
  if (policy.type_remboursement === 'partial') {
    pct = Number(policy.pourcentage_remboursement || 0);
  } else if (policy.type_remboursement === 'progressive') {
    const rule = await findProgressiveRefundRule(db, policy.id, minutesAvant);
    if (!rule) {
      return {
        eligible: false,
        montant: 0,
        frais,
        net: 0,
        reason: 'Aucune règle progressive pour ce délai',
      };
    }
    pct = Number(rule.pourcentage_remboursement);
  }

  let brut = (prix * pct) / 100;
  if (policy.remboursement_commission && billet.commission_appliquee != null) {
    brut = Math.min(prix, brut + Number(billet.commission_appliquee));
  }
  const net = Math.max(0, Number((brut - frais).toFixed(2)));
  return {
    eligible: net > 0,
    montant: Number(brut.toFixed(2)),
    frais,
    net,
    policy_id: policy.id,
    type_remboursement: policy.type_remboursement,
  };
}

async function previewByTransactionId(transactionId, viewerUserId = null) {
  const payTx = await FinancialTransaction.findByPk(transactionId);
  if (!payTx || payTx.type !== 'paiement') throw new Error('Transaction de paiement introuvable');
  if (
    viewerUserId != null &&
    payTx.user_id != null &&
    Number(payTx.user_id) !== Number(viewerUserId)
  ) {
    throw new Error('Accès refusé');
  }
  const billet = await Billet.findByPk(payTx.billet_id);
  if (!billet) throw new Error('Billet introuvable');

  const trajet = await Trajet.findByPk(billet.trajet_id);
  const minutesAvant = minutesUntilDeparture(trajet);
  const { policy, rules } = await loadPolicyContextForBillet(billet);
  const est = await computeRefundEstimate(billet, policy, rules, minutesAvant ?? 0);

  return {
    transaction_id: payTx.id,
    billet_id: billet.id,
    minutes_avant_depart: minutesAvant,
    ...est,
  };
}

async function createRefundRequest({ userId, billetId, raison }) {
  const billet = await Billet.findByPk(billetId, {
    include: [{ model: db.Reservation, as: 'reservation' }],
  });
  if (!billet) throw new Error('Billet introuvable');
  if (Number(billet.reservation.user_id) !== Number(userId)) throw new Error('Accès refusé');

  const payTx = await FinancialTransaction.findOne({
    where: { billet_id: billet.id, type: 'paiement', statut: TX.SUCCEEDED },
    order: [['createdAt', 'DESC']],
  });
  if (!payTx) throw new Error('Aucun paiement réussi pour ce billet');

  const preview = await previewByTransactionId(payTx.id, userId);
  const row = await RefundRequest.create({
    billet_id: billet.id,
    user_id: userId,
    statut: REFUND.REQUESTED,
    montant_estime: preview.net,
    raison: raison || null,
  });
  financeLog('refund.request', { id: row.id, billet_id: billet.id });
  return { request: row, preview };
}

async function approveRefundRequest(requestId, adminUserId) {
  const row = await RefundRequest.findByPk(requestId);
  if (!row) throw new Error('Demande introuvable');
  if (row.statut !== REFUND.REQUESTED) throw new Error('Demande non modifiable');
  await row.update({
    statut: REFUND.APPROVED,
    traite_par: adminUserId,
  });
  financeLog('refund.approve', { id: row.id });
  return row;
}

async function rejectRefundRequest(requestId, adminUserId) {
  const row = await RefundRequest.findByPk(requestId);
  if (!row) throw new Error('Demande introuvable');
  if (row.statut !== REFUND.REQUESTED) throw new Error('Demande non modifiable');
  await row.update({
    statut: REFUND.REJECTED,
    traite_par: adminUserId,
    processed_at: new Date(),
  });
  financeLog('refund.reject', { id: row.id });
  return row;
}

async function cancelRefundRequest(requestId, userId) {
  const row = await RefundRequest.findByPk(requestId);
  if (!row) throw new Error('Demande introuvable');
  if (Number(row.user_id) !== Number(userId)) throw new Error('Accès refusé');
  if (![REFUND.REQUESTED, REFUND.APPROVED].includes(row.statut)) {
    throw new Error('Annulation impossible');
  }
  await row.update({ statut: REFUND.CANCELLED, cancelled_at: new Date() });
  return row;
}

async function executeRefundRequest(requestId, { idempotencyKey, adminBypassAuto = false }) {
  if (idempotencyKey) {
    const existing = await RefundRequest.findOne({ where: { idempotency_key: idempotencyKey } });
    if (existing && existing.statut === REFUND.COMPLETED) {
      return { request: existing, reused: true };
    }
  }

  const row = await RefundRequest.findByPk(requestId, {
    include: [{ model: Billet, as: 'billet' }],
  });
  if (!row) throw new Error('Demande introuvable');
  if (row.statut === REFUND.COMPLETED) return { request: row, reused: true };

  const billet = row.billet || (await Billet.findByPk(row.billet_id));
  const { policy } = await loadPolicyContextForBillet(billet);
  const auto = policy?.mode_traitement === 'auto';

  if (!auto && !adminBypassAuto) {
    if (row.statut !== REFUND.APPROVED) {
      throw new Error('Remboursement manuel : approbation admin requise');
    }
  } else if (row.statut === REFUND.REQUESTED && auto) {
    await row.update({ statut: REFUND.APPROVED });
  }

  if (row.statut === REFUND.REJECTED || row.statut === REFUND.CANCELLED) {
    throw new Error('Demande non exécutable');
  }

  const payTx = await FinancialTransaction.findOne({
    where: { billet_id: billet.id, type: 'paiement', statut: TX.SUCCEEDED },
    order: [['createdAt', 'DESC']],
  });
  if (!payTx) throw new Error('Paiement d’origine introuvable');

  const preview = await previewByTransactionId(
    payTx.id,
    adminBypassAuto ? null : row.user_id,
  );
  if (!preview.eligible) throw new Error('Remboursement non éligible');

  const montantFinal = preview.net;
  if (idempotencyKey) await row.update({ idempotency_key: idempotencyKey });

  await sequelize.transaction(async (t) => {
    const locked = await RefundRequest.findByPk(row.id, { transaction: t, lock: t.LOCK.UPDATE });
    if (locked.statut === REFUND.COMPLETED) return;

    await locked.update({ statut: REFUND.PROCESSING }, { transaction: t });

    const remboursementTx = await FinancialTransaction.create(
      {
        type: 'remboursement',
        sens: 'out',
        montant: montantFinal,
        statut: TX.PROCESSING,
        billet_id: billet.id,
        user_id: locked.user_id,
        metadata: { refund_request_id: locked.id, payment_transaction_id: payTx.id },
      },
      { transaction: t },
    );

    const trajet = await Trajet.findByPk(billet.trajet_id, {
      transaction: t,
      include: [{ model: TrajetModele, as: 'trajetModele', attributes: ['compagnie_id'] }],
    });
    const compagnieId = trajet?.trajetModele?.compagnie_id;
    const platformWallet = await getPlatformWallet(t);
    const userWallet = await getUserWallet(locked.user_id, t);
    const compagnieWallet = compagnieId ? await getCompagnieWallet(compagnieId, t) : null;

    const netCompagnie = Number(billet.montant_compagnie || 0);
    const shareCompagnie = Math.min(netCompagnie, montantFinal);
    const sharePlatform = Math.max(0, montantFinal - shareCompagnie);

    if (shareCompagnie > 0 && compagnieWallet) {
      await applyWalletDebit(
        {
          sequelize,
          walletId: compagnieWallet.id,
          montant: shareCompagnie,
          transactionId: remboursementTx.id,
          description: 'Remboursement — part compagnie',
          metadata: { refund_request_id: locked.id },
        },
        t,
      );
    }
    if (sharePlatform > 0) {
      await applyWalletDebit(
        {
          sequelize,
          walletId: platformWallet.id,
          montant: sharePlatform,
          transactionId: remboursementTx.id,
          description: 'Remboursement — part plateforme',
          metadata: { refund_request_id: locked.id },
        },
        t,
      );
    }

    await applyWalletCredit(
      {
        sequelize,
        walletId: userWallet.id,
        montant: montantFinal,
        transactionId: remboursementTx.id,
        description: 'Remboursement client',
        metadata: { refund_request_id: locked.id },
      },
      t,
    );

    await remboursementTx.update({ statut: TX.SUCCEEDED }, { transaction: t });
    await locked.update(
      {
        statut: REFUND.COMPLETED,
        montant_final: montantFinal,
        processed_at: new Date(),
      },
      { transaction: t },
    );
  });

  financeLog('refund.executed', { request_id: requestId, montant: montantFinal });
  return { request: await RefundRequest.findByPk(requestId), reused: false };
}

async function getRefundRequest(id) {
  return RefundRequest.findByPk(id, {
    include: [
      { model: Billet, as: 'billet' },
      { model: db.User, as: 'user', attributes: ['id', 'nom', 'prenom', 'numero_telephone'] },
    ],
  });
}

async function listByTransactionId(transactionId) {
  const payTx = await FinancialTransaction.findByPk(transactionId);
  if (!payTx?.billet_id) return [];
  return RefundRequest.findAll({
    where: { billet_id: payTx.billet_id },
    order: [['createdAt', 'DESC']],
  });
}

async function simulatePolicy({ policyId, billetId, delayHours = 0 }) {
  const policy = await db.RefundPolicy.findByPk(policyId, {
    include: [{ model: db.RefundRule, as: 'rules' }],
  });
  if (!policy) throw new Error('Politique introuvable');
  const billet = await Billet.findByPk(billetId);
  if (!billet) throw new Error('Billet introuvable');
  const minutesAvant = (delayHours != null ? Number(delayHours) : 0) * 60;
  return computeRefundEstimate(billet, policy, policy.rules || [], minutesAvant);
}

module.exports = {
  previewByTransactionId,
  createRefundRequest,
  approveRefundRequest,
  rejectRefundRequest,
  cancelRefundRequest,
  executeRefundRequest,
  getRefundRequest,
  listByTransactionId,
  simulatePolicy,
  minutesUntilDeparture,
};
