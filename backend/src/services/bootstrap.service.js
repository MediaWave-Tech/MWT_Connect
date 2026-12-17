import { Admin } from '../models/Admin.js';
import { InternshipDomain } from '../models/InternshipDomain.js';
import { env } from '../config/env.js';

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
