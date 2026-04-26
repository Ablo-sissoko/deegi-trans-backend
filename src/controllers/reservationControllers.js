'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');
const QRCode = require('qrcode');
const { Transaction, Op } = require('sequelize');
const {
  sequelize,
  Trajet,
  TrajetModele,
  Ville,
  Reservation,
  Passager,
  Billet,
  User,
  Compagnie,
} = require('../models');
const {
  createReservationAndBilletCore,
  syncTrajetAvailabilityByCapacity,
} = require('../services/reservationCreationService');

const VILLE_ATTRS = ['id', 'nom', 'place_id', 'latitude', 'longitude'];

/** Include Sequelize pour détail billet (scan / preview / validation). */
const billetScanInclude = [
  {
    model: Reservation,
    as: 'reservation',
    include: [{ model: Passager, as: 'passagers' }],
  },
  {
    model: Trajet,
    as: 'trajet',
    include: [
      {
        model: TrajetModele,
        as: 'trajetModele',
        attributes: ['id', 'compagnie_id', 'ville_depart_id', 'ville_arrivee_id', 'prix'],
        include: [
          { model: Ville, as: 'villeDepart', attributes: VILLE_ATTRS },
          { model: Ville, as: 'villeArrivee', attributes: VILLE_ATTRS },
        ],
      },
    ],
  },
];
const BILLETS_DIR = path.join(__dirname, '../../public/billets');
let browserInstance;
const QR_SECRET = process.env.QR_SECRET || 'deegitrans-default-secret';
let browserExitHookBound = false;

