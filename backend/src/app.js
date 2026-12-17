import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import mongoose from 'mongoose';
import morgan from 'morgan';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { sanitizeRequest } from './middleware/sanitize.middleware.js';
import apiRoutes from './routes/index.js';
import { ensureDefaultDomains, ensureInitialAdmin } from './services/bootstrap.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.set('trust proxy', 1);

app.use(helmet());

const allowedOrigins = env.CORS_ORIGIN.split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      const normalizedOrigin = origin ? origin.replace(/\/+$/, '') : origin;
      if (!normalizedOrigin || allowedOrigins.includes('*') || allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
  })
);

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 5000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP. Please slow down.',
    code: 'RATE_LIMITED',
  },
});

let serverlessBootPromise = null;
async function ensureDatabaseReady() {
  if (mongoose.connection.readyState === 1) {
    return;
  }
  if (!serverlessBootPromise) {
    serverlessBootPromise = (async () => {
      await connectDB();
      const admin = await ensureInitialAdmin();
      await ensureDefaultDomains(admin?._id || null);
    })().catch((err) => {
      serverlessBootPromise = null;
      throw err;
    });
  }
  await serverlessBootPromise;
}

app.use('/api', apiLimiter);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(sanitizeRequest);

if (env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

app.use('/api', async (_req, _res, next) => {
  try {
    await ensureDatabaseReady();
    next();
  } catch (err) {
    next(err);
  }
});

app.use('/api', apiRoutes);

// Optional single-host production serving of frontend/dist
if (env.NODE_ENV === 'production' && env.SERVE_FRONTEND) {
  const frontendDist = path.resolve(__dirname, '../../frontend/dist');
  if (fs.existsSync(frontendDist)) {
    app.use(express.static(frontendDist));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }
} else {
  app.get('/', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'MWT Connect API',
      status: 'running',
      health: '/api/health',
    });
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
