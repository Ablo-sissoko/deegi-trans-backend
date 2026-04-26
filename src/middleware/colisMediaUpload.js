const multer = require('multer');
const path = require('path');
const fs = require('fs');

const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED = /^image\/(jpeg|png|webp|gif)$/i;

const uploadsRoot = path.join(__dirname, '../../public/uploads/colis');

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const raw = req.query?.compagnie_id ?? req.body?.compagnie_id;
    const cid = Number.parseInt(raw, 10);
    if (Number.isNaN(cid) || cid < 1) {
      return cb(new Error('compagnie_id requis (query ?compagnie_id= ou champ formulaire)'));
    }
    const dir = path.join(uploadsRoot, String(cid));
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.jpg';
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 10)}${safeExt}`);
  },
});

const uploadColisPhotoMiddleware = multer({
  storage,
  limits: { fileSize: MAX_SIZE },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED.test(file.mimetype)) {
      return cb(new Error('Types acceptés : JPEG, PNG, WebP, GIF'));
    }
    cb(null, true);
  },
}).single('image');

module.exports = { uploadColisPhotoMiddleware };