const includeReservationFull = [
  { model: Passager, as: 'passagers' },
  { model: Billet, as: 'billet' },
 
  {
    model: Trajet,
    as: 'trajet',
    include: [
      {
        model: TrajetModele,
        as: 'trajetModele',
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
  },
];

const getBrowser = async () => {
  if (!browserInstance) {
    browserInstance = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
  }
  if (!browserExitHookBound) {
    browserExitHookBound = true;
    process.on('exit', async () => {
      if (browserInstance) await browserInstance.close();
    });
  }
  return browserInstance;
};

const signQrPayload = (payload) =>
  crypto.createHmac('sha256', QR_SECRET).update(payload).digest('hex');

/** Chaîne canonique pour signer le QR (ordre stable, pas de JSON.stringify). */
const buildQrSignString = (numero, trajetId) =>
  `${String(numero || '').trim()}|${String(trajetId === undefined || trajetId === null ? '' : trajetId)}`;

/**
 * Valide la signature : format actuel `numero|trajet_id`, ou ancien JSON pour billets déjà émis.
 */
const qrSignatureValid = (parsed) => {
  const sig = parsed?.signature;
  if (!sig || typeof sig !== 'string') return false;
  const pipe = buildQrSignString(parsed?.numero, parsed?.trajet_id);
  if (signQrPayload(pipe) === sig) return true;
  const legacyObj = {
    numero: parsed?.numero || '',
    trajet_id:
      parsed?.trajet_id === undefined || parsed?.trajet_id === null ? '' : parsed.trajet_id,
  };
  return signQrPayload(JSON.stringify(legacyObj)) === sig;
};

function resolveBilletNumeroFromBody(body) {
  const { qr_data, numero_billet } = body || {};
  let numero = String(numero_billet || '').trim();
  let qrTrajetId = null;

  if (!numero && qr_data) {
    try {
      const parsed = JSON.parse(String(qr_data));
      numero = String(parsed?.numero || '').trim();
      qrTrajetId = parsed?.trajet_id;
      if (!qrSignatureValid(parsed)) {
        return {
          ok: false,
          response: { status: 400, body: { message: 'Signature QR invalide' } },
        };
      }
    } catch {
      return {
        ok: false,
        response: { status: 400, body: { message: 'qr_data invalide' } },
      };
    }
  }
  if (!numero) {
    return {
      ok: false,
      response: { status: 400, body: { message: 'numero_billet ou qr_data requis' } },
    };
  }
  return { ok: true, numero, qrTrajetId };
}

function computeEmbarquementStatus(billetRow, qrTrajetId) {
  if (
    qrTrajetId !== null &&
    qrTrajetId !== undefined &&
    qrTrajetId !== '' &&
    Number(qrTrajetId) !== Number(billetRow.trajet_id)
  ) {
    return {
      autorise: false,
      code: 'TRAJET_MISMATCH',
      message: 'Le QR ne correspond pas au trajet du billet',
    };
  }
  const st = String(billetRow.statut || '').toUpperCase();
  if (st !== 'VALIDE') {
    const code = st === 'UTILISE' ? 'DEJA_UTILISE' : `INVALID_${st}`;
    return {
      autorise: false,
      code,
      message: `Billet non valide pour embarquement (${billetRow.statut})`,
    };
  }
  if (
    billetRow.date_expiration &&
    Date.now() > new Date(billetRow.date_expiration).getTime()
  ) {
    return { autorise: false, code: 'EXPIRED', message: 'Billet expiré' };
  }
  return {
    autorise: true,
    code: 'OK',
    message: 'Prêt pour validation embarquement',
  };
}

const generateBilletHTML = ({
  numero,
  trajet,
  passagers,
  qrCodeDataUrl,
  prixUnitaire,
  prixTotal,
  billetType,
}) => {
  const villeDepart = trajet?.trajetModele?.villeDepart?.nom || '-';
  const villeArrivee = trajet?.trajetModele?.villeArrivee?.nom || '-';
  const date = trajet?.date_depart || '-';
  const heure = trajet?.heure_depart || '-';
  const nPassagers = Array.isArray(passagers) ? passagers.length : 0;
  const pu = Number(prixUnitaire ?? trajet?.trajetModele?.prix ?? trajet?.prix ?? 0);
  const pt =
    prixTotal != null
      ? Number(prixTotal)
      : Number((pu * Math.max(1, nPassagers)).toFixed(2));
  const prixUnitStr = pu.toLocaleString('fr-FR');
  const prixTotalStr = pt.toLocaleString('fr-FR');
  const typeLabel =
    String(billetType || '')
      .toUpperCase()
      .includes('RETOUR') ? 'Aller-retour' : 'Aller simple';

  return `
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, sans-serif; background: #f6f7fb; padding: 24px; }
          .ticket {
            max-width: 760px;
            margin: 0 auto;
            background: #fff;
            border: 2px dashed #B67332;
            border-radius: 14px;
            overflow: hidden;
            box-shadow: 0 8px 24px rgba(0,0,0,0.08);
          }
          .header {
            background: #B67332;
            color: #fff;
            padding: 18px 22px;
            font-size: 22px;
            font-weight: bold;
          }
          .content { padding: 20px 22px; }
          .row { display: flex; justify-content: space-between; gap: 20px; }
          .col { flex: 1; }
          .label { color: #6b7280; font-size: 12px; text-transform: uppercase; margin-bottom: 4px; }
          .value { font-size: 16px; font-weight: 700; color: #111827; margin-bottom: 12px; }
          .route { font-size: 20px; font-weight: 800; color: #B67332; margin: 8px 0 18px; }
          .passengers { margin-top: 8px; padding-left: 18px; }
          .passengers li { margin-bottom: 4px; }
          .qr-box { text-align: center; }
          .qr-box img { border: 1px solid #e5e7eb; border-radius: 8px; padding: 6px; background: #fff; }
          .footer {
            border-top: 1px solid #eee;
            padding: 12px 22px;
            color: #6b7280;
            font-size: 12px;
          }
        </style>
      </head>
      <body>
        <div class="ticket">
          <div class="header">Billet de transport</div>
          <div class="content">
            <div class="route">${villeDepart} → ${villeArrivee}</div>
            <div class="row">
              <div class="col">
                <div class="label">Numéro billet</div>
                <div class="value">${numero}</div>
                <div class="label">Date</div>
                <div class="value">${date}</div>
                <div class="label">Heure</div>
                <div class="value">${heure}</div>
                <div class="label">Prix unitaire</div>
                <div class="value">${prixUnitStr} FCFA</div>
                <div class="label">Nombre de passagers</div>
                <div class="value">${nPassagers}</div>
                <div class="label">Total à payer</div>
                <div class="value" style="font-size:18px;color:#B67332">${prixTotalStr} FCFA</div>
                <div class="label">Type de voyage</div>
                <div class="value">${typeLabel}</div>
              </div>
              <div class="col qr-box">
                <div class="label">Scan embarquement</div>
                <img src="${qrCodeDataUrl}" width="140" height="140" />
              </div>
            </div>
            <div class="label">Passagers</div>
            <ul class="passengers">
              ${passagers.map((p) => `<li>${p.nom} ${p.prenom}</li>`).join('')}
            </ul>
          </div>
          <div class="footer">Présenter ce billet (papier ou numérique) à l'embarquement.</div>
        </div>
      </body>
    </html>
  `;
};

const generateAndSaveBilletPdf = async ({
  numero_billet,
  trajetFull,
  passagersCreated,
  qrCodeDataUrl,
  prixUnitaire,
  prixTotal,
  billetType,
}) => {
  if (!fs.existsSync(BILLETS_DIR)) {
    fs.mkdirSync(BILLETS_DIR, { recursive: true });
  }
  const html = generateBilletHTML({
    numero: numero_billet,
    trajet: trajetFull,
    passagers: passagersCreated,
    qrCodeDataUrl,
    prixUnitaire,
    prixTotal,
    billetType,
  });
  const fileName = `billet-${numero_billet}.pdf`;
  const filePath = path.join(BILLETS_DIR, fileName);

  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: 'domcontentloaded' });
    await page.pdf({
      path: filePath,
      format: 'A4',
      printBackground: true,
    });
  } finally {
    await page.close();
  }
};

