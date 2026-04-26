const { Avis, User, Compagnie } = require('../models');

const USER_ATTRIBUTES = { exclude: ['mot_de_passe'] };

const includeAvisRelations = [
  { model: User, as: 'user', attributes: USER_ATTRIBUTES },
];

const includeAvisWithCompagnie = [
  ...includeAvisRelations,
  { model: Compagnie, as: 'compagnie', attributes: ['id', 'nom_compagnie'] },
];

function parseEtoiles(v) {
  const n = Number(v);
  if (Number.isNaN(n) || n < 1 || n > 5 || !Number.isInteger(n)) {
    return null;
  }
  return n;
}

const createAvis = async (req, res) => {
  try {
    const userId = req.user.id;
    const { compagnie_id, etoiles, commentaire } = req.body;

    const cid = Number(compagnie_id);
    if (!cid || Number.isNaN(cid)) {
      return res.status(400).json({ message: 'compagnie_id invalide' });
    }

    const stars = parseEtoiles(etoiles ?? 5);
    if (stars === null) {
      return res.status(400).json({ message: 'etoiles doit être un entier entre 1 et 5' });
    }

    const compagnie = await Compagnie.findByPk(cid);
    if (!compagnie) {
      return res.status(404).json({ message: 'Compagnie introuvable' });
    }

    const existing = await Avis.findOne({
      where: { user_id: userId, compagnie_id: cid },
    });
    if (existing) {
      return res.status(409).json({
        message: 'Vous avez déjà laissé un avis pour cette compagnie (utilisez la modification)',
      });
    }

    const avis = await Avis.create({
      user_id: userId,
      compagnie_id: cid,
      etoiles: stars,
      commentaire:
        commentaire === undefined || commentaire === null
          ? null
          : String(commentaire).trim() || null,
    });

    const full = await Avis.findByPk(avis.id, { include: includeAvisRelations });

    return res.status(201).json({
      message: 'Avis enregistré avec succès',
      avis: full,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const getAvisByCompagnie = async (req, res) => {
  try {
    const cid = Number.parseInt(req.params.compagnieId, 10);
    if (Number.isNaN(cid)) {
      return res.status(400).json({ message: 'Identifiant compagnie invalide' });
    }

    const compagnie = await Compagnie.findByPk(cid);
    if (!compagnie) {
      return res.status(404).json({ message: 'Compagnie introuvable' });
    }

    const liste = await Avis.findAll({
      where: { compagnie_id: cid },
      include: includeAvisRelations,
      order: [['createdAt', 'DESC']],
    });

    return res.status(200).json({
      avis: liste,
      compagnie: {
        id: compagnie.id,
        nom_compagnie: compagnie.nom_compagnie,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const getAllAvis = async (req, res) => {
  try {
    const liste = await Avis.findAll({
      include: includeAvisWithCompagnie,
      order: [['createdAt', 'DESC']],
    });
    return res.status(200).json({ avis: liste });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const updateAvis = async (req, res) => {
  try {
    const userId = req.user.id;
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      return res.status(400).json({ message: 'Identifiant invalide' });
    }

    const avis = await Avis.findByPk(id);
    if (!avis) {
      return res.status(404).json({ message: 'Avis introuvable' });
    }

    if (Number(avis.user_id) !== Number(userId)) {
      return res.status(403).json({ message: 'Vous ne pouvez modifier que vos propres avis' });
    }

    const payload = {};
    if (Object.prototype.hasOwnProperty.call(req.body, 'etoiles')) {
      const stars = parseEtoiles(req.body.etoiles);
      if (stars === null) {
        return res.status(400).json({ message: 'etoiles doit être un entier entre 1 et 5' });
      }
      payload.etoiles = stars;
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'commentaire')) {
      const c = req.body.commentaire;
      payload.commentaire =
        c === undefined || c === null ? null : String(c).trim() || null;
    }

    if (Object.keys(payload).length === 0) {
      return res.status(400).json({ message: 'Aucun champ à mettre à jour (etoiles, commentaire)' });
    }

    await avis.update(payload);
    const full = await Avis.findByPk(avis.id, { include: includeAvisRelations });

    return res.status(200).json({
      message: 'Avis mis à jour',
      avis: full,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createAvis,
  getAvisByCompagnie,
  getAllAvis,
  updateAvis,
};
