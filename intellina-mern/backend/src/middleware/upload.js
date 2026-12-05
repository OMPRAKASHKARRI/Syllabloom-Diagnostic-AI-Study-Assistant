const path = require('path');
const multer = require('multer');
const env = require('../config/env');
const AppError = require('../utils/AppError');

// Memory storage: the buffer is validated, then pushed to the configured storage provider.
// Nothing touches the (ephemeral) local disk on Render.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1, fields: 10 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!['.pdf', '.txt'].includes(ext)) return cb(new AppError(400, 'Only PDF and TXT files are supported'));
    cb(null, true);
  },
});

module.exports = upload.single('file');
