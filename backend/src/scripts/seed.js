import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { startEmbeddedMongo, stopEmbeddedMongo } from '../config/embeddedMongo.js';
import { env } from '../config/env.js';
import { ensureDefaultDomains, ensureInitialAdmin } from '../services/bootstrap.service.js';

export { ensureDefaultDomains, ensureInitialAdmin };

async function runSeed() {
  try {
    try {
      await connectDB();
    } catch (error) {
      const canFallback =
        env.NODE_ENV === 'development' &&
        env.USE_EMBEDDED_MONGO !== 'false' &&
        /^mongodb:\/\/(127\.0\.0\.1|localhost)/i.test(env.MONGODB_URI) &&
        (error?.name === 'MongooseServerSelectionError' || String(error?.message).includes('ECONNREFUSED'));

      if (!canFallback) throw error;
      console.warn('[SEED] No local MongoDB on 27017. Seeding persistent embedded MongoDB (backend/.mongo-data)...');
      const uri = await startEmbeddedMongo();
      await connectDB(uri);
    }
    const admin = await ensureInitialAdmin();
    await ensureDefaultDomains(admin?._id || null);
    await disconnectDB();
    await stopEmbeddedMongo();
    process.exit(0);
  } catch (error) {
    console.error('[SEED] Failed:', error);
    await disconnectDB();
    await stopEmbeddedMongo();
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runSeed();
}
