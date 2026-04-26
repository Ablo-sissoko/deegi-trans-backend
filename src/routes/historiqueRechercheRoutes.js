'use strict';

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const {
  saveSearch,
  getSearchHistory,
  getRecentSearches,
  deleteHistoryItem,
  clearAllHistory,
  getSearchStats,
} = require('../controllers/historiqueRechercheController');

router.use(authMiddleware);

router.post('/save', saveSearch);
router.get('/history', getSearchHistory);
router.get('/recent', getRecentSearches);
router.get('/stats', getSearchStats);
router.delete('/clear/all', clearAllHistory);
router.delete('/:id', deleteHistoryItem);

module.exports = router;
