'use strict';

const fs = require('fs');
const path = require('path');
const Sequelize = require('sequelize');
const process = require('process');
const basename = path.basename(__filename);
const env = process.env.NODE_ENV || 'development';
const config = require(__dirname + '/../config/config.js')[env];
const db = {};

let sequelize;
if (config.use_env_variable) {
  sequelize = new Sequelize(process.env[config.use_env_variable], config);
} else {
  sequelize = new Sequelize(config.database, config.username, config.password, config);
}

fs
  .readdirSync(__dirname)
  .filter(file => {
    return (
      file.indexOf('.') !== 0 &&
      file !== basename &&
      file.slice(-3) === '.js' &&
      file.indexOf('.test.js') === -1
    );
  })
  .forEach(file => {
    const model = require(path.join(__dirname, file))(sequelize, Sequelize.DataTypes);
    db[model.name] = model;
  });

Object.keys(db).forEach(modelName => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

// Associations principales
if (db.Compagnie && db.Avis) {
  db.Compagnie.hasMany(db.Avis, { foreignKey: 'compagnie_id', as: 'avis' });
  db.Avis.belongsTo(db.Compagnie, { foreignKey: 'compagnie_id', as: 'compagnie' });
}

if (db.User && db.Avis) {
  db.User.hasMany(db.Avis, { foreignKey: 'user_id', as: 'avis' });
  db.Avis.belongsTo(db.User, { foreignKey: 'user_id', as: 'user' });
}

if (db.Compagnie && db.Politique) {
  db.Compagnie.hasMany(db.Politique, { foreignKey: 'compagnie_id', as: 'politiques' });
  db.Politique.belongsTo(db.Compagnie, { foreignKey: 'compagnie_id', as: 'compagnie' });
}

if (db.Compagnie && db.Bus) {
  db.Compagnie.hasMany(db.Bus, { foreignKey: 'compagnie_id', as: 'bus' });
  db.Bus.belongsTo(db.Compagnie, { foreignKey: 'compagnie_id', as: 'compagnie' });
}

if (db.Compagnie && db.User) {
  db.Compagnie.hasMany(db.User, { foreignKey: 'compagnie_id', as: 'users' });
  db.User.belongsTo(db.Compagnie, { foreignKey: 'compagnie_id', as: 'compagnie' });
}

if (db.Compagnie && db.Colis) {
  db.Compagnie.hasMany(db.Colis, { foreignKey: 'compagnie_id', as: 'colis' });
  db.Colis.belongsTo(db.Compagnie, { foreignKey: 'compagnie_id', as: 'compagnie' });
}

if (db.User && db.Colis) {
  db.Colis.belongsTo(db.User, { foreignKey: 'expediteur_id', as: 'expediteur' });
  db.Colis.belongsTo(db.User, { foreignKey: 'destinataire_id', as: 'destinataire' });
  db.Colis.belongsTo(db.User, { foreignKey: 'agent_id', as: 'agent' });
  db.User.hasMany(db.Colis, { foreignKey: 'expediteur_id', as: 'colisEnvoyes' });
  db.User.hasMany(db.Colis, { foreignKey: 'destinataire_id', as: 'colisRecus' });
  db.User.hasMany(db.Colis, { foreignKey: 'agent_id', as: 'colisEnregistres' });
}

if (db.Colis && db.ColisTracking) {
  db.Colis.hasMany(db.ColisTracking, { foreignKey: 'colis_id', as: 'tracking' });
  db.ColisTracking.belongsTo(db.Colis, { foreignKey: 'colis_id', as: 'colis' });
}

if (db.Ville && db.TrajetModele) {
  db.TrajetModele.belongsTo(db.Ville, { foreignKey: 'ville_depart_id', as: 'villeDepart' });
  db.TrajetModele.belongsTo(db.Ville, { foreignKey: 'ville_arrivee_id', as: 'villeArrivee' });
  db.Ville.hasMany(db.TrajetModele, { foreignKey: 'ville_depart_id', as: 'trajetsDepart' });
  db.Ville.hasMany(db.TrajetModele, { foreignKey: 'ville_arrivee_id', as: 'trajetsArrivee' });
}

if (db.Compagnie && db.TrajetModele) {
  db.Compagnie.hasMany(db.TrajetModele, { foreignKey: 'compagnie_id', as: 'trajetModeles' });
  db.TrajetModele.belongsTo(db.Compagnie, { foreignKey: 'compagnie_id', as: 'compagnie' });
}

if (db.TrajetModele && db.TrajetPlanning) {
  db.TrajetModele.hasMany(db.TrajetPlanning, { foreignKey: 'trajet_modele_id', as: 'plannings' });
  db.TrajetPlanning.belongsTo(db.TrajetModele, { foreignKey: 'trajet_modele_id', as: 'trajetModele' });
}

if (db.TrajetPlanning && db.Bus && db.TrajetPlanningBus) {
  db.TrajetPlanning.hasMany(db.TrajetPlanningBus, {
    foreignKey: 'trajet_planning_id',
    as: 'busAffectations',
  });
  db.TrajetPlanningBus.belongsTo(db.TrajetPlanning, {
    foreignKey: 'trajet_planning_id',
    as: 'trajetPlanning',
  });
  db.Bus.hasMany(db.TrajetPlanningBus, { foreignKey: 'bus_id', as: 'planningAffectations' });
  db.TrajetPlanningBus.belongsTo(db.Bus, { foreignKey: 'bus_id', as: 'bus' });
}

if (db.TrajetPlanning && db.TrajetPlanningSlot) {
  db.TrajetPlanning.hasMany(db.TrajetPlanningSlot, {
    foreignKey: 'trajet_planning_id',
    as: 'slots',
  });
  db.TrajetPlanningSlot.belongsTo(db.TrajetPlanning, {
    foreignKey: 'trajet_planning_id',
    as: 'trajetPlanning',
  });
}

if (db.Bus && db.TrajetPlanningSlot) {
  db.Bus.hasMany(db.TrajetPlanningSlot, {
    foreignKey: 'bus_id',
    as: 'planningSlots',
  });
  db.TrajetPlanningSlot.belongsTo(db.Bus, {
    foreignKey: 'bus_id',
    as: 'bus',
  });
}

if (db.TrajetModele && db.TrajetException) {
  db.TrajetModele.hasMany(db.TrajetException, { foreignKey: 'trajet_modele_id', as: 'exceptions' });
  db.TrajetException.belongsTo(db.TrajetModele, { foreignKey: 'trajet_modele_id', as: 'trajetModele' });
}

if (db.TrajetModele && db.TrajetRegle) {
  db.TrajetModele.hasMany(db.TrajetRegle, { foreignKey: 'trajet_modele_id', as: 'regles' });
  db.TrajetRegle.belongsTo(db.TrajetModele, { foreignKey: 'trajet_modele_id', as: 'trajetModele' });
}

if (db.TrajetModele && db.Trajet) {
  db.TrajetModele.hasMany(db.Trajet, { foreignKey: 'trajet_modele_id', as: 'trajets' });
  db.Trajet.belongsTo(db.TrajetModele, { foreignKey: 'trajet_modele_id', as: 'trajetModele' });
}

if (db.TrajetPlanning && db.Trajet) {
  db.TrajetPlanning.hasMany(db.Trajet, { foreignKey: 'trajet_planning_id', as: 'trajets' });
  db.Trajet.belongsTo(db.TrajetPlanning, { foreignKey: 'trajet_planning_id', as: 'trajetPlanning' });
}

if (db.Bus && db.Trajet) {
  db.Bus.hasMany(db.Trajet, { foreignKey: 'bus_id', as: 'trajets' });
  db.Trajet.belongsTo(db.Bus, { foreignKey: 'bus_id', as: 'bus' });
}

if (db.User && db.Reservation) {
  db.User.hasMany(db.Reservation, { foreignKey: 'user_id', as: 'reservations' });
  db.Reservation.belongsTo(db.User, { foreignKey: 'user_id', as: 'user' });
}

if (db.Trajet && db.Reservation) {
  db.Trajet.hasMany(db.Reservation, { foreignKey: 'trajet_id', as: 'reservations' });
  db.Reservation.belongsTo(db.Trajet, { foreignKey: 'trajet_id', as: 'trajet' });
}

if (db.Reservation && db.Passager) {
  db.Reservation.hasMany(db.Passager, { foreignKey: 'reservation_id', as: 'passagers' });
  db.Passager.belongsTo(db.Reservation, { foreignKey: 'reservation_id', as: 'reservation' });
}

if (db.Reservation && db.Billet) {
  db.Reservation.hasOne(db.Billet, { foreignKey: 'reservation_id', as: 'billet' });
  db.Billet.belongsTo(db.Reservation, { foreignKey: 'reservation_id', as: 'reservation' });
}

if (db.Trajet && db.Billet) {
  db.Trajet.hasMany(db.Billet, { foreignKey: 'trajet_id', as: 'billets' });
  db.Billet.belongsTo(db.Trajet, { foreignKey: 'trajet_id', as: 'trajet' });
}

if (db.User && db.HistoriqueRecherche) {
  db.User.hasMany(db.HistoriqueRecherche, { foreignKey: 'user_id', as: 'historiqueRecherches' });
  db.HistoriqueRecherche.belongsTo(db.User, { foreignKey: 'user_id', as: 'user' });
}

if (db.HistoriqueRecherche && db.Ville) {
  db.HistoriqueRecherche.belongsTo(db.Ville, {
    foreignKey: 'ville_depart_id',
    as: 'villeDepart',
  });
  db.HistoriqueRecherche.belongsTo(db.Ville, {
    foreignKey: 'ville_arrivee_id',
    as: 'villeArrivee',
  });
  db.HistoriqueRecherche.belongsTo(db.Ville, {
    foreignKey: 'texte',
    targetKey: 'nom',
    as: 'ville',
    constraints: false,
  });
}

/* ——— Financier : comptes, commissions, ledger ——— */
if (db.Account && db.Wallet) {
  db.Account.hasOne(db.Wallet, { foreignKey: 'account_id', as: 'wallet' });
  db.Wallet.belongsTo(db.Account, { foreignKey: 'account_id', as: 'account' });
}

if (db.Compagnie && db.Commission) {
  db.Compagnie.hasMany(db.Commission, { foreignKey: 'compagnie_id', as: 'commissions' });
  db.Commission.belongsTo(db.Compagnie, { foreignKey: 'compagnie_id', as: 'compagnie' });
}

if (db.Trajet && db.Commission) {
  db.Trajet.hasMany(db.Commission, { foreignKey: 'trajet_id', as: 'commissions' });
  db.Commission.belongsTo(db.Trajet, { foreignKey: 'trajet_id', as: 'trajet' });
}

if (db.Wallet && db.FinancialTransaction) {
  db.Wallet.hasMany(db.FinancialTransaction, {
    foreignKey: 'source_wallet_id',
    as: 'transactionsSortantes',
  });
  db.Wallet.hasMany(db.FinancialTransaction, {
    foreignKey: 'destination_wallet_id',
    as: 'transactionsEntrantes',
  });
  db.FinancialTransaction.belongsTo(db.Wallet, {
    foreignKey: 'source_wallet_id',
    as: 'sourceWallet',
  });
  db.FinancialTransaction.belongsTo(db.Wallet, {
    foreignKey: 'destination_wallet_id',
    as: 'destinationWallet',
  });
}

if (db.FinancialTransaction && db.WalletTransaction) {
  db.FinancialTransaction.hasMany(db.WalletTransaction, {
    foreignKey: 'transaction_id',
    as: 'walletMouvements',
  });
  db.WalletTransaction.belongsTo(db.FinancialTransaction, {
    foreignKey: 'transaction_id',
    as: 'financialTransaction',
  });
}

if (db.Wallet && db.WalletTransaction) {
  db.Wallet.hasMany(db.WalletTransaction, { foreignKey: 'wallet_id', as: 'ledger' });
  db.WalletTransaction.belongsTo(db.Wallet, { foreignKey: 'wallet_id', as: 'wallet' });
}

if (db.Billet && db.FinancialTransaction) {
  db.Billet.hasMany(db.FinancialTransaction, { foreignKey: 'billet_id', as: 'financialTransactions' });
  db.FinancialTransaction.belongsTo(db.Billet, { foreignKey: 'billet_id', as: 'billet' });
}

if (db.Compagnie && db.FinancialTransaction) {
  db.Compagnie.hasMany(db.FinancialTransaction, {
    foreignKey: 'compagnie_id',
    as: 'financialTransactions',
  });
  db.FinancialTransaction.belongsTo(db.Compagnie, { foreignKey: 'compagnie_id', as: 'compagnie' });
}

if (db.User && db.FinancialTransaction) {
  db.User.hasMany(db.FinancialTransaction, { foreignKey: 'user_id', as: 'financialTransactions' });
  db.FinancialTransaction.belongsTo(db.User, { foreignKey: 'user_id', as: 'user' });
}

if (db.Compagnie && db.Payout) {
  db.Compagnie.hasMany(db.Payout, { foreignKey: 'compagnie_id', as: 'payouts' });
  db.Payout.belongsTo(db.Compagnie, { foreignKey: 'compagnie_id', as: 'compagnie' });
}

if (db.WalletTransaction && db.Payout) {
  db.WalletTransaction.hasMany(db.Payout, {
    foreignKey: 'wallet_transaction_id',
    as: 'payouts',
  });
  db.Payout.belongsTo(db.WalletTransaction, {
    foreignKey: 'wallet_transaction_id',
    as: 'walletLedgerEntry',
  });
}

if (db.RefundPolicy && db.RefundRule) {
  db.RefundPolicy.hasMany(db.RefundRule, { foreignKey: 'refund_policy_id', as: 'rules' });
  db.RefundRule.belongsTo(db.RefundPolicy, { foreignKey: 'refund_policy_id', as: 'policy' });
}

if (db.Compagnie && db.RefundPolicy) {
  db.Compagnie.hasMany(db.RefundPolicy, { foreignKey: 'compagnie_id', as: 'refundPolicies' });
  db.RefundPolicy.belongsTo(db.Compagnie, { foreignKey: 'compagnie_id', as: 'compagnie' });
}

if (db.Trajet && db.RefundPolicy) {
  db.Trajet.hasMany(db.RefundPolicy, { foreignKey: 'trajet_id', as: 'refundPolicies' });
  db.RefundPolicy.belongsTo(db.Trajet, { foreignKey: 'trajet_id', as: 'trajet' });
}

if (db.Billet && db.RefundRequest) {
  db.Billet.hasMany(db.RefundRequest, { foreignKey: 'billet_id', as: 'refundRequests' });
  db.RefundRequest.belongsTo(db.Billet, { foreignKey: 'billet_id', as: 'billet' });
}

if (db.User && db.RefundRequest) {
  db.User.hasMany(db.RefundRequest, { foreignKey: 'user_id', as: 'refundRequests' });
  db.User.hasMany(db.RefundRequest, { foreignKey: 'traite_par', as: 'refundRequestsTraitees' });
  db.RefundRequest.belongsTo(db.User, { foreignKey: 'user_id', as: 'user' });
  db.RefundRequest.belongsTo(db.User, { foreignKey: 'traite_par', as: 'traitePar' });
}

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;
