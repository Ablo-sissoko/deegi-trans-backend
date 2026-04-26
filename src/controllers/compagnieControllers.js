const path = require('path');
const fs = require('fs/promises');
const bcrypt = require('bcryptjs');
const { sequelize, Compagnie, User, Bus, Avis, Politique, TrajetModele, Trajet, Reservation } = require('../models');
const { safeJsonArray } = require('../utils/safeJsonArray');
const { assertImageMagicBytes } = require('../utils/imageMagic');

const MEDIA_SUBDIRS = new Set(['logo', 'banner', 'gallery']);
const UPLOADS_PUBLIC_PREFIX = '/uploads/compagnies/';
const UPLOADS_DISK_ROOT = path.join(__dirname, '../../public/uploads/compagnies');

async function unlinkQuiet(filePath) {
  try {
    await fs.unlink(filePath);
  } catch {
    /* fichier déjà absent */
  }
}

/**
 * URL publique (relative ou absolue) → chemin disque sous public/uploads/compagnies
 * (uniquement nos fichiers servis sous /uploads/compagnies/...).
 */
function resolveUploadedMediaDiskPath(url) {
  if (!url || typeof url !== 'string') return null;
  let pathname = url.trim();
  try {
    if (/^https?:\/\//i.test(pathname)) {
      pathname = new URL(pathname).pathname;
    }
  } catch {
    return null;
  }
  if (!pathname.startsWith(UPLOADS_PUBLIC_PREFIX)) return null;
  const rest = pathname.slice(UPLOADS_PUBLIC_PREFIX.length);
  const parts = rest.split('/').filter(Boolean);
  if (parts.length !== 3) return null;
  const [cid, subdir, filename] = parts;
  if (!/^\d+$/.test(cid) || !MEDIA_SUBDIRS.has(subdir) || !filename || filename.includes('..')) {
    return null;
  }
  const abs = path.join(UPLOADS_DISK_ROOT, cid, subdir, filename);
  const resolvedRoot = path.resolve(UPLOADS_DISK_ROOT);
  if (!abs.startsWith(resolvedRoot)) return null;
  return abs;
}

async function deleteOldMediaFile(url) {
  const abs = resolveUploadedMediaDiskPath(url);
  if (!abs) return;
  try {
    await fs.unlink(abs);
  } catch (e) {
    console.warn('Suppression média ignorée:', e.message);
  }
}

const REQUIRED_COMPAGNIE = [
  'nom_compagnie',
  'slogan_compagnie',
  'description_compagnie',
  'adresse_compagnie',
  'telephone_compagnie',
  'email_compagnie',
];

const OPTIONAL_COMPAGNIE_STRING = (v) => {
  if (v === undefined || v === null) return '';
  return String(v).trim();
};

const UPDATABLE = [
  'nom_compagnie',
  'slogan_compagnie',
  'description_compagnie',
  'adresse_compagnie',
  'telephone_compagnie',
  'email_compagnie',
  'site_web_compagnie',
  'logo_compagnie',
  'banner_compagnie',
  'galeri_images_compagnie',
  'politique_embarquement_compagnie',
  'politique_annulation_compagnie',
  'politique_bagages_compagnie',
  'date_fondation_compagnie',
  'nombre_employes_compagnie',
];

const JSON_ARRAY_FIELDS = new Set([
  'galeri_images_compagnie',
  'politique_embarquement_compagnie',
  'politique_annulation_compagnie',
  'politique_bagages_compagnie',
]);

const OPTIONAL_URL_FIELDS = new Set([
  'site_web_compagnie',
  'logo_compagnie',
  'banner_compagnie',
]);

