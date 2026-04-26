'use strict';

const { Op, fn, col } = require('sequelize');
const db = require('../../models');

const {
  User,
  Compagnie,
  TrajetModele,
  Trajet,
  Reservation,
  Billet,
  FinancialTransaction,
  RefundRequest,
  Payout,
  Colis,
  Avis,
  Ville,
} = db;

function toRole(role) {
  return String(role || '').toLowerCase();
}

function isAdminLike(role) {
  const r = toRole(role);
  return r === 'admin' || r === 'superadmin';
}

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDay(d) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

function parseDateOnly(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function resolvePeriod(query) {
  const now = new Date();
  const toInput = parseDateOnly(query?.to);
  const fromInput = parseDateOnly(query?.from);

  const to = toInput ? endOfDay(toInput) : endOfDay(now);

  if (fromInput) {
    return { from: startOfDay(fromInput), to };
  }

  const days = Number.parseInt(String(query?.days || '30'), 10);
  const span = Number.isFinite(days) && days > 0 ? Math.min(days, 365) : 30;
  const from = startOfDay(new Date(to.getTime() - (span - 1) * 24 * 60 * 60 * 1000));
  return { from, to };
}

function buildDaySeries(from, to) {
  const out = [];
  const cursor = startOfDay(from);
  const end = endOfDay(to);
  while (cursor <= end) {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, '0');
    const d = String(cursor.getDate()).padStart(2, '0');
    out.push(`${y}-${m}-${d}`);
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

async function resolveCompanyScope(req) {
  const actor = await User.findByPk(req.user.id);
  if (!actor) {
    return { ok: false, status: 401, message: 'Utilisateur introuvable' };
  }
  if (!isAdminLike(actor.role)) {
    return { ok: false, status: 403, message: 'Réservé aux administrateurs' };
  }

  const actorCompanyId =
    actor.compagnie_id != null ? Number(actor.compagnie_id) : null;

  const askedCompanyRaw = req.query?.company_id ?? req.query?.compagnie_id;
  const askedCompanyId =
    askedCompanyRaw != null && String(askedCompanyRaw).trim() !== ''
      ? Number(askedCompanyRaw)
      : null;

  if (askedCompanyId != null && !Number.isFinite(askedCompanyId)) {
    return { ok: false, status: 400, message: 'company_id invalide' };
  }

  const role = toRole(actor.role);
  if (role === 'superadmin') {
    if (askedCompanyId == null) {
      return {
        ok: false,
        status: 400,
        message: 'company_id requis pour un superadmin',
      };
    }
    return { ok: true, companyId: askedCompanyId, actor };
  }

  // admin "compagnie"
  if (actorCompanyId == null || !Number.isFinite(actorCompanyId)) {
    return {
      ok: false,
      status: 400,
      message: 'Aucune compagnie rattachée à cet administrateur',
    };
  }
  if (askedCompanyId != null && askedCompanyId !== actorCompanyId) {
    return { ok: false, status: 403, message: 'Accès refusé à cette compagnie' };
  }
  return { ok: true, companyId: actorCompanyId, actor };
}

async function companyDashboard(req, res) {
  try {
    const scope = await resolveCompanyScope(req);
    if (!scope.ok) return res.status(scope.status).json({ message: scope.message });

    const companyId = scope.companyId;
    const period = resolvePeriod(req.query);
    const today = startOfDay(new Date());

    const compagnie = await Compagnie.findByPk(companyId, {
      attributes: ['id', 'nom_compagnie', 'logo_compagnie', 'telephone_compagnie', 'email_compagnie'],
    });
    if (!compagnie) {
      return res.status(404).json({ message: 'Compagnie introuvable' });
    }

    const trajetModeleInclude = {
      model: TrajetModele,
      as: 'trajetModele',
      required: true,
      where: { compagnie_id: companyId },
      attributes: [],
    };

    const [reservationRows, billetRows, txRows, payoutRows, colisRows, refundRows, avisAgg, modeCount, busCount] =
      await Promise.all([
        Reservation.findAll({
          attributes: [
            [col('Reservation.statut'), 'statut'],
            [fn('COUNT', col('Reservation.id')), 'count'],
            [fn('COALESCE', fn('SUM', col('Reservation.nombre_places')), 0), 'places'],
          ],
          where: { createdAt: { [Op.between]: [period.from, period.to] } },
          include: [{ model: Trajet, as: 'trajet', required: true, attributes: [], include: [trajetModeleInclude] }],
          group: [col('Reservation.statut')],
          subQuery: false,
          raw: true,
        }),
        Billet.findAll({
          attributes: [
            [col('Billet.statut'), 'statut'],
            [fn('COUNT', col('Billet.id')), 'count'],
            [fn('COALESCE', fn('SUM', col('Billet.prix_total')), 0), 'gross'],
          ],
          where: { createdAt: { [Op.between]: [period.from, period.to] } },
          include: [{ model: Trajet, as: 'trajet', required: true, attributes: [], include: [trajetModeleInclude] }],
          group: [col('Billet.statut')],
          subQuery: false,
          raw: true,
        }),
        FinancialTransaction.findAll({
          attributes: [
            [col('FinancialTransaction.type'), 'type'],
            [col('FinancialTransaction.statut'), 'statut'],
            [fn('COUNT', col('FinancialTransaction.id')), 'count'],
            [fn('COALESCE', fn('SUM', col('FinancialTransaction.montant')), 0), 'total'],
          ],
          where: {
            compagnie_id: companyId,
            createdAt: { [Op.between]: [period.from, period.to] },
          },
          group: [col('FinancialTransaction.type'), col('FinancialTransaction.statut')],
          raw: true,
        }),
        Payout.findAll({
          attributes: [
            [col('Payout.statut'), 'statut'],
            [fn('COUNT', col('Payout.id')), 'count'],
            [fn('COALESCE', fn('SUM', col('Payout.montant')), 0), 'total'],
          ],
          where: {
            compagnie_id: companyId,
            createdAt: { [Op.between]: [period.from, period.to] },
          },
          group: [col('Payout.statut')],
          raw: true,
        }),
        Colis.findAll({
          attributes: [
            [col('Colis.statut_colis'), 'statut_colis'],
            [fn('COUNT', col('Colis.id')), 'count'],
          ],
          where: {
            compagnie_id: companyId,
            date_enregistrement_colis: { [Op.between]: [period.from, period.to] },
          },
          group: [col('Colis.statut_colis')],
          raw: true,
        }),
        RefundRequest.findAll({
          attributes: [
            [col('RefundRequest.statut'), 'statut'],
            [fn('COUNT', col('RefundRequest.id')), 'count'],
            [fn('COALESCE', fn('SUM', col('RefundRequest.montant_final')), 0), 'total'],
          ],
          where: {
            createdAt: { [Op.between]: [period.from, period.to] },
          },
          include: [
            {
              model: Billet,
              as: 'billet',
              required: true,
              attributes: [],
              include: [{ model: Trajet, as: 'trajet', required: true, attributes: [], include: [trajetModeleInclude] }],
            },
          ],
          group: [col('RefundRequest.statut')],
          subQuery: false,
          raw: true,
        }),
        Avis.findOne({
          attributes: [
            [fn('COUNT', col('Avis.id')), 'count'],
            [fn('COALESCE', fn('AVG', col('Avis.etoiles')), 0), 'rating'],
          ],
          where: { compagnie_id: companyId },
          raw: true,
        }),
        TrajetModele.count({ where: { compagnie_id: companyId } }),
        db.Bus.count({ where: { compagnie_id: companyId } }),
      ]);

    const reservationsByStatus = {};
    let reservationsTotal = 0;
    let reservedPlaces = 0;
    for (const row of reservationRows) {
      const c = Number(row.count || 0);
      const p = Number(row.places || 0);
      reservationsByStatus[row.statut || 'UNKNOWN'] = { count: c, places: p };
      reservationsTotal += c;
      reservedPlaces += p;
    }

    const billetsByStatus = {};
    let billetsTotal = 0;
    let grossBillet = 0;
    for (const row of billetRows) {
      const c = Number(row.count || 0);
      const g = Number(row.gross || 0);
      billetsByStatus[row.statut || 'UNKNOWN'] = { count: c, gross: g };
      billetsTotal += c;
      grossBillet += g;
    }

    const txByType = {};
    let paidRevenue = 0;
    let refundAmount = 0;
    let commissionAmount = 0;
    for (const row of txRows) {
      const type = row.type || 'unknown';
      const statut = row.statut || 'unknown';
      const count = Number(row.count || 0);
      const total = Number(row.total || 0);
      if (!txByType[type]) txByType[type] = {};
      txByType[type][statut] = { count, total };

      if (statut === 'succeeded' && type === 'paiement') paidRevenue += total;
      if (statut === 'succeeded' && type === 'remboursement') refundAmount += total;
      if (statut === 'succeeded' && type === 'commission') commissionAmount += total;
    }

    const payoutsByStatus = {};
    let payoutTotal = 0;
    for (const row of payoutRows) {
      const status = row.statut || 'unknown';
      const count = Number(row.count || 0);
      const total = Number(row.total || 0);
      payoutsByStatus[status] = { count, total };
      payoutTotal += total;
    }

    const colisByStatus = {};
    let colisTotal = 0;
    for (const row of colisRows) {
      const status = row.statut_colis || 'unknown';
      const count = Number(row.count || 0);
      colisByStatus[status] = count;
      colisTotal += count;
    }

    const refundsByStatus = {};
    let refundRequestsTotal = 0;
    for (const row of refundRows) {
      const status = row.statut || 'unknown';
      const count = Number(row.count || 0);
      const total = Number(row.total || 0);
      refundsByStatus[status] = { count, total };
      refundRequestsTotal += count;
    }

    const [upcomingTrajets, recentReservations, recentTransactions, recentRefunds, trendReservations, trendRevenue] =
      await Promise.all([
        Trajet.findAll({
          attributes: ['id', 'date_depart', 'heure_depart', 'places_total', 'places_disponibles', 'statut', 'prix', 'createdAt'],
          where: { date_depart: { [Op.gte]: today } },
          include: [
            {
              model: TrajetModele,
              as: 'trajetModele',
              required: true,
              where: { compagnie_id: companyId },
              attributes: ['id'],
              include: [
                { model: Ville, as: 'villeDepart', attributes: ['id', 'nom'] },
                { model: Ville, as: 'villeArrivee', attributes: ['id', 'nom'] },
              ],
            },
          ],
          order: [['date_depart', 'ASC'], ['heure_depart', 'ASC']],
          limit: 8,
        }),
        Reservation.findAll({
          attributes: ['id', 'user_id', 'trajet_id', 'nombre_places', 'statut', 'createdAt'],
          where: { createdAt: { [Op.between]: [period.from, period.to] } },
          include: [
            { model: Trajet, as: 'trajet', required: true, attributes: ['id', 'date_depart', 'heure_depart'], include: [trajetModeleInclude] },
          ],
          order: [['createdAt', 'DESC']],
          limit: 8,
        }),
        FinancialTransaction.findAll({
          attributes: ['id', 'type', 'statut', 'montant', 'devise', 'reference_interne', 'createdAt'],
          where: {
            compagnie_id: companyId,
            createdAt: { [Op.between]: [period.from, period.to] },
          },
          order: [['createdAt', 'DESC']],
          limit: 8,
        }),
        RefundRequest.findAll({
          attributes: ['id', 'statut', 'montant_estime', 'montant_final', 'createdAt'],
          where: { createdAt: { [Op.between]: [period.from, period.to] } },
          include: [
            {
              model: Billet,
              as: 'billet',
              required: true,
              attributes: ['id', 'numero_billet'],
              include: [{ model: Trajet, as: 'trajet', required: true, attributes: ['id'], include: [trajetModeleInclude] }],
            },
          ],
          order: [['createdAt', 'DESC']],
          limit: 8,
        }),
        Reservation.findAll({
          attributes: [
            [fn('DATE', col('Reservation.createdAt')), 'day'],
            [fn('COUNT', col('Reservation.id')), 'count'],
            [fn('COALESCE', fn('SUM', col('Reservation.nombre_places')), 0), 'places'],
          ],
          where: { createdAt: { [Op.between]: [period.from, period.to] } },
          include: [{ model: Trajet, as: 'trajet', required: true, attributes: [], include: [trajetModeleInclude] }],
          group: [fn('DATE', col('Reservation.createdAt'))],
          subQuery: false,
          raw: true,
        }),
        FinancialTransaction.findAll({
          attributes: [
            [fn('DATE', col('FinancialTransaction.createdAt')), 'day'],
            [fn('COUNT', col('FinancialTransaction.id')), 'count'],
            [fn('COALESCE', fn('SUM', col('FinancialTransaction.montant')), 0), 'total'],
          ],
          where: {
            compagnie_id: companyId,
            type: 'paiement',
            statut: 'succeeded',
            createdAt: { [Op.between]: [period.from, period.to] },
          },
          group: [fn('DATE', col('FinancialTransaction.createdAt'))],
          raw: true,
        }),
      ]);

    const occ = upcomingTrajets.map((t) => {
      const total = Number(t.places_total || 0);
      const dispo = Number(t.places_disponibles || 0);
      const sold = Math.max(0, total - dispo);
      const rate = total > 0 ? Number(((sold / total) * 100).toFixed(1)) : 0;
      return {
        trajet_id: t.id,
        date_depart: t.date_depart,
        heure_depart: t.heure_depart,
        from: t.trajetModele?.villeDepart?.nom || null,
        to: t.trajetModele?.villeArrivee?.nom || null,
        statut: t.statut,
        sold,
        available: dispo,
        capacity: total,
        occupancy_rate: rate,
      };
    });

    const occupancyAvg =
      occ.length > 0
        ? Number((occ.reduce((s, x) => s + x.occupancy_rate, 0) / occ.length).toFixed(1))
        : 0;

    const days = buildDaySeries(period.from, period.to);
    const resTrendMap = new Map();
    for (const r of trendReservations) {
      resTrendMap.set(String(r.day), {
        reservations: Number(r.count || 0),
        places: Number(r.places || 0),
      });
    }
    const revTrendMap = new Map();
    for (const r of trendRevenue) {
      revTrendMap.set(String(r.day), {
        tx_count: Number(r.count || 0),
        revenue: Number(r.total || 0),
      });
    }

    const trend = days.map((day) => ({
      day,
      reservations: resTrendMap.get(day)?.reservations || 0,
      places: resTrendMap.get(day)?.places || 0,
      revenue: revTrendMap.get(day)?.revenue || 0,
      payment_count: revTrendMap.get(day)?.tx_count || 0,
    }));

    const periodDays = Math.max(1, days.length);
    const avgDailyRevenue = Number((paidRevenue / periodDays).toFixed(2));
    const avgDailyReservations = Number((reservationsTotal / periodDays).toFixed(2));

    const recentActivity = [
      ...recentReservations.map((r) => ({
        kind: 'reservation',
        id: r.id,
        at: r.createdAt,
        title: `Reservation #${r.id}`,
        subtitle: `${r.nombre_places} place(s) - ${r.statut}`,
      })),
      ...recentTransactions.map((t) => ({
        kind: 'transaction',
        id: t.id,
        at: t.createdAt,
        title: `Transaction ${t.type}`,
        subtitle: `${Number(t.montant || 0).toLocaleString('fr-FR')} ${t.devise || 'XOF'} - ${t.statut}`,
      })),
      ...recentRefunds.map((r) => ({
        kind: 'refund',
        id: r.id,
        at: r.createdAt,
        title: `Remboursement #${r.id}`,
        subtitle: `${r.statut} - billet ${r.billet?.numero_billet || '#' + r.billet?.id}`,
      })),
    ]
      .sort((a, b) => new Date(b.at) - new Date(a.at))
      .slice(0, 12);

    const reviewCount = Number(avisAgg?.count || 0);
    const ratingAvg = Number(avisAgg?.rating || 0);

    return res.json({
      meta: {
        generated_at: new Date().toISOString(),
        period: {
          from: period.from.toISOString(),
          to: period.to.toISOString(),
          days: periodDays,
        },
      },
      company: {
        id: compagnie.id,
        name: compagnie.nom_compagnie,
        logo: compagnie.logo_compagnie,
        phone: compagnie.telephone_compagnie,
        email: compagnie.email_compagnie,
      },
      kpis: {
        reservations_total: reservationsTotal,
        billets_total: billetsTotal,
        reserved_places: reservedPlaces,
        gross_ticket_amount: grossBillet,
        paid_revenue: Number(paidRevenue.toFixed(2)),
        refund_amount: Number(refundAmount.toFixed(2)),
        commission_amount: Number(commissionAmount.toFixed(2)),
        net_after_refunds: Number((paidRevenue - refundAmount).toFixed(2)),
        avg_daily_revenue: avgDailyRevenue,
        avg_daily_reservations: avgDailyReservations,
        avg_upcoming_occupancy_rate: occupancyAvg,
        refund_requests_total: refundRequestsTotal,
        payouts_total: Number(payoutTotal.toFixed(2)),
        colis_total: colisTotal,
        review_count: reviewCount,
        rating_avg: Number(ratingAvg.toFixed(2)),
        route_models_count: Number(modeCount || 0),
        buses_count: Number(busCount || 0),
      },
      breakdowns: {
        reservations_by_status: reservationsByStatus,
        billets_by_status: billetsByStatus,
        transactions_by_type_and_status: txByType,
        payouts_by_status: payoutsByStatus,
        refunds_by_status: refundsByStatus,
        colis_by_status: colisByStatus,
      },
      operations: {
        upcoming_trajets: occ,
        upcoming_trajets_count: occ.length,
      },
      trend,
      recent_activity: recentActivity,
    });
  } catch (e) {
    if (e && e.parent && e.parent.sqlMessage) {
      console.error('[companyDashboard] SQL:', e.parent.sqlMessage);
    } else {
      console.error('[companyDashboard]', e);
    }
    return res.status(500).json({ message: e.message || 'Erreur serveur dashboard' });
  }
}

module.exports = {
  companyDashboard,
};

