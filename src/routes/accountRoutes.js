'use strict';

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/requireRole');
const AccountController = require('../controllers/operational/AccountController');

const router = express.Router();
const ADMIN = ['ADMIN', 'superadmin'];

/** Compte + wallet de l’utilisateur connecté (client) */
router.get('/me', authMiddleware, AccountController.mine);

/** Création / obtention d’un compte (réservé admin) */
router.post('/', authMiddleware, requireRole(ADMIN), AccountController.create);

/** Liste des comptes (admin) */
router.get('/', authMiddleware, requireRole(ADMIN), AccountController.list);

/** Détail d’un compte (admin ou titulaire : user / compagnie) */
router.get('/:id', authMiddleware, AccountController.getOne);

/** Mise à jour (ex. statut wallet) — admin pour wallet_statut */
router.patch('/:id', authMiddleware, AccountController.update);

module.exports = router;