const createCompagnie = async (req, res) => {
  const body = req.body;

  for (const key of REQUIRED_COMPAGNIE) {
    const v = body[key];
    if (v === undefined || v === null || String(v).trim() === '') {
      return res.status(400).json({ message: `Le champ ${key} est requis` });
    }
  }

  const adminNom = body.nom;
  const adminPrenom = body.prenom;
  const adminTel = body.numero_telephone;

  if (
    !adminNom ||
    !adminPrenom ||
    !adminTel ||
    String(adminNom).trim() === '' ||
    String(adminPrenom).trim() === '' ||
    String(adminTel).trim() === ''
  ) {
    return res.status(400).json({
      message: 'nom, prenom et numero_telephone (admin) sont requis',
    });
  }

  const galeri = safeJsonArray(body.galeri_images_compagnie);
  const politiqueEmb = safeJsonArray(body.politique_embarquement_compagnie);
  const politiqueAnn = safeJsonArray(body.politique_annulation_compagnie);
  const politiqueBag = safeJsonArray(body.politique_bagages_compagnie);
  const nombreEmployes =
    body.nombre_employes_compagnie != null ? Number(body.nombre_employes_compagnie) : null;
  if (
    nombreEmployes != null &&
    (!Number.isInteger(nombreEmployes) || Number(nombreEmployes) < 0)
  ) {
    return res.status(400).json({
      message: 'nombre_employes_compagnie doit être un entier positif',
    });
  }

  const t = await sequelize.transaction();
  let adminCompteExistant = false;

  try {
    const compagnie = await Compagnie.create(
      {
        nom_compagnie: String(body.nom_compagnie).trim(),
        slogan_compagnie: String(body.slogan_compagnie).trim(),
        description_compagnie: String(body.description_compagnie).trim(),
        adresse_compagnie: String(body.adresse_compagnie).trim(),
        telephone_compagnie: String(body.telephone_compagnie).trim(),
        email_compagnie: String(body.email_compagnie).trim().toLowerCase(),
        site_web_compagnie: OPTIONAL_COMPAGNIE_STRING(body.site_web_compagnie),
        logo_compagnie: OPTIONAL_COMPAGNIE_STRING(body.logo_compagnie),
        banner_compagnie: OPTIONAL_COMPAGNIE_STRING(body.banner_compagnie),
        galeri_images_compagnie: galeri,
        politique_embarquement_compagnie: politiqueEmb,
        politique_annulation_compagnie: politiqueAnn,
        politique_bagages_compagnie: politiqueBag,
        date_fondation_compagnie: body.date_fondation_compagnie || null,
        nombre_employes_compagnie: nombreEmployes,
      },
      { transaction: t },
    );

    const tel = String(adminTel).trim();
    let adminUser = await User.findOne({
      where: { numero_telephone: tel },
      transaction: t,
    });

    if (adminUser) {
      adminCompteExistant = true;
      await adminUser.update(
        {
          nom: String(adminNom).trim(),
          prenom: String(adminPrenom).trim(),
          role: 'ADMIN',
          compagnie_id: compagnie.id,
        },
        { transaction: t },
      );
      await adminUser.reload({ transaction: t });
    } else {
      const pwd = body.mot_de_passe;
      if (!pwd || String(pwd).trim() === '') {
        await t.rollback();
        return res.status(400).json({
          message:
            'mot_de_passe est requis pour créer le compte admin (numéro inexistant)',
        });
      }
      const hashed = await bcrypt.hash(String(pwd), 10);
      adminUser = await User.create(
        {
          nom: String(adminNom).trim(),
          prenom: String(adminPrenom).trim(),
          numero_telephone: tel,
          mot_de_passe: hashed,
      role: 'ADMIN',
      compagnie_id: compagnie.id,
        },
        { transaction: t },
      );
    }

    await t.commit();

    const adminPlain = adminUser.get({ plain: true });
    delete adminPlain.mot_de_passe;

    return res.status(201).json({
      status: 201,
      msg: 'Compagnie et administrateur enregistrés avec succès',
      compagnie,
      admin: adminPlain,
      admin_compte_existant: adminCompteExistant,
    });
  } catch (error) {
    await t.rollback();
    if (error.name === 'SequelizeUniqueConstraintError') {
      const field = error.errors?.[0]?.path || '';
      if (String(field).includes('email')) {
        return res.status(409).json({ message: 'Cet email compagnie est déjà utilisé' });
      }
      return res.status(409).json({ message: 'Conflit : email ou téléphone déjà utilisé' });
    }
    return res.status(500).json({ message: error.message });
  }
};

