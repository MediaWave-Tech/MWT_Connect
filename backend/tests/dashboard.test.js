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
const { Notification } = await import('../src/models/Notification.js');
const { ActivityLog } = await import('../src/models/ActivityLog.js');
const { ensureInitialAdmin } = await import('../src/scripts/seed.js');
const { addDaysIST, startOfDayIST } = await import('../src/utils/dateIST.js');

let mongoServer;
let authToken;
let adminDoc;

describe('Phase 2: Dashboard Overview API (Asia/Kolkata)', () => {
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
      Notification.deleteMany({}),
      ActivityLog.deleteMany({}),
    ]);

    adminDoc = await ensureInitialAdmin();
    const loginRes = await request(app).post('/api/auth/login').send({
      email: env.SEED_ADMIN_EMAIL,
      password: env.SEED_ADMIN_PASSWORD,
    });
    authToken = loginRes.body.data.token;
  });

  it('rejects unauthenticated requests to /api/dashboard/overview', async () => {
    const res = await request(app).get('/api/dashboard/overview');
    expect(res.status).toBe(401);
  });

  it('computes all 8 KPIs, charts, reminders, and activity from MongoDB records in IST', async () => {
    const now = new Date();
    const todayStart = startOfDayIST(now);

    const jseDomain = await InternshipDomain.create({
      name: 'Junior Software Engineer',
      slug: 'junior-software-engineer',
      isActive: true,
      createdBy: adminDoc._id,
    });
    const dmDomain = await InternshipDomain.create({
      name: 'Digital Marketing',
      slug: 'digital-marketing',
      isActive: true,
      createdBy: adminDoc._id,
    });

    // 1) Active intern registered today (ends in 20 days)
    await Intern.create({
      internCode: 'MWT-INT-2026-0001',
      studentName: 'Aarav Sharma',
      mobileNumber: '9876543210',
      email: 'aarav@example.com',
      collegeName: 'MIT Pune',
      academicYear: 'Final Year',
      department: 'Computer Science',
      domain: jseDomain._id,
      city: 'Pune',
      startDate: addDaysIST(todayStart, -5),
      endDate: addDaysIST(todayStart, 20),
      durationDays: 26,
      registrationDate: now,
      status: 'Active',
      createdBy: adminDoc._id,
    });

    // 2) Expiring soon intern registered 2 days ago (ends in 3 days)
    await Intern.create({
      internCode: 'MWT-INT-2026-0002',
      studentName: 'Priya Nair',
      mobileNumber: '9876543211',
      email: 'priya@example.com',
      collegeName: 'NIT Calicut',
      academicYear: '3rd Year',
      department: 'IT',
      domain: dmDomain._id,
      city: 'Kochi',
      startDate: addDaysIST(todayStart, -25),
      endDate: addDaysIST(todayStart, 3),
      durationDays: 29,
      registrationDate: addDaysIST(todayStart, -2),
      status: 'Expiring Soon',
      createdBy: adminDoc._id,
    });

    // 3) Completed/expired intern (ended 4 days ago)
    await Intern.create({
      internCode: 'MWT-INT-2026-0003',
      studentName: 'Rohan Verma',
      mobileNumber: '9876543212',
      email: 'rohan@example.com',
      collegeName: 'VIT Vellore',
      academicYear: 'Graduate',
      department: 'CSE',
      domain: jseDomain._id,
      city: 'Chennai',
      startDate: addDaysIST(todayStart, -34),
      endDate: addDaysIST(todayStart, -4),
      durationDays: 31,
      registrationDate: addDaysIST(todayStart, -35),
      status: 'Completed',
      createdBy: adminDoc._id,
    });

    // Clients: 1 registered today, 1 registered 10 days ago
    const clientToday = await Client.create({
      clientCode: 'MWT-CLT-2026-0001',
      clientName: 'Apex Retail Pvt Ltd',
      contactNumber: '9123456780',
      email: 'ops@apexretail.in',
      address: 'Bengaluru, Karnataka',
      registrationDate: now,
      createdBy: adminDoc._id,
    });

    const clientOlder = await Client.create({
      clientCode: 'MWT-CLT-2026-0002',
      clientName: 'Nova Health Systems',
      contactNumber: '9123456781',
      email: 'it@novahealth.in',
      address: 'Hyderabad, Telangana',
      registrationDate: addDaysIST(todayStart, -10),
      createdBy: adminDoc._id,
    });

    // Projects: 1 In Progress ending in 4 days (reminder), 1 Completed
    await Project.create({
      projectCode: 'MWT-PRJ-2026-0001',
      client: clientToday._id,
      projectTitle: 'E-Commerce Portal Revamp',
      projectDescription: 'Full stack storefront modernization',
      startDate: addDaysIST(todayStart, -15),
      expectedCompletionDate: addDaysIST(todayStart, 4),
      durationDays: 20,
      projectCost: 150000,
      amountPaid: 90000,
      pendingAmount: 60000,
      status: 'In Progress',
      createdBy: adminDoc._id,
    });

    await Project.create({
      projectCode: 'MWT-PRJ-2026-0002',
      client: clientOlder._id,
      projectTitle: 'Patient Intake Microsite',
      projectDescription: 'Completed intake portal',
      startDate: addDaysIST(todayStart, -40),
      expectedCompletionDate: addDaysIST(todayStart, -5),
      actualCompletionDate: addDaysIST(todayStart, -5),
      durationDays: 36,
      projectCost: 80000,
      amountPaid: 80000,
      pendingAmount: 0,
      status: 'Completed',
      createdBy: adminDoc._id,
    });

    await Notification.create({
      eventKey: 'TEST_UNREAD_1',
      category: 'intern',
      type: 'INTERN_EXPIRING_SOON',
      severity: 'warning',
      title: 'Internship expiring soon',
      message: 'Priya Nair ends in 3 days',
      entityType: 'Intern',
      entityId: jseDomain._id,
      triggerDateIST: '2026-12-17',
      isRead: false,
    });

    const res = await request(app)
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const { data } = res.body;
    expect(data.timezone).toBe('Asia/Kolkata');
    expect(data.unreadNotifications).toBe(1);
    expect(data.kpis).toEqual({
      totalInterns: 3,
      activeInterns: 2, // Aarav (Active) + Priya (Expiring Soon, still within dates)
      completedInternships: 1, // Rohan
      totalClients: 2,
      totalProjects: 2,
      activeProjects: 1, // E-Commerce Portal Revamp
      todaysNewInterns: 1, // Aarav
      todaysNewClients: 1, // Apex Retail
    });

    expect(data.charts.monthlyInternRegistrations).toHaveLength(12);
    expect(data.charts.monthlyClientRegistrations).toHaveLength(12);
    expect(data.charts.domainDistribution).toHaveLength(2);
    expect(data.upcomingInternReminders.map((r) => r.studentName)).toEqual(['Priya Nair']);
    expect(data.expiredInterns.map((r) => r.studentName)).toEqual(['Rohan Verma']);
    expect(data.upcomingProjectReminders.map((r) => r.projectTitle)).toEqual(['E-Commerce Portal Revamp']);
    expect(data.recentInterns).toHaveLength(3);
    expect(data.recentClients).toHaveLength(2);
    expect(data.recentActivity.length).toBeGreaterThanOrEqual(1);
  });
});
