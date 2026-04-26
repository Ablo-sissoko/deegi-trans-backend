const express = require('express');
const {
  createCompagnie,
  updateCompagnie,
  getCompagnieById,
  getCompagnies,
  getCompagnieProfileById,
  uploadCompagnieLogo,
  uploadCompagnieBanner,
  uploadCompagnieGallery,
} = require('../controllers/compagnieControllers');
const { getPlanningsByCompagnie } = require('../controllers/trajetPlanningControllers');
const { getTrajetsByModeleAndDate } = require('../controllers/trajetReelControllers');
const authMiddleware = require('../middleware/authMiddleware');
const {
  uploadLogoMiddleware,
  uploadBannerMiddleware,
  uploadGalleryMiddleware,
} = require('../middleware/compagnieMediaUpload');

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

router.get('/', getCompagnies);
router.get('/profile/:id', getCompagnieProfileById);
router.post('/modele/:trajetModeleId/date', getTrajetsByModeleAndDate);
router.get('/:compagnieId/plannings', getPlanningsByCompagnie);

router.post(
  '/:id/upload-logo',
  authMiddleware,
  runUpload(uploadLogoMiddleware, uploadCompagnieLogo),
);
router.post(
  '/:id/upload-banner',
  authMiddleware,
  runUpload(uploadBannerMiddleware, uploadCompagnieBanner),
);
router.post(
  '/:id/upload-gallery',
  authMiddleware,
  runUpload(uploadGalleryMiddleware, uploadCompagnieGallery),
);

router.get('/:id', getCompagnieById);
router.post('/', createCompagnie);
router.put('/:id', updateCompagnie);

module.exports = router;