const updateCompagnie = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      return res.status(400).json({ message: 'Identifiant invalide' });
    }

    const compagnie = await Compagnie.findByPk(id);
    if (!compagnie) {
      return res.status(404).json({ message: 'Compagnie introuvable' });
    }

    const payload = {};
    for (const key of UPDATABLE) {
      if (!Object.prototype.hasOwnProperty.call(req.body, key)) continue;

      const v = req.body[key];
      if (JSON_ARRAY_FIELDS.has(key)) {
        if (!Array.isArray(v)) {
          return res.status(400).json({
            message: `${key} doit être un tableau`,
          });
        }
        payload[key] = safeJsonArray(v);
        continue;
      }

      if (key === 'nombre_employes_compagnie') {
        const n = Number(v);
        if (!Number.isInteger(n) || n < 0) {
          return res.status(400).json({
            message: 'nombre_employes_compagnie doit être un entier positif',
          });
        }
        payload[key] = n;
        continue;
      }

      if (key === 'date_fondation_compagnie') {
        if (v === null || v === undefined || String(v).trim() === '') {
          payload[key] = null;
          continue;
        }
        payload[key] = String(v).trim();
        continue;
      }

      if (v === null || v === undefined) {
        return res.status(400).json({ message: `Le champ ${key} ne peut pas être null` });
      }
      const s = String(v).trim();
      if (s === '' && !OPTIONAL_URL_FIELDS.has(key)) {
        return res.status(400).json({ message: `Le champ ${key} ne peut pas être vide` });
      }
      payload[key] = key === 'email_compagnie' ? s.toLowerCase() : s;
    }

    if (Object.keys(payload).length === 0) {
      return res.status(400).json({ message: 'Aucun champ à mettre à jour' });
    }

    await compagnie.update(payload);
    await compagnie.reload();

    return res.status(200).json({
      status: 200,
      msg: 'Compagnie mise à jour avec succès',
      compagnie,
    });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Cet email compagnie est déjà utilisé' });
    }
    return res.status(500).json({ message: error.message });
  }
};

const getCompagnieById = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      return res.status(400).json({ message: 'Identifiant invalide' });
    }

    const compagnie = await Compagnie.findByPk(id);
    if (!compagnie) {
      return res.status(404).json({ message: 'Compagnie introuvable' });
    }

    return res.status(200).json({ compagnie });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const getCompagnies = async (req, res) => {
  try {
    const compagnies = await Compagnie.findAll({
      attributes: {
        include: [
          [
            sequelize.literal(
              '(SELECT COUNT(*) FROM avis AS a WHERE a.compagnie_id = Compagnie.id)',
            ),
            'total_reviews_compagnie',
          ],
          [
            sequelize.literal(
              '(SELECT COALESCE(ROUND(AVG(a.etoiles), 1), 0) FROM avis AS a WHERE a.compagnie_id = Compagnie.id)',
            ),
            'rating_compagnie',
          ],
        ],
      },
      order: [['createdAt', 'DESC']],
    });
    return res.status(200).json({ compagnies });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const toArray = (v) => safeJsonArray(v);
const normalizeFleetType = (v, places = null) => {
  const raw = String(v || '').trim().toUpperCase();
  if (raw === 'VIP') return 'VIP';
  if (raw === 'STANDARD' || raw === 'STANDART') return 'STANDARD';
  if (raw === 'AUTRE' || raw === 'OTHER') return 'AUTRE';
  return Number(places) <= 32 ? 'VIP' : 'STANDARD';
};

const amenitiesFromBus = (b) => {
  const out = [];
  if (b.climatisation) out.push('Climatisation');
  if (b.wifi) out.push('WiFi');
  if (b.prise_electrique) out.push('Prise électrique');
  const extra = toArray(b.caracteristiques_bus).filter(Boolean);
  return [...new Set([...out, ...extra])];
};

async function assertCanManageCompagnieMedia(req, compagnieId) {
  const id = Number(compagnieId);
  if (Number.isNaN(id)) {
    return { ok: false, status: 400, message: 'Identifiant compagnie invalide' };
  }
  const jwtCid = req.user.compagnie_id != null ? Number(req.user.compagnie_id) : NaN;
  if (Number.isNaN(jwtCid) || jwtCid !== id) {
    return { ok: false, status: 403, message: 'Accès refusé à cette compagnie' };
  }
  const user = await User.findByPk(req.user.sub);
  if (!user) {
    return { ok: false, status: 401, message: 'Utilisateur introuvable' };
  }
  const role = String(user.role || '').toUpperCase();
  if (role !== 'ADMIN' && role !== 'AGENT') {
    return {
      ok: false,
      status: 403,
      message: 'Seuls les administrateurs et agents peuvent envoyer des images',
    };
  }
  if (Number(user.compagnie_id) !== id) {
    return { ok: false, status: 403, message: 'Compagnie non concordante' };
  }
  return { ok: true };
}

function publicCompagnieMediaUrl(compagnieId, subdir, filename) {
  const rel = `/uploads/compagnies/${compagnieId}/${subdir}/${filename}`;
  const origin = process.env.API_PUBLIC_ORIGIN
    ? String(process.env.API_PUBLIC_ORIGIN).replace(/\/+$/, '')
    : '';
  return origin ? `${origin}${rel}` : rel;
}

const uploadCompagnieLogo = async (req, res, next) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    const gate = await assertCanManageCompagnieMedia(req, id);
    if (!gate.ok) {
      if (req.file) await unlinkQuiet(req.file.path);
      return res.status(gate.status).json({ message: gate.message });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'Fichier image requis (champ « image »)' });
    }
    const okMagic = await assertImageMagicBytes(req.file.path);
    if (!okMagic) {
      await unlinkQuiet(req.file.path);
      return res.status(400).json({ message: 'Fichier image invalide (signature)' });
    }
    const compagnie = await Compagnie.findByPk(id);
    if (!compagnie) {
      await unlinkQuiet(req.file.path);
      return res.status(404).json({ message: 'Compagnie introuvable' });
    }
    const oldUrl = compagnie.logo_compagnie;
    const url = publicCompagnieMediaUrl(id, 'logo', req.file.filename);
    await deleteOldMediaFile(oldUrl);
    return res.status(200).json({ url, message: 'Logo enregistré' });
  } catch (error) {
    return next(error);
  }
};

