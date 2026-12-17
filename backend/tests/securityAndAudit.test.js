import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_mwt_connect_2026';

const { default: app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { env } = await import('../src/config/env.js');
const { Admin } = await import('../src/models/Admin.js');
const { InternshipDomain } = await import('../src/models/InternshipDomain.js');
const { Intern } = await import('../src/models/Intern.js');
const { Client } = await import('../src/models/Client.js');
const { Project } = await import('../src/models/Project.js');
const { ActivityLog } = await import('../src/models/ActivityLog.js');
const { ensureDefaultDomains, ensureInitialAdmin } = await import('../src/scripts/seed.js');

let mongoServer;
let authToken;

describe('Phase 9: Activity Logs, Security Headers & Input Validation', () => {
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
      InternshipDomain.deleteMany({}),
      Intern.deleteMany({}),
      Client.deleteMany({}),
      Project.deleteMany({}),
      ActivityLog.deleteMany({}),
    ]);

    const admin = await ensureInitialAdmin();
    await ensureDefaultDomains(admin._id);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: env.SEED_ADMIN_EMAIL,
      password: env.SEED_ADMIN_PASSWORD,
    });
    authToken = loginRes.body.data.token;
  });

  it('includes Helmet security headers, rejects malformed ObjectIds, and blocks NoSQL operator injection', async () => {
    const healthRes = await request(app).get('/api/health');
    expect(healthRes.headers['x-content-type-options']).toBe('nosniff');

    // NoSQL operator injection attempt on login
    const nosqlLogin = await request(app).post('/api/auth/login').send({
      email: { $ne: null },
      password: { $ne: null },
    });
    expect(nosqlLogin.status).toBe(400);

    // Malformed ObjectId on resource endpoints
    const badIntern = await request(app)
      .get('/api/interns/not-a-valid-id')
      .set('Authorization', `Bearer ${authToken}`);
    expect(badIntern.status).toBe(400);
    expect(badIntern.body.code).toBe('INVALID_IDENTIFIER');

    const badProject = await request(app)
      .post('/api/projects/12345/payments')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ amount: 500 });
    expect(badProject.status).toBe(400);
    expect(badProject.body.code).toBe('INVALID_IDENTIFIER');

    // Invalid report date range (to < from)
    const badReportRange = await request(app)
      .get('/api/reports/overview?from=2026-12-20&to=2026-12-01')
      .set('Authorization', `Bearer ${authToken}`);
    expect(badReportRange.status).toBe(400);
  });

  it('records comprehensive audit trail and supports filtering on /api/activity-logs', async () => {
    const domainsRes = await request(app)
      .get('/api/domains')
      .set('Authorization', `Bearer ${authToken}`);
    const jseId = domainsRes.body.data.domains[0].id;

    await request(app)
      .post('/api/interns')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        studentName: 'Audit Intern',
        mobileNumber: '9800112233',
        email: 'audit@edu.in',
        collegeName: 'MIT',
        academicYear: 'Final Year',
        department: 'CSE',
        domain: jseId,
        city: 'Pune',
        startDate: '2026-12-01',
        endDate: '2026-12-30',
      });

    const clientRes = await request(app)
      .post('/api/clients')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        clientName: 'Audit Client',
        contactNumber: '9800445566',
        email: 'audit@client.in',
        address: 'Pune',
        initialProject: {
          projectTitle: 'Audit Project',
          projectDescription: 'Security audit project',
          startDate: '2026-12-01',
          expectedCompletionDate: '2026-12-30',
          projectCost: 60000,
          amountPaid: 20000,
          status: 'Planning',
        },
      });
    const projectId = clientRes.body.data.client.projects[0].id;

    await request(app)
      .post(`/api/projects/${projectId}/payments`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ amount: 15000, note: 'Milestone 1' });

    await request(app)
      .patch(`/api/projects/${projectId}/status`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ status: 'In Progress' });

    const allLogs = await request(app)
      .get('/api/activity-logs?limit=50')
      .set('Authorization', `Bearer ${authToken}`);
    expect(allLogs.status).toBe(200);
    const actions = allLogs.body.data.logs.map((l) => l.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        'ADMIN_LOGIN',
        'INTERN_CREATED',
        'CLIENT_CREATED',
        'PROJECT_CREATED',
        'PAYMENT_RECORDED',
        'PROJECT_STATUS_CHANGED',
      ])
    );

    const filteredLogs = await request(app)
      .get('/api/activity-logs?entityType=Project&action=PAYMENT_RECORDED')
      .set('Authorization', `Bearer ${authToken}`);
    expect(filteredLogs.status).toBe(200);
    expect(filteredLogs.body.data.logs).toHaveLength(1);
    expect(filteredLogs.body.data.logs[0].action).toBe('PAYMENT_RECORDED');
  });
});
