const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const env = require('./config/env');
const routes = require('./routes');
const { globalLimiter } = require('./middleware/rateLimiters');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
app.set('trust proxy', 1); // Render terminates TLS behind a proxy; needed for correct client IPs in rate limiting
app.disable('x-powered-by');

app.use(helmet());
app.use(
  cors({
    origin(origin, cb) {
      // Allow same-origin / curl (no Origin header) and anything on the allowlist.
      if (!origin || env.clientOrigins.includes(origin.replace(/\/$/, ''))) return cb(null, true);
      cb(new Error('Not allowed by CORS'));
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.get('/health', (_req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({ status: dbUp ? 'ok' : 'degraded', db: dbUp ? 'connected' : 'disconnected', uptime: Math.round(process.uptime()) });
});

app.use(globalLimiter);
app.use(express.json({ limit: '1mb' })); // multipart bodies are handled by multer on the upload route only
app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