const uploadCompagnieBanner = async (req, res, next) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    const gate = await assertCanManageCompagnieMedia(req, id);
    if (!gate.ok) {
      if (req.file) await unlinkQuiet(req.file.path);
      return res.status(gate.status).json({ message: gate.message });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'Fichier image requis (champ « image »)' });
    }
    const okMagic = await assertImageMagicBytes(req.file.path);
    if (!okMagic) {
      await unlinkQuiet(req.file.path);
      return res.status(400).json({ message: 'Fichier image invalide (signature)' });
    }
    const compagnie = await Compagnie.findByPk(id);
    if (!compagnie) {
      await unlinkQuiet(req.file.path);
      return res.status(404).json({ message: 'Compagnie introuvable' });
    }
    const oldUrl = compagnie.banner_compagnie;
    const url = publicCompagnieMediaUrl(id, 'banner', req.file.filename);
    await deleteOldMediaFile(oldUrl);
    return res.status(200).json({ url, message: 'Bannière enregistrée' });
  } catch (error) {
    return next(error);
  }
};

const uploadCompagnieGallery = async (req, res, next) => {
  try {
    const files = req.files;
    const id = Number.parseInt(req.params.id, 10);
    const gate = await assertCanManageCompagnieMedia(req, id);
    if (!gate.ok) {
      for (const f of files || []) await unlinkQuiet(f.path);
      return res.status(gate.status).json({ message: gate.message });
    }
    if (!files || files.length === 0) {
      return res.status(400).json({ message: 'Au moins une image requise (champ « image »)' });
    }
    const compagnie = await Compagnie.findByPk(id);
    if (!compagnie) {
      for (const f of files) await unlinkQuiet(f.path);
      return res.status(404).json({ message: 'Compagnie introuvable' });
    }
    for (const f of files) {
      const okMagic = await assertImageMagicBytes(f.path);
      if (!okMagic) {
        for (const g of files) await unlinkQuiet(g.path);
        return res.status(400).json({ message: 'Fichier image invalide (signature)' });
      }
    }
    const urls = files.map((f) => publicCompagnieMediaUrl(id, 'gallery', f.filename));
    return res.status(200).json({ urls, message: 'Images enregistrées' });
  } catch (error) {
    for (const g of req.files || []) await unlinkQuiet(g.path);
    return next(error);
  }
};

