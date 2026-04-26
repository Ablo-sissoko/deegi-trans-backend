const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const {
  createColis,
  uploadColisPhoto,
  getMesColis,
  getColisByCompagnie,
  updateStatutColisBulk,
  updateStatutColis,
} = require('../controllers/colisControllers');
const { uploadColisPhotoMiddleware } = require('../middleware/colisMediaUpload');

const router = express.Router();

function runUpload(uploadMw, controller) {
  return (req, res, next) => {
    uploadMw(req, res, (err) => {
      if (err) {
        return res.status(400).json({ message: err.message || 'Fichier invalide' });
      }
      Promise.resolve(controller(req, res, next)).catch(next);
    });
  };
}

router.post(
  '/upload-photo',
  authMiddleware,
  runUpload(uploadColisPhotoMiddleware, uploadColisPhoto),
);

router.post('/', authMiddleware, createColis);
router.get('/mes-colis', authMiddleware, getMesColis);
router.get('/compagnie/:compagnie_id', authMiddleware, getColisByCompagnie);
router.patch('/statut/bulk', authMiddleware, updateStatutColisBulk);
router.put('/:id/statut', authMiddleware, updateStatutColis);

module.exports = router;
