const express = require('express');
const {
  createUser,
  loginUser,
  getMe,
  logoutUser,
  updateUser,
  getUsersByNumeroTelephone,
  registerSuperAdmin,
} = require('../controllers/usersControllers');
const { createAgent, getAgents, deleteAgent } = require('../controllers/agentsControllers');
const authMiddleware = require('../middleware/authMiddleware');
const superAdminRegisterSecret = require('../middleware/superAdminRegisterSecret');

const router = express.Router();


//enregistrement 
router.post('/register', createUser);

/** Bootstrap superadmin — header X-Superadmin-Register-Secret + SUPERADMIN_REGISTER_SECRET dans .env */
router.post('/register-superadmin', superAdminRegisterSecret, registerSuperAdmin);

//connexion
router.post('/login', loginUser);

//profil utilisateur
router.get('/me', authMiddleware, getMe);

//deconnexion
router.post('/logout', authMiddleware, logoutUser);

//mise à jour utilisateur
router.put('/update/:id', authMiddleware, updateUser);


//recuperation utilisateur par numero de telephone
router.get('/numero-telephone/:numero_telephone',  getUsersByNumeroTelephone);

// gestion des agents (ADMIN compagnie)
router.post('/agents', authMiddleware, createAgent);
router.get('/agents', authMiddleware, getAgents);
router.delete('/agents/:id', authMiddleware, deleteAgent);

module.exports = router;
