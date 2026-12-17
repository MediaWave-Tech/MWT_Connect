import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required').default('mongodb://127.0.0.1:27017/mwt_connect'),
  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET must be at least 16 characters')
    .default('mwt_connect_test_secret_key_2026'),
  JWT_EXPIRES_IN: z.string().default('8h'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  SERVE_FRONTEND: z
    .string()
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  USE_EMBEDDED_MONGO: z
    .string()
    .optional()
    .default('auto')
    .transform((v) => v.toLowerCase()),
  TZ: z.string().default('Asia/Kolkata'),
  SEED_ADMIN_NAME: z.string().default('MWT System Admin'),
  SEED_ADMIN_EMAIL: z.string().email().default('admin@mediawavetech.com'),
  SEED_ADMIN_PASSWORD: z.string().min(8).default('Admin@MWT2026!'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (
  parsed.data.NODE_ENV === 'production' &&
  parsed.data.JWT_SECRET.includes('change_in_production')
) {
  console.error('FATAL: Please configure a unique production JWT_SECRET before starting in production mode.');
  process.exit(1);
}

export const env = parsed.data;
