const { Bus, Compagnie, User } = require('../models');
const { safeJsonArray } = require('../utils/safeJsonArray');

function normalizeBusType(v, places = null) {
  const raw = String(v || '').trim().toUpperCase();
  if (raw === 'VIP') return 'VIP';
  if (raw === 'STANDARD' || raw === 'STANDART') return 'STANDARD';
  if (raw === 'AUTRE' || raw === 'OTHER') return 'AUTRE';

  if (Number.isInteger(places)) {
    return places <= 32 ? 'VIP' : 'STANDARD';
  }
  return 'STANDARD';
}

function toBool(v, defaultVal = false) {
  if (v === undefined || v === null) return defaultVal;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') {
    const s = v.toLowerCase().trim();
    if (s === 'true' || s === '1') return true;
    if (s === 'false' || s === '0') return false;
  }
  return Boolean(v);
}

async function assertStaffForCompagnie(req, compagnieId) {
  const user = await User.findByPk(req.user.id);
  if (!user) {
    return { ok: false, status: 401, message: 'Utilisateur introuvable' };
  }
  const role = String(user.role).toUpperCase();
  if (role !== 'ADMIN' && role !== 'AGENT') {
    return {
      ok: false,
      status: 403,
      message: 'Seuls les administrateurs et agents peuvent gérer les bus',
    };
  }
  if (user.compagnie_id == null || Number(user.compagnie_id) !== Number(compagnieId)) {
    return {
      ok: false,
      status: 403,
      message: 'Vous ne pouvez gérer que les bus de votre compagnie',
    };
  }
  return { ok: true, user };
}

const createBus = async (req, res) => {
  try {
    const {
      compagnie_id,
      nom_bus,
      numero_bus,
      places,
      type,
      climatisation,
      wifi,
      prise_electrique,
      caracteristiques_bus,
    } = req.body;

    const cid = Number(compagnie_id);
    if (!cid || Number.isNaN(cid)) {
      return res.status(400).json({ message: 'compagnie_id invalide' });
    }

    const staff = await assertStaffForCompagnie(req, cid);
    if (!staff.ok) {
      return res.status(staff.status).json({ message: staff.message });
    }

    if (!nom_bus || String(nom_bus).trim() === '') {
      return res.status(400).json({ message: 'nom_bus est requis' });
    }
    if (!numero_bus || String(numero_bus).trim() === '') {
      return res.status(400).json({ message: 'numero_bus est requis' });
    }

    const nPlaces = Number(places);
    if (Number.isNaN(nPlaces) || nPlaces < 1 || !Number.isInteger(nPlaces)) {
      return res.status(400).json({ message: 'places doit être un entier ≥ 1' });
    }

    const compagnie = await Compagnie.findByPk(cid);
    if (!compagnie) {
      return res.status(404).json({ message: 'Compagnie introuvable' });
    }

    const bus = await Bus.create({
      compagnie_id: cid,
      nom_bus: String(nom_bus).trim(),
      numero_bus: String(numero_bus).trim(),
      places: nPlaces,
      type: normalizeBusType(type, nPlaces),
      climatisation: toBool(climatisation, false),
      wifi: toBool(wifi, false),
      prise_electrique: toBool(prise_electrique, false),
      caracteristiques_bus: safeJsonArray(caracteristiques_bus),
    });

    return res.status(201).json({
      message: 'Bus enregistré avec succès',
      bus,
    });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Ce numéro de bus est déjà utilisé' });
    }
    return res.status(500).json({ message: error.message });
  }
};

