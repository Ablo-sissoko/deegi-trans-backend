const bcrypt = require('bcryptjs');
const { User } = require('../models');

async function loadAdmin(req) {
  const row = await User.findByPk(req.user.id);
  if (!row || String(row.role).toUpperCase() !== 'ADMIN') {
    return null;
  }
  return row;
}

const createAgent = async (req, res) => {
  try {
    const admin = await loadAdmin(req);
    if (!admin) {
      return res.status(403).json({
        message: 'Seul un admin peut créer un agent',
      });
    }

    if (admin.compagnie_id == null) {
      return res.status(403).json({
        message: 'Aucune compagnie associée à votre compte administrateur',
      });
    }

    const { nom, prenom, numero_telephone, mot_de_passe } = req.body;

    if (!nom || !prenom || !numero_telephone || !mot_de_passe) {
      return res.status(400).json({
        message: 'Tous les champs sont requis',
      });
    }

    const tel = String(numero_telephone).trim();
    const exist = await User.findOne({ where: { numero_telephone: tel } });
    if (exist) {
      return res.status(409).json({
        message: 'Ce numéro existe déjà',
      });
    }

    const hashed = await bcrypt.hash(String(mot_de_passe), 10);

    const agent = await User.create({
      nom: String(nom).trim(),
      prenom: String(prenom).trim(),
      numero_telephone: tel,
      mot_de_passe: hashed,
      role: 'AGENT',
      compagnie_id: admin.compagnie_id,
    });

    const plain = agent.get({ plain: true });
    delete plain.mot_de_passe;

    return res.status(201).json({
      message: 'Agent créé avec succès',
      agent: plain,
    });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Ce numéro existe déjà' });
    }
    return res.status(500).json({ message: error.message });
  }
};

const getAgents = async (req, res) => {
  try {
    const admin = await loadAdmin(req);
    if (!admin) {
      return res.status(403).json({
        message: 'Accès refusé',
      });
    }

    if (admin.compagnie_id == null) {
      return res.status(403).json({
        message: 'Aucune compagnie associée à votre compte administrateur',
      });
    }

    const agents = await User.findAll({
      where: {
        role: 'AGENT',
        compagnie_id: admin.compagnie_id,
      },
      attributes: { exclude: ['mot_de_passe'] },
      order: [['createdAt', 'DESC']],
    });

    return res.status(200).json({ agents });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const deleteAgent = async (req, res) => {
  try {
    const admin = await loadAdmin(req);
    if (!admin) {
      return res.status(403).json({ message: 'Accès refusé' });
    }

    if (admin.compagnie_id == null) {
      return res.status(403).json({
        message: 'Aucune compagnie associée à votre compte administrateur',
      });
    }

    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      return res.status(400).json({ message: 'Identifiant invalide' });
    }

    const agent = await User.findByPk(id);
    if (!agent || String(agent.role).toUpperCase() !== 'AGENT') {
      return res.status(404).json({ message: 'Agent introuvable' });
    }

    if (Number(agent.compagnie_id) !== Number(admin.compagnie_id)) {
      return res.status(403).json({
        message: 'Vous ne pouvez pas supprimer cet agent',
      });
    }

    await agent.destroy();

    return res.status(200).json({
      message: 'Agent supprimé',
    });
  } catch (error) {
    if (error.name === 'SequelizeForeignKeyConstraintError') {
      return res.status(409).json({
        message:
          'Impossible de supprimer cet agent : des colis ou autres enregistrements y sont liés',
      });
    }
    return res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createAgent,
  getAgents,
  deleteAgent,
};
