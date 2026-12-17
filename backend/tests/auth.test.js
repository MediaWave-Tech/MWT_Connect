import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_mwt_connect_2026';

const { default: app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { env } = await import('../src/config/env.js');
const { Admin } = await import('../src/models/Admin.js');
const { ActivityLog } = await import('../src/models/ActivityLog.js');
const { ensureInitialAdmin } = await import('../src/scripts/seed.js');

let mongoServer;

describe('Phase 1: Health Check & Admin Authentication API', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDB(mongoServer.getUri());
  });

  afterAll(async () => {
    await disconnectDB();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    await Admin.deleteMany({});
    await ActivityLog.deleteMany({});
    await ensureInitialAdmin();
  });

  it('GET /api/health returns connected status and Asia/Kolkata timezone', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database).toBe('connected');
    expect(res.body.data.timezone).toBe('Asia/Kolkata');
  });

  it('seeds only one initial admin idempotently and exposes no public register route', async () => {
    const secondRun = await ensureInitialAdmin();
    expect(secondRun).toBeNull();
    expect(await Admin.countDocuments()).toBe(1);

    const registerRes = await request(app).post('/api/auth/register').send({
      name: 'Intruder',
      email: 'intruder@example.com',
      password: 'Password123!',
    });
    expect(registerRes.status).toBe(404);
  });

  it('logs in with valid credentials, rejects invalid password, and protects /me', async () => {
    const unauthRes = await request(app).get('/api/auth/me');
    expect(unauthRes.status).toBe(401);

    const badRes = await request(app).post('/api/auth/login').send({
      email: env.SEED_ADMIN_EMAIL,
      password: 'WrongPassword123!',
    });
    expect(badRes.status).toBe(401);
    expect(badRes.body.success).toBe(false);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: env.SEED_ADMIN_EMAIL,
      password: env.SEED_ADMIN_PASSWORD,
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.token).toBeTypeOf('string');
    expect(loginRes.body.data.admin.email).toBe(env.SEED_ADMIN_EMAIL);
    expect(loginRes.body.data.admin.passwordHash).toBeUndefined();

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.data.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.admin.email).toBe(env.SEED_ADMIN_EMAIL);
  });

  it('changes password, invalidates older token, and allows login with new password', async () => {
    const loginRes = await request(app).post('/api/auth/login').send({
      email: env.SEED_ADMIN_EMAIL,
      password: env.SEED_ADMIN_PASSWORD,
    });
    const oldToken = loginRes.body.data.token;

    // Wait 1.1s so passwordChangedAt > oldToken.iat (JWT iat is in seconds)
    await new Promise((resolve) => setTimeout(resolve, 1100));

    const newPassword = 'NewSecure@MWT2026!';
    const changeRes = await request(app)
      .put('/api/auth/change-password')
      .set('Authorization', `Bearer ${oldToken}`)
      .send({
        currentPassword: env.SEED_ADMIN_PASSWORD,
        newPassword,
        confirmPassword: newPassword,
      });

    expect(changeRes.status).toBe(200);
    expect(changeRes.body.data.token).toBeTypeOf('string');

    const staleMeRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${oldToken}`);
    expect(staleMeRes.status).toBe(401);

    const newMeRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${changeRes.body.data.token}`);
    expect(newMeRes.status).toBe(200);

    const reloginRes = await request(app).post('/api/auth/login').send({
      email: env.SEED_ADMIN_EMAIL,
      password: newPassword,
    });
    expect(reloginRes.status).toBe(200);
  });

  it('logs out authenticated admin and records activity log', async () => {
    const loginRes = await request(app).post('/api/auth/login').send({
      email: env.SEED_ADMIN_EMAIL,
      password: env.SEED_ADMIN_PASSWORD,
    });

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${loginRes.body.data.token}`);
    expect(logoutRes.status).toBe(200);

    const logs = await ActivityLog.find({}).lean();
    expect(logs.map((l) => l.action)).toContain('ADMIN_LOGIN');
    expect(logs.map((l) => l.action)).toContain('ADMIN_LOGOUT');
  });
});
