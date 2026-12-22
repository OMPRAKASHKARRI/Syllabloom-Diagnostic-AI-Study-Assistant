const env = require('./config/env');
const app = require('./app');
const { connectDB } = require('./config/db');
const { recoverInterruptedDocuments } = require('./services/document/processor');
const logger = require('./utils/logger');
const { initializeDemoWorkspace } = require('./services/demoWorkspace');

async function main() {
  await connectDB(env.MONGODB_URI);
  const recovered = await recoverInterruptedDocuments();
  if (recovered) logger.warn(`Marked ${recovered} interrupted document(s) as failed`);

  const server = app.listen(env.PORT, () => logger.info(`Syllabloom API listening on :${env.PORT} (${env.NODE_ENV})`));
  if (env.DEMO_WORKSPACE_ENABLED) {
    setImmediate(() => initializeDemoWorkspace().catch((error) => {
      logger.error('Demo workspace initialization failed; normal API service remains available:', error);
    }));
  }
  // Keep-alive must exceed the proxy's idle timeout (Render/most load balancers: 60s) or idle sockets get
  // reset mid-request, which surfaces as ECONNRESET on the client.
  server.keepAliveTimeout = 65 * 1000;
  server.headersTimeout = 66 * 1000;
  server.requestTimeout = 5 * 60 * 1000;

  const shutdown = (sig) => {
    logger.info(`${sig} received, shutting down`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

process.on('unhandledRejection', (reason) => logger.error('Unhandled rejection:', reason));
process.on('uncaughtException', (err) => { logger.error('Uncaught exception:', err); process.exit(1); });

main().catch((e) => { logger.error('Failed to start:', e.message); process.exit(1); });
