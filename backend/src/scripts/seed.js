import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { startEmbeddedMongo, stopEmbeddedMongo } from '../config/embeddedMongo.js';
import { env } from '../config/env.js';
import { Admin } from '../models/Admin.js';
import { InternshipDomain } from '../models/InternshipDomain.js';

const DEFAULT_DOMAINS = [
  {
    name: 'Junior Software Engineer',
    slug: 'junior-software-engineer',
    description: 'Full-stack, frontend, backend, and software engineering internship track.',
    isActive: true,
  },
  {
    name: 'Digital Marketing',
    slug: 'digital-marketing',
    description: 'SEO, social media marketing, paid campaigns, and analytics internship track.',
    isActive: true,
  },
  {
    name: 'HR & Human Resources',
    slug: 'hr-human-resources',
    description: 'Talent acquisition, onboarding, employee engagement, and HR operations track.',
    isActive: true,
  },
];

export async function ensureInitialAdmin() {
  const existingCount = await Admin.countDocuments();
  if (existingCount > 0) {
    return null;
  }

  const passwordHash = await Admin.hashPassword(env.SEED_ADMIN_PASSWORD);
  const admin = await Admin.create({
    name: env.SEED_ADMIN_NAME,
    email: env.SEED_ADMIN_EMAIL.toLowerCase(),
    passwordHash,
    role: 'super_admin',
    isActive: true,
  });

  console.log(`[SEED] Initial admin created: ${admin.email}`);
  return admin;
}

export async function ensureDefaultDomains(adminId = null) {
  const existingCount = await InternshipDomain.countDocuments();
  if (existingCount > 0) {
    return [];
  }

  const created = await InternshipDomain.insertMany(
    DEFAULT_DOMAINS.map((domain) => ({
      ...domain,
      createdBy: adminId,
    }))
  );
  console.log(`[SEED] Seeded ${created.length} default internship domains`);
  return created;
}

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