const createReservation = async (req, res) => {
  const { trajet_id, passagers, nombre_places, type: rawType } = req.body;
  const trajetId = Number(trajet_id);
  if (!trajetId || Number.isNaN(trajetId)) {
    return res.status(400).json({ message: 'trajet_id invalide' });
  }
  if (!Array.isArray(passagers) || passagers.length < 1) {
    return res.status(400).json({ message: 'passagers doit être un tableau non vide { nom, prenom }' });
  }

  for (const p of passagers) {
    if (!p || !String(p.nom || '').trim() || !String(p.prenom || '').trim()) {
      return res.status(400).json({ message: 'Chaque passager doit avoir nom et prenom' });
    }
  }

  const requestedPlaces =
    nombre_places != null ? Number(nombre_places) : passagers.length;
  if (!Number.isInteger(requestedPlaces) || requestedPlaces < 1) {
    return res.status(400).json({ message: 'nombre_places invalide' });
  }
  if (requestedPlaces !== passagers.length) {
    return res.status(400).json({
      message: 'nombre_places doit correspondre au nombre de passagers',
    });
  }
  const userId = req.user.id;

  const t = await sequelize.transaction();

  try {
    const out = await createReservationAndBilletCore(
      {
        userId,
        trajet_id,
        passagers,
        nombre_places,
        type: rawType,
      },
      t,
    );

    await t.commit();

    const full = await Reservation.findByPk(out.reservation.id, {
      include: includeReservationFull,
    });

    generateAndSaveBilletPdf({
      numero_billet: out.numero_billet,
      trajetFull: out.trajetFull,
      passagersCreated: out.passagersCreated,
      qrCodeDataUrl: out.qrCodeDataUrl,
      prixUnitaire: out.prixUnitaire,
      prixTotal: out.prixTotal,
      billetType: out.billetType,
    }).catch((err) => {
      console.error('Erreur génération PDF billet:', err?.message || err);
    });

    return res.status(201).json({
      message: 'Réservation confirmée',
      reservation: full,
      billet: out.billet,
      pdf_url: out.billet.pdf_url,
      pdf_full_url: `${req.protocol}://${req.get('host')}${out.billet.pdf_url}`,
    });
  } catch (e) {
    if (!t.finished) {
      await t.rollback();
    }
    const msg = e.message || '';
    if (
      msg.includes('Places insuffisantes') ||
      msg.includes('trajet') ||
      msg.includes('Trajet') ||
      msg.includes('passagers') ||
      msg.includes('nombre_places')
    ) {
      return res.status(400).json({ message: msg });
    }
    return res.status(500).json({ message: msg });
  }
};