const getBusById = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      return res.status(400).json({ message: 'Identifiant invalide' });
    }

    const bus = await Bus.findByPk(id);
    if (!bus) {
      return res.status(404).json({ message: 'Bus introuvable' });
    }

    return res.status(200).json({ bus });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const getBusesByCompagnie = async (req, res) => {
  try {
    const cid = Number.parseInt(req.params.compagnieId, 10);
    if (Number.isNaN(cid)) {
      return res.status(400).json({ message: 'Identifiant compagnie invalide' });
    }

    const compagnie = await Compagnie.findByPk(cid);
    if (!compagnie) {
      return res.status(404).json({ message: 'Compagnie introuvable' });
    }

    const liste = await Bus.findAll({
      where: { compagnie_id: cid },
      order: [['createdAt', 'DESC']],
    });

    return res.status(200).json({ buses: liste });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const getAllBuses = async (req, res) => {
  try {
    const raw = req.query.compagnie_id;
    const where = {};
    if (raw !== undefined && raw !== '') {
      const cid = Number(raw);
      if (Number.isNaN(cid)) {
        return res.status(400).json({ message: 'compagnie_id (query) invalide' });
      }
      where.compagnie_id = cid;
    }

    const liste = await Bus.findAll({
      where,
      order: [['createdAt', 'DESC']],
    });

    return res.status(200).json({ buses: liste });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const updateBus = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      return res.status(400).json({ message: 'Identifiant invalide' });
    }

    const bus = await Bus.findByPk(id);
    if (!bus) {
      return res.status(404).json({ message: 'Bus introuvable' });
    }

    const staff = await assertStaffForCompagnie(req, bus.compagnie_id);
    if (!staff.ok) {
      return res.status(staff.status).json({ message: staff.message });
    }

    const payload = {};

    if (Object.prototype.hasOwnProperty.call(req.body, 'nom_bus')) {
      const v = req.body.nom_bus;
      if (v === null || v === undefined || String(v).trim() === '') {
        return res.status(400).json({ message: 'nom_bus ne peut pas être vide' });
      }
      payload.nom_bus = String(v).trim();
    }

    if (Object.prototype.hasOwnProperty.call(req.body, 'numero_bus')) {
      const v = req.body.numero_bus;
      if (v === null || v === undefined || String(v).trim() === '') {
        return res.status(400).json({ message: 'numero_bus ne peut pas être vide' });
      }
      payload.numero_bus = String(v).trim();
    }

    if (Object.prototype.hasOwnProperty.call(req.body, 'places')) {
      const nPlaces = Number(req.body.places);
      if (Number.isNaN(nPlaces) || nPlaces < 1 || !Number.isInteger(nPlaces)) {
        return res.status(400).json({ message: 'places doit être un entier ≥ 1' });
      }
      payload.places = nPlaces;
    }

    if (Object.prototype.hasOwnProperty.call(req.body, 'type')) {
      payload.type = normalizeBusType(req.body.type, payload.places ?? bus.places);
    }

    if (Object.prototype.hasOwnProperty.call(req.body, 'climatisation')) {
      payload.climatisation = toBool(req.body.climatisation, false);
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'wifi')) {
      payload.wifi = toBool(req.body.wifi, false);
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'prise_electrique')) {
      payload.prise_electrique = toBool(req.body.prise_electrique, false);
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'caracteristiques_bus')) {
      if (!Array.isArray(req.body.caracteristiques_bus)) {
        return res.status(400).json({ message: 'caracteristiques_bus doit être un tableau' });
      }
      payload.caracteristiques_bus = safeJsonArray(req.body.caracteristiques_bus);
    }

    if (Object.keys(payload).length === 0) {
      return res.status(400).json({ message: 'Aucun champ à mettre à jour' });
    }

    await bus.update(payload);
    await bus.reload();

    return res.status(200).json({
      message: 'Bus mis à jour',
      bus,
    });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Ce numéro de bus est déjà utilisé' });
    }
    return res.status(500).json({ message: error.message });
  }
};

const deleteBus = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      return res.status(400).json({ message: 'Identifiant invalide' });
    }

    const bus = await Bus.findByPk(id);
    if (!bus) {
      return res.status(404).json({ message: 'Bus introuvable' });
    }

    const staff = await assertStaffForCompagnie(req, bus.compagnie_id);
    if (!staff.ok) {
      return res.status(staff.status).json({ message: staff.message });
    }

    await bus.destroy();

    return res.status(200).json({ message: 'Bus supprimé' });
  } catch (error) {
    if (error.name === 'SequelizeForeignKeyConstraintError') {
      return res.status(409).json({
        message: 'Impossible de supprimer ce bus : des enregistrements y sont liés',
      });
    }
    return res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createBus,
  getBusById,
  getBusesByCompagnie,
  getAllBuses,
  updateBus,
  deleteBus,
};
