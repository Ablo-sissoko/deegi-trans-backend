'use strict';

async function generate(_req, res) {
  return res.status(501).json({ message: 'Facturation B2B non activée' });
}

async function generateCompany(_req, res) {
  return res.status(501).json({ message: 'Facturation B2B non activée' });
}

async function download(_req, res) {
  return res.status(501).json({ message: 'Facturation B2B non activée' });
}

async function list(_req, res) {
  return res.status(501).json({ message: 'Facturation B2B non activée' });
}

module.exports = {
  generate,
  generateCompany,
  download,
  list,
};
