'use strict';

const financialReportService = require('../../services/finance/financialReportService');

async function revenue(req, res) {
  try {
    const data = await financialReportService.revenue(req.query);
    return res.json(data);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function commissions(req, res) {
  try {
    const data = await financialReportService.commissions(req.query);
    return res.json(data);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function refundLosses(req, res) {
  try {
    const data = await financialReportService.refundLosses(req.query);
    return res.json(data);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function profit(req, res) {
  try {
    const data = await financialReportService.profit(req.query);
    return res.json(data);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function dashboard(req, res) {
  try {
    const data = await financialReportService.dashboard(req.query);
    return res.json(data);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

async function exportReport(req, res) {
  try {
    const data = await financialReportService.exportReport(req.query);
    if (req.query.format === 'excel') {
      return res.status(501).json({ message: 'Export Excel à brancher (ex. exceljs)' });
    }
    return res.json(data);
  } catch (e) {
    return res.status(400).json({ message: e.message });
  }
}

module.exports = {
  revenue,
  commissions,
  refundLosses,
  profit,
  dashboard,
  exportReport,
};
