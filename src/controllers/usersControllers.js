const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { secret: JWT_SECRET, expiresIn: JWT_EXPIRES } = require('../config/jwt');

const createUser = async (req, res) => {
  try {
    const { nom, prenom, numero_telephone, mot_de_passe, email, adresse } = req.body;

    if (!nom || !prenom || !numero_telephone || !mot_de_passe) {
      return res
        .status(400)
        .json({ message: 'Tous les champs sont obligatoires' });
    }

    const existing = await User.findOne({
      where: { numero_telephone },
    });
    if (existing) {
      return res.status(409).json({ message: 'Ce numéro de téléphone est déjà utilisé' });
    }
    if (email) {
      const existingEmail = await User.findOne({
        where: { email },
      });
      if (existingEmail) {
        return res.status(409).json({ message: 'Cet email est déjà utilisé' });
      }
    }

    const hashed = await bcrypt.hash(mot_de_passe, 10);
   

    await User.create({
      nom,
      prenom,
      numero_telephone,
      email: email || null,
      adresse: adresse || null,
      mot_de_passe: hashed,
      role: 'client',
      compagnie_id: null,
    });

    return res.status(201).json({
      status: 201,
      msg: 'Utilisateur créé avec succès',
    });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Ce numéro de téléphone ou email est déjà utilisé' });
    }
    return res.status(500).json({ msg: error.message });
  }
};

const loginUser = async (req, res) => {

  try {
    const { numero_telephone, mot_de_passe } = req.body;

    if (!numero_telephone || !mot_de_passe) {
      return res.status(400).json({
        msg: 'Tous les champs sont obligatoires',
      });
    }

    const user = await User.findOne({ where: { numero_telephone } });
    if (!user) {
      return res.status(401).json({ message: 'Identifiants invalides' });
    }


    const isPasswordValid = await bcrypt.compare(mot_de_passe, user.mot_de_passe);
    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Mot de passe invalide' });
    }

    const token = jwt.sign(
      {
        sub: user.id,
        role: user.role,
        numero_telephone: user.numero_telephone,
        compagnie_id: user.compagnie_id,
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES },
    );

    return res.status(200).json({
      status: 200,
      msg: 'Connexion réussie',
     
      user: {
        id: user.id,
        nom: user.nom,
        prenom: user.prenom,
        numero_telephone: user.numero_telephone,
        email: user.email,
        adresse: user.adresse,
        role: user.role,
        compagnie_id: user.compagnie_id,
      },
      token,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const logoutUser = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.sub);
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur introuvable' });
        }
    user.token = null;
    await user.save();
    return res.status(200).json({ message: 'Déconnexion réussie' });
  }
  catch (error) {
    return res.status(500).json({ message: error.message });
  }
  return res.status(200).json({ message: 'Déconnexion réussie' });
};

const getMe = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.sub, {
      attributes: { exclude: ['mot_de_passe'] },
    });
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur introuvable' });
    }
    return res.status(200).json({ user });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { nom, prenom, numero_telephone, mot_de_passe, email, adresse } = req.body;
    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json({ message: 'Utilisateur introuvable' });
    }

    if (nom) {
      user.nom = nom;
    }
    if (prenom) {
      user.prenom = prenom;
    }
    if (numero_telephone) {
      const existing = await User.findOne({
        where: { numero_telephone },
      });
      if (existing && Number(existing.id) !== Number(user.id)) {
        return res.status(409).json({ message: 'Ce numéro de téléphone est déjà utilisé' });
      }
      user.numero_telephone = numero_telephone;
    }
    if (email != null) {
      if (email !== '') {
        const existingEmail = await User.findOne({
          where: { email },
        });
        if (existingEmail && Number(existingEmail.id) !== Number(user.id)) {
          return res.status(409).json({ message: 'Cet email est déjà utilisé' });
        }
      }
      user.email = email || null;
    }
    if (adresse != null) {
      user.adresse = adresse || null;
    }
    if (mot_de_passe) {
      user.mot_de_passe = await bcrypt.hash(mot_de_passe, 10);
    }
    await user.save();
    return res.status(200).json({ message: 'Utilisateur mis à jour avec succès' });
  }





  catch (error) {
    return res.status(500).json({ message: error.message });
  }
};


const getUsersByNumeroTelephone = async (req, res) => {
  try {
    const { numero_telephone } = req.params;
    const user = await User.findOne({ where: { numero_telephone } });
    return res.status(200).json({ user });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

/**
 * Crée un utilisateur avec le rôle `superadmin` (protégé par middleware secret).
 * Body : nom, prenom, numero_telephone, mot_de_passe [, email, adresse]
 */
const registerSuperAdmin = async (req, res) => {
  try {
    const { nom, prenom, numero_telephone, mot_de_passe, email, adresse } = req.body;

    if (!nom || !prenom || !numero_telephone || !mot_de_passe) {
      return res.status(400).json({
        message: 'nom, prenom, numero_telephone et mot_de_passe sont obligatoires',
      });
    }

    const existing = await User.findOne({ where: { numero_telephone } });
    if (existing) {
      return res.status(409).json({ message: 'Ce numéro de téléphone est déjà utilisé' });
    }
    if (email) {
      const existingEmail = await User.findOne({ where: { email } });
      if (existingEmail) {
        return res.status(409).json({ message: 'Cet email est déjà utilisé' });
      }
    }

    const hashed = await bcrypt.hash(mot_de_passe, 10);

    const user = await User.create({
      nom: String(nom).trim(),
      prenom: String(prenom).trim(),
      numero_telephone: String(numero_telephone).trim(),
      email: email ? String(email).trim() : null,
      adresse: adresse ? String(adresse).trim() : null,
      mot_de_passe: hashed,
      role: 'superadmin',
      compagnie_id: null,
    });

    const token = jwt.sign(
      {
        sub: user.id,
        role: user.role,
        numero_telephone: user.numero_telephone,
        compagnie_id: user.compagnie_id,
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES },
    );

    return res.status(201).json({
      status: 201,
      msg: 'Compte superadmin créé',
      user: {
        id: user.id,
        nom: user.nom,
        prenom: user.prenom,
        numero_telephone: user.numero_telephone,
        email: user.email,
        adresse: user.adresse,
        role: user.role,
        compagnie_id: user.compagnie_id,
      },
      token,
    });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Numéro ou email déjà utilisé' });
    }
    return res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createUser,
  loginUser,
  getMe,
  updateUser,
  logoutUser,
  getUsersByNumeroTelephone,
  registerSuperAdmin,
};
