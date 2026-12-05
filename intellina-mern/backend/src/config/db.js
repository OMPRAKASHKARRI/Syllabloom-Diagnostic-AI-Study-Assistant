const mongoose = require('mongoose');
const logger = require('../utils/logger');

mongoose.set('strictQuery', true);

let listenersAttached = false;

async function connectDB(uri) {
  if (!listenersAttached) {
    mongoose.connection.on('error', (e) => logger.error('MongoDB connection error:', e.message));
    mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));
    listenersAttached = true;
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  logger.info('MongoDB connected');
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
}

module.exports = { connectDB, disconnectDB };