const getMesReservations = async (req, res) => {
  try {
    const list = await Reservation.findAll({
      where: { user_id: req.user.id },
      include: includeReservationFull,
      order: [['createdAt', 'DESC']],
    });
    return res.status(200).json({ reservations: list });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};


const getReservationById = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ message: 'Identifiant invalide' });

    const row = await Reservation.findByPk(id, { include: includeReservationFull });
    if (!row) return res.status(404).json({ message: 'Réservation introuvable' });

    if (Number(row.user_id) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Accès refusé' });
    }

    return res.status(200).json({ reservation: row });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

/**
 * Liste les réservations regroupées par compagnie (via trajet → modèle).
 * - ADMIN / AGENT avec compagnie_id : uniquement leur compagnie.
 * - ADMIN / AGENT sans compagnie_id : toutes les compagnies (back-office global).
 */
const getReservationsParCompagnie = async (req, res) => {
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

    const trajetIncludeForParCompagnie = {
      model: Trajet,
      as: 'trajet',
      required: true,
      include: [
        {
          model: TrajetModele,
          as: 'trajetModele',
          required: actorCid != null,
          ...(actorCid != null ? { where: { compagnie_id: actorCid } } : {}),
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

    const includeForParCompagnie = [
      { model: Passager, as: 'passagers' },
      { model: Billet, as: 'billet' },
      trajetIncludeForParCompagnie,
    ];

    const list = await Reservation.findAll({
      include: includeForParCompagnie,
      order: [['createdAt', 'DESC']],
    });

    const groups = new Map();
    for (const r of list) {
      const raw = r.trajet?.trajetModele?.compagnie_id;
      const cid = raw != null ? Number(raw) : NaN;
      if (Number.isNaN(cid)) {
        continue;
      }
      if (actorCid != null && cid !== actorCid) {
        continue;
      }

      if (!groups.has(cid)) {
        const compagnie = r.trajet?.trajetModele?.compagnie;
        groups.set(cid, {
          compagnie_id: cid,
          nom_compagnie: compagnie?.nom_compagnie ?? null,
          reservations: [],
        });
      }
      groups.get(cid).reservations.push(r);
    }

    const compagnies = Array.from(groups.values()).sort((a, b) =>
      String(a.nom_compagnie || '').localeCompare(String(b.nom_compagnie || ''), 'fr'),
    );

    return res.status(200).json({
      compagnies,
      total_compagnies: compagnies.length,
      total_reservations: compagnies.reduce((n, g) => n + g.reservations.length, 0),
    });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

const annulerReservation = async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (Number.isNaN(id)) {
    return res.status(400).json({ message: 'Identifiant invalide' });
  }

  const t = await sequelize.transaction();

  const fail = async (code, message) => {
    if (!t.finished) {
      await t.rollback();
    }
    return res.status(code).json({ message });
  };

  try {
    const reservation = await Reservation.findByPk(id, {
      transaction: t,
      include: [{ model: Billet, as: 'billet' }],
    });

    if (!reservation) return fail(404, 'Réservation introuvable');

    if (Number(reservation.user_id) !== Number(req.user.id)) {
      return fail(403, 'Accès refusé');
    }

    if (String(reservation.statut).toUpperCase() === 'ANNULE') {
      return fail(400, 'Réservation déjà annulée');
    }

    const trajet = await Trajet.findByPk(reservation.trajet_id, {
      transaction: t,
      lock: Transaction.LOCK.UPDATE,
    });
    if (!trajet) return fail(404, 'Trajet introuvable');

    if (trajet.date_depart) {
      const dateDepart = new Date(
        `${trajet.date_depart}T${trajet.heure_depart || '23:59'}:00`,
      );
      if (dateDepart.getTime() < Date.now()) {
        return fail(400, 'Impossible d’annuler un trajet passé');
      }
    }

    if (reservation.billet) {
      const statutBillet = String(reservation.billet.statut).toUpperCase();
      if (statutBillet === 'UTILISE') {
        return fail(400, 'Billet déjà utilisé');
      }
    }

    await reservation.update({ statut: 'ANNULE' }, { transaction: t });

    if (reservation.billet) {
      await reservation.billet.update({ statut: 'ANNULE' }, { transaction: t });
    }
    await syncTrajetAvailabilityByCapacity(trajet, t);

    await t.commit();

    console.log(`Réservation ${id} annulée par user ${req.user.id}`);

    const full = await Reservation.findByPk(id, { include: includeReservationFull });
    return res.status(200).json({ message: 'Réservation annulée', reservation: full });
  } catch (e) {
    if (!t.finished) {
      await t.rollback();
    }
    return res.status(500).json({ message: e.message });
  }
};

function isScanBilletBusinessError(message) {
  if (!message || typeof message !== 'string') return false;
  if (message === 'NOT_FOUND' || message === 'TRAJET_MISMATCH' || message === 'EXPIRED') {
    return true;
  }
  return message.startsWith('INVALID_');
}

const scanBillet = async (req, res) => {
  try {
    const resolved = resolveBilletNumeroFromBody(req.body);
    if (!resolved.ok) {
      return res.status(resolved.response.status).json(resolved.response.body);
    }
    const { numero, qrTrajetId } = resolved;

    console.log('Scan billet:', numero);

    const billet = await sequelize.transaction(async (transaction) => {
      const b = await Billet.findOne({
        where: { numero_billet: numero },
        lock: Transaction.LOCK.UPDATE,
        transaction,
      });

      if (!b) {
        throw new Error('NOT_FOUND');
      }

      if (
        qrTrajetId !== null &&
        qrTrajetId !== undefined &&
        qrTrajetId !== '' &&
        Number(qrTrajetId) !== Number(b.trajet_id)
      ) {
        throw new Error('TRAJET_MISMATCH');
      }

      if (String(b.statut).toUpperCase() !== 'VALIDE') {
        throw new Error(`INVALID_${b.statut}`);
      }

      if (
        b.date_expiration &&
        Date.now() > new Date(b.date_expiration).getTime()
      ) {
        throw new Error('EXPIRED');
      }

      await b.update({ statut: 'UTILISE' }, { transaction });

      return Billet.findByPk(b.id, {
        transaction,
        include: billetScanInclude,
      });
    });

    return res.status(200).json({ message: 'Accès autorisé', billet });
  } catch (e) {
    if (!isScanBilletBusinessError(e?.message)) {
      console.error('scanBillet error:', e);
    }
    if (e.message === 'NOT_FOUND') {
      return res.status(404).json({ message: 'Billet introuvable' });
    }
    if (e.message === 'TRAJET_MISMATCH') {
      return res.status(400).json({
        message: 'Le QR ne correspond pas au trajet du billet',
      });
    }
    if (e.message.startsWith('INVALID_')) {
      const st = e.message.replace('INVALID_', '');
      return res.status(400).json({ message: `Billet non valide (${st})` });
    }
    if (e.message === 'EXPIRED') {
      return res.status(400).json({ message: 'Billet expiré' });
    }
    return res.status(500).json({ message: 'Erreur serveur' });
  }
};

/**
 * Lecture seule : infos billet + éligibilité embarquement, sans modifier le statut.
 * Body: { qr_data } ou { numero_billet } (même format que POST /scan).
 */
const previewBilletEntree = async (req, res) => {
  try {
    const resolved = resolveBilletNumeroFromBody(req.body);
    if (!resolved.ok) {
      return res.status(resolved.response.status).json(resolved.response.body);
    }
    const { numero, qrTrajetId } = resolved;

    console.log('Preview billet entrée:', numero);

    const billet = await Billet.findOne({
      where: { numero_billet: numero },
      include: billetScanInclude,
    });

    if (!billet) {
      return res.status(404).json({ message: 'Billet introuvable' });
    }

    const embarquement = computeEmbarquementStatus(billet, qrTrajetId);
    return res.status(200).json({ billet, embarquement });
  } catch (e) {
    console.error('previewBilletEntree error:', e);
    return res.status(500).json({ message: 'Erreur serveur' });
  }
};

const billetValidateIncludeCompagnie = [
  {
    model: Trajet,
    as: 'trajet',
    include: [
      {
        model: TrajetModele,
        as: 'trajetModele',
        attributes: ['id', 'compagnie_id'],
      },
    ],
  },
];

/**
 * Marque plusieurs billets UTILISE (embarquement). Agent / admin rattaché à une compagnie uniquement.
 * Body: { billet_ids: number[] }
 */
const validerEmbarquementBillets = async (req, res) => {
  try {
    const actor = await User.findByPk(req.user.id);
    if (!actor) {
      return res.status(401).json({ message: 'Utilisateur introuvable' });
    }
    const role = String(actor.role || '').toUpperCase();
    const cid =
      actor.compagnie_id != null ? Number(actor.compagnie_id) : null;
    if ((role !== 'AGENT' && role !== 'ADMIN') || cid == null || Number.isNaN(cid)) {
      return res.status(403).json({
        message: 'Réservé aux agents ou administrateurs rattachés à une compagnie',
      });
    }

    const rawIds = req.body?.billet_ids;
    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      return res.status(400).json({ message: 'billet_ids doit être un tableau non vide' });
    }

    const ids = [
      ...new Set(
        rawIds
          .map((x) => Number(x))
          .filter((n) => !Number.isNaN(n) && n > 0),
      ),
    ];
    if (ids.length === 0) {
      return res.status(400).json({ message: 'Aucun identifiant billet valide' });
    }

    const { billets, errors } = await sequelize.transaction(async (transaction) => {
      const validated = [];
      const rowErrors = [];

      for (const id of ids) {
        const b = await Billet.findOne({
          where: { id },
          lock: Transaction.LOCK.UPDATE,
          transaction,
          include: billetValidateIncludeCompagnie,
        });

        if (!b) {
          rowErrors.push({
            billet_id: id,
            code: 'NOT_FOUND',
            message: 'Billet introuvable',
          });
          continue;
        }

        const bCid = Number(b.trajet?.trajetModele?.compagnie_id);
        if (Number.isNaN(bCid) || bCid !== cid) {
          rowErrors.push({
            billet_id: id,
            code: 'COMPAGNIE',
            message: 'Ce billet ne concerne pas votre compagnie',
          });
          continue;
        }

        if (String(b.statut).toUpperCase() !== 'VALIDE') {
          rowErrors.push({
            billet_id: id,
            code: 'STATUT',
            message: `Billet non valide (${b.statut})`,
          });
          continue;
        }

        if (
          b.date_expiration &&
          Date.now() > new Date(b.date_expiration).getTime()
        ) {
          rowErrors.push({
            billet_id: id,
            code: 'EXPIRED',
            message: 'Billet expiré',
          });
          continue;
        }

        await b.update({ statut: 'UTILISE' }, { transaction });
        const full = await Billet.findByPk(b.id, {
          transaction,
          include: billetScanInclude,
        });
        validated.push(full);
      }

      return { billets: validated, errors: rowErrors };
    });

    return res.status(200).json({
      message: `${billets.length} billet(s) enregistré(s) comme embarqué(s)`,
      validated_count: billets.length,
      billets,
      errors,
    });
  } catch (e) {
    console.error('validerEmbarquementBillets error:', e);
    return res.status(500).json({ message: 'Erreur serveur' });
  }
};


module.exports = {
  createReservation,
  getMesReservations,
  getReservationById,
  getReservationsParCompagnie,
  annulerReservation,
  scanBillet,
  previewBilletEntree,
  validerEmbarquementBillets,
  generateAndSaveBilletPdf,
};
