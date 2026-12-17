import mongoose from 'mongoose';
import { env } from './env.js';

function isLocalhostUri(uri) {
  return /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(uri);
}

export async function connectDB(uri = env.MONGODB_URI) {
  mongoose.set('strictQuery', true);
  const timeoutMs = env.NODE_ENV === 'development' && isLocalhostUri(uri) ? 3000 : 15000;
  const options = {
    autoIndex: true,
    serverSelectionTimeoutMS: timeoutMs,
  };

  // Ensure a clean dedicated database name if an Atlas URI has no path component
  if (env.NODE_ENV !== 'test' && /^mongodb(\+srv)?:\/\/[^/]+\/?(\?|$)/i.test(uri)) {
    options.dbName = 'mwt_connect';
  }

  const conn = await mongoose.connect(uri, options);
  return conn;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDBStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] || 'unknown';
}
