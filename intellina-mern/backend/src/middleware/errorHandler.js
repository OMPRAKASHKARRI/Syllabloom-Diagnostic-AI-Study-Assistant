const multer = require('multer');
const env = require('../config/env');
const logger = require('../utils/logger');

function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// Centralised error handler. Always responds exactly once (guards against double responses).
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  if (res.headersSent) {
    logger.error('Error after headers sent:', err);
    return req.socket?.destroy();
  }
  let status = err.status || 500;
  let message = err.expose ? err.message : 'Something went wrong on the server';

  if (err instanceof multer.MulterError) {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? `File is too large. Maximum size is ${env.MAX_UPLOAD_MB} MB.` : `Upload error: ${err.message}`;
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid identifier';
  } else if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors || {}).map((e) => e.message).join('; ') || 'Validation failed';
  } else if (err.code === 11000) {
    status = 409;
    message = 'A record with these details already exists';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Request body is not valid JSON';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Request body is too large';
  } else if (err.message === 'Not allowed by CORS') {
    status = 403;
    message = 'Origin not allowed';
  }

  if (status >= 500) logger.error(`${req.method} ${req.originalUrl} ->`, err);
  res.status(status).json({ success: false, message, ...(err.details && status < 500 ? { details: err.details } : {}) });
}

module.exports = { notFound, errorHandler };
