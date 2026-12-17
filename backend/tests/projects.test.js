import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_mwt_connect_2026';

const { default: app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { env } = await import('../src/config/env.js');
const { Admin } = await import('../src/models/Admin.js');
const { Client } = await import('../src/models/Client.js');
const { Project } = await import('../src/models/Project.js');
const { Notification } = await import('../src/models/Notification.js');
const { ActivityLog } = await import('../src/models/ActivityLog.js');
const { ensureInitialAdmin } = await import('../src/scripts/seed.js');

let mongoServer;
let authToken;

describe('Phase 5: Project Management & Payment Tracking API', () => {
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
    await Promise.all([
      Admin.deleteMany({}),
      Client.deleteMany({}),
      Project.deleteMany({}),
      Notification.deleteMany({}),
      ActivityLog.deleteMany({}),
    ]);
    await ensureInitialAdmin();

    const loginRes = await request(app).post('/api/auth/login').send({
      email: env.SEED_ADMIN_EMAIL,
      password: env.SEED_ADMIN_PASSWORD,
    });
    authToken = loginRes.body.data.token;
  });

  it('supports multiple projects per client, payment recording, overpayment guard, and explicit cost adjustment', async () => {
    const clientRes = await request(app)
      .post('/api/clients')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        clientName: 'Horizon FinTech',
        contactNumber: '9820098200',
        email: 'ops@horizonfintech.in',
        address: 'Mumbai, MH',
      });
    const clientId = clientRes.body.data.client.id;

    // Create Project 1
    const proj1Res = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        client: clientId,
        projectTitle: 'KYC Onboarding Portal',
        projectDescription: 'Web portal with document verification',
        startDate: '2026-12-01',
        expectedCompletionDate: '2026-12-25',
        projectCost: 100000,
        amountPaid: 25000,
        status: 'In Progress',
      });
    expect(proj1Res.status).toBe(201);
    const project1 = proj1Res.body.data.project;
    expect(project1.pendingAmount).toBe(75000);
    expect(project1.durationDays).toBe(25);

    // Create Project 2 for same client
    const proj2Res = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        client: clientId,
        projectTitle: 'Mobile Companion App',
        projectDescription: 'iOS & Android app',
        startDate: '2026-12-10',
        expectedCompletionDate: '2027-01-15',
        projectCost: 80000,
        amountPaid: 0,
        status: 'Planning',
      });
    expect(proj2Res.status).toBe(201);

    // Record valid installment of 50000 on Project 1
    const payRes = await request(app)
      .post(`/api/projects/${project1.id}/payments`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        amount: 50000,
        paymentMethod: 'NEFT',
        note: 'Milestone 2 payment',
      });
    expect(payRes.status).toBe(200);
    expect(payRes.body.data.project.amountPaid).toBe(75000);
    expect(payRes.body.data.project.pendingAmount).toBe(25000);
    expect(payRes.body.data.project.paymentHistory).toHaveLength(2);

    // Attempt overpayment (30000 > 25000 pending) -> rejected
    const overpayRes = await request(app)
      .post(`/api/projects/${project1.id}/payments`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ amount: 30000 });
    expect(overpayRes.status).toBe(400);
    expect(overpayRes.body.code).toBe('PAYMENT_EXCEEDS_COST');

    // Attempt lowering cost below amountPaid (75000) -> rejected
    const badAdjust = await request(app)
      .patch(`/api/projects/${project1.id}/adjust-cost`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ newProjectCost: 50000, reason: 'Invalid discount' });
    expect(badAdjust.status).toBe(400);

    // Valid cost adjustment to 120000 -> pending becomes 45000
    const adjustRes = await request(app)
      .patch(`/api/projects/${project1.id}/adjust-cost`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        newProjectCost: 120000,
        reason: 'Added biometric verification module to scope',
      });
    expect(adjustRes.status).toBe(200);
    expect(adjustRes.body.data.project.projectCost).toBe(120000);
    expect(adjustRes.body.data.project.pendingAmount).toBe(45000);
    expect(adjustRes.body.data.project.costAdjustments).toHaveLength(1);

    // Now payment of 30000 succeeds
    const finalPayRes = await request(app)
      .post(`/api/projects/${project1.id}/payments`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ amount: 30000, note: 'Change-request installment' });
    expect(finalPayRes.status).toBe(200);
    expect(finalPayRes.body.data.project.pendingAmount).toBe(15000);

    // Transition status to Completed -> emits notification & sets actualCompletionDate
    const statusRes = await request(app)
      .patch(`/api/projects/${project1.id}/status`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ status: 'Completed', note: 'Delivered and signed off' });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.project.status).toBe('Completed');
    expect(statusRes.body.data.project.actualCompletionDate).toBeTruthy();

    const notifs = await Notification.find({ type: 'PROJECT_COMPLETED' }).lean();
    expect(notifs).toHaveLength(1);

    // Client profile reflects both projects
    const clientProfile = await request(app)
      .get(`/api/clients/${clientId}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(clientProfile.body.data.client.summary.totalProjects).toBe(2);
    expect(clientProfile.body.data.client.summary.totalProjectCost).toBe(200000);
  });
});
