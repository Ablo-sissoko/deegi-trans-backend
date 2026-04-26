const crypto = require('crypto');
const fs = require('fs/promises');
const { Colis, User, Compagnie, ColisTracking } = require('../models');
const { assertImageMagicBytes } = require('../utils/imageMagic');

const STATUTS_COLIS = new Set([
  'EN_ATTENTE',
  'RAMASSE',
  'EN_TRANSIT',
  'ARRIVE',
  'LIVRE',
  'ANNULE',
]);

function getDescription(statut) {
  switch (String(statut).toUpperCase()) {
    case 'EN_ATTENTE':
      return 'Colis enregistré';
    case 'RAMASSE':
      return 'Colis récupéré par l’agent';
    case 'EN_TRANSIT':
      return 'Colis en cours de transport';
    case 'ARRIVE':
      return 'Colis arrivé à destination';
    case 'LIVRE':
      return 'Colis livré avec succès';
    case 'ANNULE':
      return 'Colis annulé';
    default:
      return 'Mise à jour du colis';
  }
}

function numeroSuiviUnique() {
  return `COLIS-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
}

const createColis = async (req, res) => {
  try {
    const agentRow = await User.findByPk(req.user.id);
    if (!agentRow || String(agentRow.role).toUpperCase() !== 'AGENT') {
      return res.status(403).json({ message: 'Seul un agent peut enregistrer un colis' });
    }

    const {
      expediteur_id,
      destinataire_id,
      compagnie_id,
      nom_colis,
      description_colis,
      poids_colis,
      dimensions_colis,
      valeur_declaree_colis,
      date_livraison_colis,
      images_colis,
    } = req.body;

    const cid = Number(compagnie_id);
    if (!cid || Number.isNaN(cid)) {
      return res.status(400).json({ message: 'compagnie_id invalide' });
    }

    if (agentRow.compagnie_id == null || Number(agentRow.compagnie_id) !== cid) {
      return res.status(403).json({
        message: "L'agent doit appartenir à la compagnie du colis",
      });
    }

    const exId = Number(expediteur_id);
    const destId = Number(destinataire_id);
    if (!exId || !destId || Number.isNaN(exId) || Number.isNaN(destId)) {
      return res.status(400).json({ message: 'expediteur_id et destinataire_id invalides' });
    }
    if (exId === destId) {
      return res.status(400).json({
        message: "L'expéditeur et le destinataire doivent être distincts",
      });
    }

    const requiredStrings = [
      ['nom_colis', nom_colis],
      ['description_colis', description_colis],
      ['dimensions_colis', dimensions_colis],
    ];
    for (const [name, val] of requiredStrings) {
      if (val === undefined || val === null || String(val).trim() === '') {
        return res.status(400).json({ message: `Le champ ${name} est requis` });
      }
    }

    const poids = Number(poids_colis);
    const valeur = Number(valeur_declaree_colis);
    if (Number.isNaN(poids) || poids < 0) {
      return res.status(400).json({ message: 'poids_colis invalide' });
    }
    if (Number.isNaN(valeur) || valeur < 0) {
      return res.status(400).json({ message: 'valeur_declaree_colis invalide' });
    }
    if (!date_livraison_colis) {
      return res.status(400).json({ message: 'date_livraison_colis est requis' });
    }

    const compagnie = await Compagnie.findByPk(cid);
    if (!compagnie) {
      return res.status(404).json({ message: 'Compagnie introuvable' });
    }

    const expediteur = await User.findByPk(exId);
    const destinataire = await User.findByPk(destId);
    if (!expediteur || !destinataire) {
      return res.status(404).json({ message: 'Expéditeur ou destinataire introuvable' });
    }

    const imgs = Array.isArray(images_colis) ? images_colis : [];

    const colis = await Colis.create({
      expediteur_id: exId,
      destinataire_id: destId,
      compagnie_id: cid,
      agent_id: agentRow.id,
      nom_colis: String(nom_colis).trim(),
      description_colis: String(description_colis).trim(),
      poids_colis: poids,
      dimensions_colis: String(dimensions_colis).trim(),
      valeur_declaree_colis: valeur,
      Numero_suivi_colis: numeroSuiviUnique(),
      statut_colis: 'EN_ATTENTE',
      date_livraison_colis,
      images_colis: imgs,
    });

    await ColisTracking.create({
      colis_id: colis.id,
      statut: 'EN_ATTENTE',
      description: getDescription('EN_ATTENTE'),
      location: expediteur.adresse || 'Bamako',
    });

    return res.status(201).json({
      message: 'Colis enregistré avec succès',
      colis,
    });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Numéro de suivi en conflit, réessayez' });
    }
    return res.status(500).json({ message: error.message });
  }
};

const uploadColisPhoto = async (req, res, next) => {
  try {
    const agentRow = await User.findByPk(req.user.id);
    if (!agentRow || String(agentRow.role).toUpperCase() !== 'AGENT') {
      if (req.file) await fs.unlink(req.file.path).catch(() => {});
      return res.status(403).json({ message: 'Seul un agent peut envoyer une photo colis' });
    }
    const cid = Number(req.query.compagnie_id ?? req.body.compagnie_id);
    if (!cid || Number.isNaN(cid)) {
      if (req.file) await fs.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ message: 'compagnie_id requis (ex. ?compagnie_id=1)' });
    }
    if (agentRow.compagnie_id == null || Number(agentRow.compagnie_id) !== cid) {
      if (req.file) await fs.unlink(req.file.path).catch(() => {});
      return res.status(403).json({ message: 'Compagnie non autorisée pour cet agent' });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'Fichier image requis (champ « image »)' });
    }
    const okMagic = await assertImageMagicBytes(req.file.path);
    if (!okMagic) {
      await fs.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ message: 'Fichier image invalide (signature)' });
    }
    const rel = `/uploads/colis/${cid}/${req.file.filename}`;
    const origin = process.env.API_PUBLIC_ORIGIN
      ? String(process.env.API_PUBLIC_ORIGIN).replace(/\/+$/, '')
      : '';
    const url = origin ? `${origin}${rel}` : rel;
    return res.status(200).json({ url, message: 'Photo enregistrée' });
  } catch (error) {
    if (req.file) await fs.unlink(req.file.path).catch(() => {});
    return next(error);
  }
};

const getMesColis = async (req, res) => {
  try {
    const userId = req.user.id;
    const userAttrs = ['id', 'nom', 'prenom', 'email', 'numero_telephone', 'adresse'];
    const includeUsers = [
      {
        model: User,
        as: 'expediteur',
        attributes: userAttrs,
      },
      {
        model: User,
        as: 'destinataire',
        attributes: userAttrs,
      },
      {
        model: Compagnie,
        as: 'compagnie',
        attributes: ['id', 'nom_compagnie', 'logo_compagnie'],
      },
      {
        model: ColisTracking,
        as: 'tracking',
        attributes: ['statut', 'description', 'location', 'createdAt'],
        separate: true,
        order: [['createdAt', 'ASC']],
      },
    ];

    const [envoyes, recus] = await Promise.all([
      Colis.findAll({
        where: { expediteur_id: userId },
        include: includeUsers,
        order: [['createdAt', 'DESC']],
      }),
      Colis.findAll({
        where: { destinataire_id: userId },
        order: [['createdAt', 'DESC']],
        include: includeUsers,
      }),
    ]);

    return res.status(200).json({
      envoyes,
      recus,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

async function assertAgentOuAdminCompagnie(
  userId,
  compagnieIdCible,
  messageRefus = 'Seul un agent ou administrateur de cette compagnie peut accéder à ces colis',
) {
  const user = await User.findByPk(userId);
  if (!user) {
    return { ok: false, status: 401, message: 'Utilisateur introuvable' };
  }
  const role = String(user.role).toUpperCase();
  const uid = user.compagnie_id != null ? Number(user.compagnie_id) : null;
  const cid = Number(compagnieIdCible);
  if (Number.isNaN(cid)) {
    return { ok: false, status: 400, message: 'compagnie_id invalide' };
  }
  const peut =
    (role === 'AGENT' || role === 'ADMIN') &&
    uid != null &&
    !Number.isNaN(uid) &&
    uid === cid;
  if (!peut) {
    return {
      ok: false,
      status: 403,
      message: messageRefus,
    };
  }
  return { ok: true, user };
}

const getColisByCompagnie = async (req, res) => {
  try {
    const compagnieId = Number.parseInt(req.params.compagnie_id, 10);
    if (Number.isNaN(compagnieId)) {
      return res.status(400).json({ message: 'Identifiant de compagnie invalide' });
    }

    const gate = await assertAgentOuAdminCompagnie(req.user.id, compagnieId);
    if (!gate.ok) {
      return res.status(gate.status).json({ message: gate.message });
    }

    const userAttrs = ['id', 'nom', 'prenom', 'email', 'numero_telephone', 'adresse'];
    const includeUsers = [
      { model: User, as: 'expediteur', attributes: userAttrs },
      { model: User, as: 'destinataire', attributes: userAttrs },
      { model: User, as: 'agent', attributes: userAttrs },
      {
        model: Compagnie,
        as: 'compagnie',
        attributes: ['id', 'nom_compagnie', 'logo_compagnie'],
      },
      {
        model: ColisTracking,
        as: 'tracking',
        attributes: ['statut', 'description', 'location', 'createdAt'],
        separate: true,
        order: [['createdAt', 'ASC']],
      },
    ];

    const colis = await Colis.findAll({
      where: { compagnie_id: compagnieId },
      include: includeUsers,
      order: [['createdAt', 'DESC']],
    });

    return res.status(200).json({
      compagnie_id: compagnieId,
      count: colis.length,
      colis,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const updateStatutColisBulk = async (req, res) => {
  try {
    const { colis_ids: colisIdsBody, statut } = req.body;
    if (!Array.isArray(colisIdsBody) || colisIdsBody.length === 0) {
      return res.status(400).json({ message: 'colis_ids doit être un tableau non vide' });
    }

    const ids = [
      ...new Set(
        colisIdsBody
          .map((x) => Number(x))
          .filter((n) => !Number.isNaN(n) && n > 0),
      ),
    ];
    if (ids.length === 0) {
      return res.status(400).json({ message: 'Aucun identifiant colis valide' });
    }

    if (!statut || !STATUTS_COLIS.has(String(statut).toUpperCase())) {
      return res.status(400).json({
        message: `Statut invalide. Valeurs: ${[...STATUTS_COLIS].join(', ')}`,
      });
    }

    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(401).json({ message: 'Utilisateur introuvable' });
    }

    const role = String(user.role).toUpperCase();
    const uid = user.compagnie_id != null ? Number(user.compagnie_id) : null;
    if ((role !== 'AGENT' && role !== 'ADMIN') || uid == null || Number.isNaN(uid)) {
      return res.status(403).json({
        message: 'Seul un agent ou administrateur rattaché à une compagnie peut modifier les statuts',
      });
    }

    const colisList = await Colis.findAll({
      where: { id: ids, compagnie_id: uid },
    });

    if (colisList.length !== ids.length) {
      const found = new Set(colisList.map((c) => c.id));
      const invalid = ids.filter((i) => !found.has(i));
      return res.status(403).json({
        message:
          'Un ou plusieurs colis sont introuvables ou n’appartiennent pas à votre compagnie',
        invalid_ids: invalid,
      });
    }

    const nextStatut = String(statut).toUpperCase();
    const sequelize = Colis.sequelize;

    await sequelize.transaction(async (t) => {
      for (const colis of colisList) {
        await colis.update({ statut_colis: nextStatut }, { transaction: t });
        await ColisTracking.create(
          {
            colis_id: colis.id,
            statut: nextStatut,
            description: getDescription(nextStatut),
            location: 'Position actuelle',
          },
          { transaction: t },
        );
      }
    });

    const userAttrs = ['id', 'nom', 'prenom', 'email', 'numero_telephone', 'adresse'];
    const updated = await Colis.findAll({
      where: { id: ids },
      include: [
        { model: User, as: 'expediteur', attributes: userAttrs },
        { model: User, as: 'destinataire', attributes: userAttrs },
        { model: User, as: 'agent', attributes: userAttrs },
        {
          model: Compagnie,
          as: 'compagnie',
          attributes: ['id', 'nom_compagnie', 'logo_compagnie'],
        },
        {
          model: ColisTracking,
          as: 'tracking',
          attributes: ['statut', 'description', 'location', 'createdAt'],
          separate: true,
          order: [['createdAt', 'ASC']],
        },
      ],
      order: [['createdAt', 'DESC']],
    });

    return res.status(200).json({
      message: `${ids.length} colis mis à jour`,
      updated_count: ids.length,
      statut: nextStatut,
      colis: updated,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const updateStatutColis = async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      return res.status(400).json({ message: 'Identifiant invalide' });
    }

    const { statut } = req.body;
    if (!statut || !STATUTS_COLIS.has(String(statut).toUpperCase())) {
      return res.status(400).json({
        message: `Statut invalide. Valeurs: ${[...STATUTS_COLIS].join(', ')}`,
      });
    }

    const colis = await Colis.findByPk(id);
    if (!colis) {
      return res.status(404).json({ message: 'Colis introuvable' });
    }

    const gate = await assertAgentOuAdminCompagnie(
      req.user.id,
      colis.compagnie_id,
      'Seul un agent ou administrateur de cette compagnie peut modifier le statut',
    );
    if (!gate.ok) {
      return res.status(gate.status).json({ message: gate.message });
    }

    const nextStatut = String(statut).toUpperCase();
    await colis.update({ statut_colis: nextStatut });
    await ColisTracking.create({
      colis_id: colis.id,
      statut: nextStatut,
      description: getDescription(nextStatut),
      location: 'Position actuelle',
    });
    await colis.reload();

    return res.status(200).json({
      message: 'Statut mis à jour',
      colis,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createColis,
  uploadColisPhoto,
  getMesColis,
  getColisByCompagnie,
  updateStatutColisBulk,
  updateStatutColis,
};
