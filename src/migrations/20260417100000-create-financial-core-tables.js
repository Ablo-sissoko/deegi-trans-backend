'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('accounts', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      type: {
        type: Sequelize.ENUM('platform', 'compagnie', 'user'),
        allowNull: false,
      },
      /** 0 = compte plateforme système ; sinon users.id ou compagnies.id */
      owner_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('accounts', ['type', 'owner_id'], {
      name: 'uq_accounts_type_owner',
      unique: true,
    });

    await queryInterface.createTable('commissions', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      type: {
        type: Sequelize.ENUM('global', 'compagnie', 'trajet'),
        allowNull: false,
      },
      compagnie_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'compagnies', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      trajet_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'trajets', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      type_calcul: {
        type: Sequelize.ENUM('percentage', 'fixe', 'hybride'),
        allowNull: false,
      },
      pourcentage: {
        type: Sequelize.DECIMAL(5, 2),
        allowNull: true,
      },
      montant_fixe: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: true,
      },
      date_debut: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      date_fin: {
        type: Sequelize.DATEONLY,
        allowNull: true,
      },
      actif: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('commissions', ['type', 'trajet_id', 'actif', 'date_debut'], {
      name: 'idx_commissions_trajet_actif_debut',
    });
    await queryInterface.addIndex('commissions', ['type', 'compagnie_id', 'actif', 'date_debut'], {
      name: 'idx_commissions_compagnie_actif_debut',
    });
    await queryInterface.addIndex('commissions', ['type', 'actif', 'date_debut'], {
      name: 'idx_commissions_global_actif_debut',
    });

    await queryInterface.createTable('wallets', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      account_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'accounts', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      balance: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: false,
        defaultValue: 0,
      },
      devise: {
        type: Sequelize.STRING(10),
        allowNull: false,
        defaultValue: 'XOF',
      },
      statut: {
        type: Sequelize.ENUM('active', 'suspended'),
        allowNull: false,
        defaultValue: 'active',
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('wallets', ['account_id'], {
      name: 'uq_wallets_account',
      unique: true,
    });

    await queryInterface.createTable('transactions', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      type: {
        type: Sequelize.ENUM('paiement', 'commission', 'reversement', 'remboursement'),
        allowNull: false,
      },
      sens: {
        type: Sequelize.ENUM('in', 'out'),
        allowNull: false,
      },
      montant: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: false,
      },
      devise: {
        type: Sequelize.STRING(10),
        allowNull: false,
        defaultValue: 'XOF',
      },
      statut: {
        type: Sequelize.ENUM('pending', 'success', 'failed'),
        allowNull: false,
        defaultValue: 'pending',
      },
      reference_externe: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      reference_interne: {
        type: Sequelize.UUID,
        allowNull: true,
        unique: true,
      },
      idempotency_key: {
        type: Sequelize.STRING(191),
        allowNull: true,
        unique: true,
      },
      billet_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'billets', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      compagnie_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'compagnies', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      source_wallet_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'wallets', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      destination_wallet_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'wallets', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      metadata: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('transactions', ['billet_id'], {
      name: 'idx_transactions_billet',
    });
    await queryInterface.addIndex('transactions', ['statut', 'type'], {
      name: 'idx_transactions_statut_type',
    });

    await queryInterface.createTable('wallet_transactions', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      wallet_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'wallets', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      type: {
        type: Sequelize.ENUM('credit', 'debit'),
        allowNull: false,
      },
      montant: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: false,
      },
      balance_avant: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: false,
      },
      balance_apres: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: false,
      },
      transaction_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'transactions', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      description: {
        type: Sequelize.STRING(512),
        allowNull: true,
      },
      metadata: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('wallet_transactions', ['wallet_id', 'createdAt'], {
      name: 'idx_wallet_ledger_wallet_created',
    });
    await queryInterface.addIndex('wallet_transactions', ['transaction_id'], {
      name: 'idx_wallet_ledger_transaction',
    });

    await queryInterface.createTable('payouts', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      compagnie_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'compagnies', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      montant: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: false,
      },
      statut: {
        type: Sequelize.ENUM('pending', 'paid', 'failed'),
        allowNull: false,
        defaultValue: 'pending',
      },
      methode: {
        type: Sequelize.ENUM('mobile_money', 'bank', 'cash'),
        allowNull: false,
      },
      reference_paiement: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      date_paiement: {
        type: Sequelize.DATEONLY,
        allowNull: true,
      },
      wallet_transaction_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'wallet_transactions', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('payouts', ['compagnie_id', 'statut'], {
      name: 'idx_payouts_compagnie_statut',
    });

    await queryInterface.createTable('refund_policies', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      scope: {
        type: Sequelize.ENUM('global', 'compagnie', 'trajet'),
        allowNull: false,
      },
      compagnie_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'compagnies', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      trajet_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'trajets', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      type_remboursement: {
        type: Sequelize.ENUM('full', 'partial', 'progressive'),
        allowNull: false,
      },
      remboursement_commission: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      mode_traitement: {
        type: Sequelize.ENUM('auto', 'manuel'),
        allowNull: false,
        defaultValue: 'manuel',
      },
      frais_annulation: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: true,
        defaultValue: 0,
      },
      pourcentage_remboursement: {
        type: Sequelize.DECIMAL(5, 2),
        allowNull: true,
      },
      actif: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('refund_policies', ['scope', 'trajet_id', 'actif'], {
      name: 'idx_refund_policies_trajet',
    });
    await queryInterface.addIndex('refund_policies', ['scope', 'compagnie_id', 'actif'], {
      name: 'idx_refund_policies_compagnie',
    });
    await queryInterface.addIndex('refund_policies', ['scope', 'actif'], {
      name: 'idx_refund_policies_global',
    });

    await queryInterface.createTable('refund_rules', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      refund_policy_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'refund_policies', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      min_avant_depart: {
        type: Sequelize.INTEGER,
        allowNull: false,
        comment: 'Minutes avant départ (borne basse)',
      },
      max_avant_depart: {
        type: Sequelize.INTEGER,
        allowNull: false,
        comment: 'Minutes avant départ (borne haute)',
      },
      pourcentage_remboursement: {
        type: Sequelize.DECIMAL(5, 2),
        allowNull: false,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('refund_rules', ['refund_policy_id', 'min_avant_depart'], {
      name: 'idx_refund_rules_policy_min_desc',
    });

    await queryInterface.createTable('refund_requests', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      billet_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'billets', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      statut: {
        type: Sequelize.ENUM('pending', 'approved', 'rejected'),
        allowNull: false,
        defaultValue: 'pending',
      },
      montant_estime: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: true,
      },
      montant_final: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: true,
      },
      raison: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      traite_par: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      processed_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    await queryInterface.addIndex('refund_requests', ['billet_id', 'statut'], {
      name: 'idx_refund_requests_billet_statut',
    });

    await queryInterface.addColumn('billets', 'commission_appliquee', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
    });
    await queryInterface.addColumn('billets', 'montant_compagnie', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
    });
    await queryInterface.addColumn('billets', 'refund_policy_snapshot', {
      type: Sequelize.JSON,
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('billets', 'refund_policy_snapshot');
    await queryInterface.removeColumn('billets', 'montant_compagnie');
    await queryInterface.removeColumn('billets', 'commission_appliquee');

    await queryInterface.dropTable('refund_requests');
    await queryInterface.dropTable('refund_rules');
    await queryInterface.dropTable('refund_policies');
    await queryInterface.dropTable('payouts');
    await queryInterface.dropTable('wallet_transactions');
    await queryInterface.dropTable('transactions');
    await queryInterface.dropTable('wallets');
    await queryInterface.dropTable('commissions');
    await queryInterface.dropTable('accounts');
  },
};