const getCompagnieProfileById = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      return res.status(400).json({ message: 'Identifiant invalide' });
    }

    const compagnie = await Compagnie.findByPk(id);
    if (!compagnie) {
      return res.status(404).json({ message: 'Compagnie introuvable' });
    }

    const [busList, avisList, politique, totalTrips, totalPassengers] = await Promise.all([
      Bus.findAll({
        where: { compagnie_id: id },
        order: [['id', 'ASC']],
      }),
      Avis.findAll({
        where: { compagnie_id: id },
        include: [{ model: User, as: 'user', attributes: ['id', 'nom', 'prenom'] }],
        order: [['createdAt', 'DESC']],
      }),
      Politique.findOne({ where: { compagnie_id: id } }),
      TrajetModele ? TrajetModele.count({ where: { compagnie_id: id } }) : 0,
      Trajet && Reservation
        ? Reservation.sum('nombre_places', {
            include: [
              {
                model: Trajet,
                as: 'trajet',
                required: true,
                include: [
                  {
                    model: TrajetModele,
                    as: 'trajetModele',
                    where: { compagnie_id: id },
                    required: true,
                  },
                ],
              },
            ],
          })
        : 0,
    ]);

    const totalReviews = avisList.length;
    const rating =
      totalReviews > 0
        ? Number(
            (
              avisList.reduce((s, a) => s + Number(a.etoiles || 0), 0) /
              totalReviews
            ).toFixed(1),
          )
        : 0;

    const fleetByType = {};
    for (const b of busList) {
      const type = normalizeFleetType(b.type, b.places);
      if (!fleetByType[type]) {
        fleetByType[type] = {
          type,
          count: 0,
          capacity: Number(b.places) || 0,
          amenities: [],
        };
      }
      fleetByType[type].count += 1;
      fleetByType[type].capacity = Math.max(fleetByType[type].capacity, Number(b.places) || 0);
      fleetByType[type].amenities = [
        ...new Set([...fleetByType[type].amenities, ...amenitiesFromBus(b)]),
      ];
    }

    const reviews = avisList.slice(0, 20).map((a) => ({
      id: a.id,
      user: a.user ? `${a.user.prenom} ${a.user.nom}`.trim() : 'Utilisateur',
      rating: Number(a.etoiles || 0),
      date: a.createdAt,
      comment: a.commentaire || '',
    }));

    const policies = {
      boarding: toArray(politique?.politique_embarquement ?? compagnie.politique_embarquement_compagnie),
      cancellation: toArray(politique?.politique_annulation ?? compagnie.politique_annulation_compagnie),
      luggage: toArray(politique?.politique_bagages ?? compagnie.politique_bagages_compagnie),
      payment: toArray(politique?.politique_paiement),
    };

    return res.status(200).json({
      id: compagnie.id,
      nom: compagnie.nom_compagnie,
      slogan: compagnie.slogan_compagnie,
      description: compagnie.description_compagnie,
      rating,
      totalReviews,
      banner: compagnie.banner_compagnie || '',
      logo: compagnie.logo_compagnie || '',
      gallery: toArray(compagnie.galeri_images_compagnie),
      date_fondation: compagnie.date_fondation_compagnie,
      nombre_employes: compagnie.nombre_employes_compagnie,
      stats: {
        totalTrips: String(totalTrips || 0),
        passengers: String(Number(totalPassengers || 0)),
      },
      fleet: Object.values(fleetByType),
      policies,
      reviews,
      contact: {
        phone: compagnie.telephone_compagnie || '',
        email: compagnie.email_compagnie || '',
        address: compagnie.adresse_compagnie || '',
        website: compagnie.site_web_compagnie || '',
      },
      meta: {
        createdAt: compagnie.createdAt,
        updatedAt: compagnie.updatedAt,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createCompagnie,
  updateCompagnie,
  getCompagnieById,
  getCompagnies,
  getCompagnieProfileById,
  uploadCompagnieLogo,
  uploadCompagnieBanner,
  uploadCompagnieGallery,
};
