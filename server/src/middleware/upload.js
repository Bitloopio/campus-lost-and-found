const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
const multer = require('multer');
const AppError = require('../utils/AppError');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const EXT_BY_TYPE = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  // A random name: never trust the uploaded file name, and make URLs unguessable.
  filename: (_req, file, cb) => {
    cb(null, crypto.randomBytes(16).toString('hex') + EXT_BY_TYPE[file.mimetype]);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (EXT_BY_TYPE[file.mimetype]) return cb(null, true);
    return cb(new AppError('Photo must be a JPG, PNG or WebP image', 400));
  },
});

// Accept one optional file in the form field "photo", and turn Multer's
// own errors (e.g. file too large) into our normal 400 response.
function optionalPhoto(req, res, next) {
  upload.single('photo')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      const message = err.code === 'LIMIT_FILE_SIZE' ? 'Photo must be 2 MB or smaller' : err.message;
      return next(new AppError(message, 400));
    }
    return next(err);
  });
}

// Public URL path for a saved file, or null when nothing was uploaded.
function photoPathOf(file) {
  return file ? `/uploads/${file.filename}` : null;
}

// Remove a file we saved, e.g. when validation fails after the upload.
function removeUploaded(file) {
  if (file) fs.promises.unlink(file.path).catch(() => {});
}

module.exports = { optionalPhoto, photoPathOf, removeUploaded, UPLOAD_DIR };
