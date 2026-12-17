import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { startEmbeddedMongo, stopEmbeddedMongo } from './config/embeddedMongo.js';
import { env } from './config/env.js';
import { startReminderJob, stopReminderJob } from './jobs/reminder.job.js';
import { ensureDefaultDomains, ensureInitialAdmin } from './services/bootstrap.service.js';

function isLocalhostUri(uri) {
  return /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(uri);
}

async function connectWithDevFallback() {
  if (env.NODE_ENV === 'development' && env.USE_EMBEDDED_MONGO === 'true') {
    const embeddedUri = await startEmbeddedMongo();
    await connectDB(embeddedUri);
    console.log('[DB] Connected to local persistent embedded MongoDB (backend/.mongo-data)');
    return;
  }

  try {
    await connectDB(env.MONGODB_URI);
    console.log('[DB] Connected to MongoDB');
  } catch (error) {
    const canFallback =
      env.NODE_ENV === 'development' &&
      env.USE_EMBEDDED_MONGO !== 'false' &&
      isLocalhostUri(env.MONGODB_URI) &&
      (error?.name === 'MongooseServerSelectionError' || String(error?.message).includes('ECONNREFUSED'));

    if (!canFallback) {
      throw error;
    }

    console.warn(
      '[DB] No local MongoDB server found at 127.0.0.1:27017. Starting persistent embedded MongoDB for development (backend/.mongo-data)...'
    );
    const embeddedUri = await startEmbeddedMongo();
    await connectDB(embeddedUri);
    console.log('[DB] Connected to local persistent embedded MongoDB');
  }
}

async function startServer() {
  try {
    await connectWithDevFallback();

    const admin = await ensureInitialAdmin();
    await ensureDefaultDomains(admin?._id || null);
    startReminderJob();

    const server = app.listen(env.PORT, '0.0.0.0', () => {
      console.log(`[API] MWT Connect server running on port ${env.PORT} (${env.NODE_ENV})`);
    });

    const shutdown = async (signal) => {
      console.log(`[SYS] Received ${signal}. Shutting down gracefully...`);
      stopReminderJob();
      server.close(async () => {
        await disconnectDB();
        await stopEmbeddedMongo();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('[BOOT] Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
