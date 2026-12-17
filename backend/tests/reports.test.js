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
const { ensureDefaultDomains, ensureInitialAdmin } = await import('../src/scripts/seed.js');
const { addDaysIST, toISTDateString } = await import('../src/utils/dateIST.js');

let mongoServer;
let authToken;

describe('Phase 8: Reports, Analytics & Export API', () => {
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
    ]);

    const admin = await ensureInitialAdmin();
    await ensureDefaultDomains(admin._id);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: env.SEED_ADMIN_EMAIL,
      password: env.SEED_ADMIN_PASSWORD,
    });
    authToken = loginRes.body.data.token;
  });

  it('computes all 10 report metrics, applies IST date filters, and exports CSV/Excel', async () => {
    const domainsRes = await request(app)
      .get('/api/domains')
      .set('Authorization', `Bearer ${authToken}`);
    const jseId = domainsRes.body.data.domains.find((d) => d.name === 'Junior Software Engineer').id;

    const now = new Date();
    const todayStr = toISTDateString(now);
    const startPast = toISTDateString(addDaysIST(now, -20));
    const endPast = toISTDateString(addDaysIST(now, -2));
    const endFuture = toISTDateString(addDaysIST(now, 25));

    // Active intern + Completed intern
    await request(app)
      .post('/api/interns')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        studentName: 'Active Trainee',
        mobileNumber: '9800000101',
        email: 'active@mit.edu',
        collegeName: 'MIT Pune',
        academicYear: 'Final Year',
        department: 'CSE',
        domain: jseId,
        city: 'Pune',
        startDate: startPast,
        endDate: endFuture,
      });

    await request(app)
      .post('/api/interns')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        studentName: 'Completed Trainee',
        mobileNumber: '9800000102',
        email: 'done@coep.edu',
        collegeName: 'COEP Pune',
        academicYear: 'Graduate',
        department: 'IT',
        domain: jseId,
        city: 'Pune',
        startDate: startPast,
        endDate: endPast,
      });

    await request(app)
      .post('/api/clients')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        clientName: 'Metrics Corp',
        contactNumber: '9911223344',
        email: 'finance@metrics.in',
        address: 'Pune',
        initialProject: {
          projectTitle: 'Analytics Suite',
          projectDescription: 'BI dashboards',
          startDate: todayStr,
          expectedCompletionDate: endFuture,
          projectCost: 180000,
          amountPaid: 100000,
          status: 'In Progress',
        },
      });

    const overviewRes = await request(app)
      .get('/api/reports/overview')
      .query({ from: startPast, to: endFuture })
      .set('Authorization', `Bearer ${authToken}`);

    expect(overviewRes.status).toBe(200);
    const { data } = overviewRes.body;
    expect(data.internshipSummary.totalRegistrations).toBe(2);
    expect(data.internshipSummary.active).toBe(1);
    expect(data.internshipSummary.completed).toBe(1);
    expect(data.collegeWiseRegistrations).toHaveLength(2);
    expect(data.monthlyInternshipStats).toHaveLength(1);
    expect(data.clientRegistrationStats.totalClients).toBe(1);
    expect(data.projectCostReport.totalProjectCost).toBe(180000);
    expect(data.pendingPaymentReport.totalPendingProjects).toBe(1);
    expect(data.pendingPaymentReport.totalPendingAmount).toBe(80000);

    // Export pending-payments CSV
    const csvRes = await request(app)
      .get('/api/reports/export?type=pending-payments&format=csv')
      .set('Authorization', `Bearer ${authToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('Analytics Suite');
    expect(csvRes.text).toContain('80000');

    // Export colleges Excel
    const xlsRes = await request(app)
      .get('/api/reports/export?type=colleges&format=excel')
      .set('Authorization', `Bearer ${authToken}`);
    expect(xlsRes.status).toBe(200);
    expect(xlsRes.headers['content-type']).toContain('application/vnd.ms-excel');
    expect(xlsRes.text).toContain('MIT Pune');
  });
});
