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
const { ensureDefaultDomains, ensureInitialAdmin } = await import('../src/scripts/seed.js');
const { addDaysIST, toISTDateString } = await import('../src/utils/dateIST.js');

let mongoServer;
let authToken;

describe('Phase 7: Smart Notification & Reminder System', () => {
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
    ]);

    const admin = await ensureInitialAdmin();
    await ensureDefaultDomains(admin._id);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: env.SEED_ADMIN_EMAIL,
      password: env.SEED_ADMIN_PASSWORD,
    });
    authToken = loginRes.body.data.token;
  });

  it('generates IST intern & project reminders without duplicates and supports read state', async () => {
    const domainsRes = await request(app)
      .get('/api/domains')
      .set('Authorization', `Bearer ${authToken}`);
    const jseId = domainsRes.body.data.domains[0].id;

    const now = new Date();
    const todayStr = toISTDateString(now);
    const in2Days = toISTDateString(addDaysIST(now, 2));
    const in5Days = toISTDateString(addDaysIST(now, 5));
    const in30Days = toISTDateString(addDaysIST(now, 30));
    const ago15Days = toISTDateString(addDaysIST(now, -15));
    const ago3Days = toISTDateString(addDaysIST(now, -3));

    // 1. Intern starting soon (in 2 days)
    await request(app)
      .post('/api/interns')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        studentName: 'Starting Soon Student',
        mobileNumber: '9800000001',
        email: 'start@edu.in',
        collegeName: 'MIT',
        academicYear: 'Final Year',
        department: 'CSE',
        domain: jseId,
        city: 'Pune',
        startDate: in2Days,
        endDate: in30Days,
      });

    // 2. Intern expiring in 5 days
    await request(app)
      .post('/api/interns')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        studentName: 'Expiring Student',
        mobileNumber: '9800000002',
        email: 'expiring@edu.in',
        collegeName: 'MIT',
        academicYear: 'Final Year',
        department: 'CSE',
        domain: jseId,
        city: 'Pune',
        startDate: ago15Days,
        endDate: in5Days,
      });

    // 3. Intern completing today
    await request(app)
      .post('/api/interns')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        studentName: 'Completing Today Student',
        mobileNumber: '9800000003',
        email: 'today@edu.in',
        collegeName: 'MIT',
        academicYear: 'Final Year',
        department: 'CSE',
        domain: jseId,
        city: 'Pune',
        startDate: ago15Days,
        endDate: todayStr,
      });

    // 4. Overdue intern (ended 3 days ago, certificate Not Issued)
    await request(app)
      .post('/api/interns')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        studentName: 'Overdue Student',
        mobileNumber: '9800000004',
        email: 'overdue@edu.in',
        collegeName: 'MIT',
        academicYear: 'Final Year',
        department: 'CSE',
        domain: jseId,
        city: 'Pune',
        startDate: ago15Days,
        endDate: ago3Days,
      });

    // Client + Projects (upcoming, today, overdue)
    const clientRes = await request(app)
      .post('/api/clients')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        clientName: 'Reminder Corp',
        contactNumber: '9811111111',
        email: 'corp@example.com',
        address: 'Pune',
      });
    const clientId = clientRes.body.data.client.id;

    await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        client: clientId,
        projectTitle: 'Upcoming Project',
        projectDescription: 'Due in 5 days',
        startDate: ago15Days,
        expectedCompletionDate: in5Days,
        projectCost: 50000,
        amountPaid: 10000,
        status: 'In Progress',
      });

    await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        client: clientId,
        projectTitle: 'Today Deadline Project',
        projectDescription: 'Due today',
        startDate: ago15Days,
        expectedCompletionDate: todayStr,
        projectCost: 40000,
        amountPaid: 20000,
        status: 'In Progress',
      });

    await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        client: clientId,
        projectTitle: 'Overdue Project',
        projectDescription: 'Past deadline',
        startDate: ago15Days,
        expectedCompletionDate: ago3Days,
        projectCost: 30000,
        amountPaid: 10000,
        status: 'In Progress',
      });

    // First sync
    const sync1 = await request(app)
      .post('/api/notifications/sync')
      .set('Authorization', `Bearer ${authToken}`);
    expect(sync1.status).toBe(200);
    expect(sync1.body.data.generatedCount).toBe(7);

    // Second sync -> 0 new duplicates
    const sync2 = await request(app)
      .post('/api/notifications/sync')
      .set('Authorization', `Bearer ${authToken}`);
    expect(sync2.status).toBe(200);
    expect(sync2.body.data.generatedCount).toBe(0);

    const listRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${authToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.unreadCount).toBe(7);
    const types = listRes.body.data.notifications.map((n) => n.type);
    expect(types).toEqual(
      expect.arrayContaining([
        'INTERN_STARTING_SOON',
        'INTERN_EXPIRING_SOON',
        'INTERN_COMPLETION_TODAY',
        'INTERN_OVERDUE',
        'PROJECT_DEADLINE_UPCOMING',
        'PROJECT_DEADLINE_TODAY',
        'PROJECT_OVERDUE',
      ])
    );

    // Mark one as read -> persists across another sync
    const firstId = listRes.body.data.notifications[0].id;
    const readRes = await request(app)
      .patch(`/api/notifications/${firstId}/read`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(readRes.status).toBe(200);

    await request(app).post('/api/notifications/sync').set('Authorization', `Bearer ${authToken}`);

    const afterOneRead = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${authToken}`);
    expect(afterOneRead.body.data.unreadCount).toBe(6);

    // Mark all read
    const readAllRes = await request(app)
      .patch('/api/notifications/read-all')
      .set('Authorization', `Bearer ${authToken}`);
    expect(readAllRes.status).toBe(200);

    const afterReadAll = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${authToken}`);
    expect(afterReadAll.body.data.unreadCount).toBe(0);
  });
});
