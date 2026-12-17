import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_mwt_connect_2026';

const { default: app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { env } = await import('../src/config/env.js');
const { ensureDefaultDomains, ensureInitialAdmin } = await import('../src/scripts/seed.js');
const { addDaysIST, toISTDateString } = await import('../src/utils/dateIST.js');

let mongoServer;

describe('Phase 10: Full End-to-End Business Lifecycle', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDB(mongoServer.getUri());
    const admin = await ensureInitialAdmin();
    await ensureDefaultDomains(admin._id);
  });

  afterAll(async () => {
    await disconnectDB();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('executes complete admin -> domain -> intern -> client -> multi-project -> payment -> adjustment -> notification -> dashboard -> report flow', async () => {
    // 1. Admin Login
    const loginRes = await request(app).post('/api/auth/login').send({
      email: env.SEED_ADMIN_EMAIL,
      password: env.SEED_ADMIN_PASSWORD,
    });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.data.token;
    const auth = { Authorization: `Bearer ${token}` };

    // 2. Create custom domain
    const domRes = await request(app)
      .post('/api/domains')
      .set(auth)
      .send({ name: 'Cloud & DevOps', description: 'CI/CD and cloud infrastructure' });
    expect(domRes.status).toBe(201);
    const customDomainId = domRes.body.data.domain.id;

    // 3. Register intern ending in 3 days (Expiring Soon)
    const now = new Date();
    const startPast = toISTDateString(addDaysIST(now, -20));
    const endIn3Days = toISTDateString(addDaysIST(now, 3));
    const endIn30Days = toISTDateString(addDaysIST(now, 30));

    const internRes = await request(app)
      .post('/api/interns')
      .set(auth)
      .send({
        studentName: 'Siddharth Rao',
        mobileNumber: '9876543210',
        email: 'siddharth@nit.edu',
        collegeName: 'NIT Surathkal',
        academicYear: 'Final Year',
        department: 'Computer Science',
        domain: customDomainId,
        city: 'Bengaluru',
        startDate: startPast,
        endDate: endIn3Days,
      });
    expect(internRes.status).toBe(201);
    expect(internRes.body.data.intern.status).toBe('Expiring Soon');

    // 4. Onboard Client + Initial Project
    const clientRes = await request(app)
      .post('/api/clients')
      .set(auth)
      .send({
        clientName: 'Meridian Logistics',
        contactNumber: '9811002200',
        email: 'projects@meridian.in',
        address: 'Bengaluru',
        initialProject: {
          projectTitle: 'Warehouse Tracker v1',
          projectDescription: 'Inventory tracking web app',
          startDate: startPast,
          expectedCompletionDate: endIn3Days,
          projectCost: 100000,
          amountPaid: 40000,
          status: 'In Progress',
        },
      });
    expect(clientRes.status).toBe(201);
    const clientId = clientRes.body.data.client.id;
    const project1Id = clientRes.body.data.client.projects[0].id;

    // 5. Add second project to same client
    const proj2Res = await request(app)
      .post('/api/projects')
      .set(auth)
      .send({
        client: clientId,
        projectTitle: 'Barcode Scanner App',
        projectDescription: 'Android warehouse scanner',
        startDate: toISTDateString(now),
        expectedCompletionDate: endIn30Days,
        projectCost: 50000,
        amountPaid: 10000,
        status: 'Planning',
      });
    expect(proj2Res.status).toBe(201);
    const project2Id = proj2Res.body.data.project.id;

    // 6. Adjust Project 1 cost + record remaining payment + mark Completed
    const adjRes = await request(app)
      .patch(`/api/projects/${project1Id}/adjust-cost`)
      .set(auth)
      .send({ newProjectCost: 120000, reason: 'Added ERP webhook sync' });
    expect(adjRes.status).toBe(200);
    expect(adjRes.body.data.project.pendingAmount).toBe(80000);

    const payRes = await request(app)
      .post(`/api/projects/${project1Id}/payments`)
      .set(auth)
      .send({ amount: 80000, paymentMethod: 'Bank Transfer', note: 'Final settlement' });
    expect(payRes.status).toBe(200);
    expect(payRes.body.data.project.pendingAmount).toBe(0);

    const statusRes = await request(app)
      .patch(`/api/projects/${project1Id}/status`)
      .set(auth)
      .send({ status: 'Completed' });
    expect(statusRes.status).toBe(200);

    // 7. Sync smart reminders -> picks up Expiring Soon intern + Completed project
    const syncRes = await request(app).post('/api/notifications/sync').set(auth);
    expect(syncRes.status).toBe(200);

    const notifRes = await request(app).get('/api/notifications').set(auth);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.data.unreadCount).toBeGreaterThanOrEqual(2);

    // 8. Verify live Dashboard overview
    const dashRes = await request(app).get('/api/dashboard/overview').set(auth);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.kpis).toEqual({
      totalInterns: 1,
      activeInterns: 1,
      completedInternships: 0,
      totalClients: 1,
      totalProjects: 2,
      activeProjects: 0, // proj1 Completed, proj2 Planning
      todaysNewInterns: 1,
      todaysNewClients: 1,
    });

    // 9. Verify Reports overview & pending payments
    const reportRes = await request(app).get('/api/reports/overview').set(auth);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.data.projectCostReport.totalProjectCost).toBe(170000);
    expect(reportRes.body.data.pendingPaymentReport.totalPendingAmount).toBe(40000);
    expect(reportRes.body.data.pendingPaymentReport.items[0].id).toBe(project2Id);

    // 10. Verify Activity Logs captured the entire lifecycle
    const logsRes = await request(app).get('/api/activity-logs?limit=50').set(auth);
    expect(logsRes.status).toBe(200);
    const actions = logsRes.body.data.logs.map((l) => l.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        'ADMIN_LOGIN',
        'DOMAIN_CREATED',
        'INTERN_CREATED',
        'CLIENT_CREATED',
        'PROJECT_CREATED',
        'PROJECT_COST_ADJUSTED',
        'PAYMENT_RECORDED',
        'PROJECT_STATUS_CHANGED',
      ])
    );
  });
});
