'use strict';

const { Op } = require('sequelize');
const {
  Billet,
  Trajet,
  TrajetModele,
  Ville,
  Reservation,
  Passager,
  User,
  Compagnie,
} = require('../models');

const VILLE_ATTRS = ['id', 'nom', 'place_id', 'latitude', 'longitude'];

function parseYmd(s) {
  if (s == null || typeof s !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

function ymdTodayLocal() {
  const n = new Date();
  const y = n.getFullYear();
  const mo = String(n.getMonth() + 1).padStart(2, '0');
  const d = String(n.getDate()).padStart(2, '0');
  return `${y}-${mo}-${d}`;
}

/** Bornes inclusives du jour calendaire (fuseau du serveur / machine). */
function dayBoundsLocal(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  const start = new Date(y, m - 1, d, 0, 0, 0, 0);
  const end = new Date(y, m - 1, d, 23, 59, 59, 999);
  return { start, end };
}

function trajetInclude(actorCid) {
  const filterCie =
    actorCid != null && !Number.isNaN(Number(actorCid))
      ? { where: { compagnie_id: Number(actorCid) } }
      : {};
  return {
    model: Trajet,
    as: 'trajet',
    required: true,
    include: [
      {
        model: TrajetModele,
        as: 'trajetModele',
        required: true,
        ...filterCie,
        attributes: ['id', 'compagnie_id', 'ville_depart_id', 'ville_arrivee_id', 'prix'],
        include: [
          { model: Ville, as: 'villeDepart', attributes: VILLE_ATTRS },
          { model: Ville, as: 'villeArrivee', attributes: VILLE_ATTRS },
          {
            model: Compagnie,
            as: 'compagnie',
            attributes: ['id', 'nom_compagnie'],
          },
        ],
      },
    ],
  };
}

const reservationInclude = {
  model: Reservation,
  as: 'reservation',
  include: [
    {
      model: User,
      as: 'user',
      attributes: ['id', 'nom', 'prenom', 'numero_telephone', 'email'],
    },
    { model: Passager, as: 'passagers' },
  ],
};

function attachPdfFullUrl(req, billetRow) {
  const plain = billetRow.toJSON ? billetRow.toJSON() : { ...billetRow };
  const base = `${req.protocol}://${req.get('host')}`;
  if (plain.pdf_url && typeof plain.pdf_url === 'string' && !/^https?:\/\//i.test(plain.pdf_url)) {
    plain.pdf_full_url = `${base}${plain.pdf_url.startsWith('/') ? '' : '/'}${plain.pdf_url}`;
  } else {
    plain.pdf_full_url = plain.pdf_url || null;
  }
  return plain;
}

/**
 * GET ?date=YYYY-MM-DD (& date_end=YYYY-MM-DD optionnel) — billets créés ce jour (ou plage de jours inclusifs).
 * Sans date : jour courant (local serveur). Filtrage compagnie comme les autres routes agent/admin.
 */
const getBilletsByCreatedAt = async (req, res) => {
  try {
    const actor = await User.findByPk(req.user.id);
    if (!actor) {
      return res.status(401).json({ message: 'Utilisateur introuvable' });
    }
    const role = String(actor.role || '').toUpperCase();
    if (role !== 'AGENT' && role !== 'ADMIN') {
      return res.status(403).json({
        message: 'Réservé aux agents ou administrateurs',
      });
    }

    const actorCid =
      actor.compagnie_id != null ? Number(actor.compagnie_id) : null;
    if (actorCid != null && Number.isNaN(actorCid)) {
      return res.status(403).json({ message: 'Compagnie invalide pour cet utilisateur' });
    }

    let dateStr = parseYmd(req.query.date);
    const dateEndStr = parseYmd(req.query.date_end);

    if (!dateStr) {
      dateStr = ymdTodayLocal();
    }

    let createdWhere;
    if (dateEndStr) {
      if (dateEndStr < dateStr) {
        return res.status(400).json({
          message: 'date_end doit être >= date',
        });
      }
      const { start: rangeStart } = dayBoundsLocal(dateStr);
      const { end: rangeEnd } = dayBoundsLocal(dateEndStr);
      createdWhere = { createdAt: { [Op.between]: [rangeStart, rangeEnd] } };
    } else {
      const { start, end } = dayBoundsLocal(dateStr);
      createdWhere = { createdAt: { [Op.between]: [start, end] } };
    }

    let limit = Number.parseInt(String(req.query.limit || ''), 10);
    if (Number.isNaN(limit) || limit < 1) limit = 200;
    if (limit > 1000) limit = 1000;

    const rows = await Billet.findAll({
      where: createdWhere,
      include: [reservationInclude, trajetInclude(actorCid)],
      order: [['createdAt', 'DESC']],
      limit,
    });

    const billets = rows.map((r) => attachPdfFullUrl(req, r));

    return res.status(200).json({
      date: dateStr,
      date_end: dateEndStr || null,
      count: billets.length,
      billets,
    });
  } catch (e) {
    console.error('getBilletsByCreatedAt error:', e);
    return res.status(500).json({ message: e.message || 'Erreur serveur' });
  }
};

module.exports = {
  getBilletsByCreatedAt,
};
