const multer = require('multer');
const path = require('path');
const fs = require('fs');

const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED = /^image\/(jpeg|png|webp|gif)$/i;

/** Dossier disque aligné sur l’URL publique /uploads/compagnies/... */
const uploadsCompagniesRoot = path.join(__dirname, '../../public/uploads/compagnies');

function compagnieStorage(subdir) {
  return multer.diskStorage({
    destination: (req, _file, cb) => {
      const id = Number.parseInt(req.params.id, 10);
      const dir = path.join(uploadsCompagniesRoot, String(id), subdir);
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.jpg';
      cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 10)}${safeExt}`);
    },
  });
}

function makeMulter(subdir) {
  return multer({
    storage: compagnieStorage(subdir),
    limits: { fileSize: MAX_SIZE },
    fileFilter: (_req, file, cb) => {
      if (!ALLOWED.test(file.mimetype)) {
        return cb(new Error('Types acceptés : JPEG, PNG, WebP, GIF'));
      }
      cb(null, true);
    },
  });
}

module.exports = {
  uploadLogoMiddleware: makeMulter('logo').single('image'),
  uploadBannerMiddleware: makeMulter('banner').single('image'),
  /** Plusieurs fichiers, même nom de champ « image » (max 10) */
  uploadGalleryMiddleware: makeMulter('gallery').array('image', 10),
};
