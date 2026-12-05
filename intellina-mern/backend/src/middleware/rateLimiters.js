const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const make = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit: env.isTest ? 10000 : limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message },
  });

module.exports = {
  globalLimiter: make(15 * 60 * 1000, 600, 'Too many requests. Please slow down.'),
  authLimiter: make(15 * 60 * 1000, 30, 'Too many authentication attempts. Try again in a few minutes.'),
  aiLimiter: make(60 * 1000, 20, 'Too many AI requests. Please wait a moment.'),
  uploadLimiter: make(60 * 1000, 20, 'Too many uploads. Please wait a moment.'),
};
