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

describe('Phase 6: Advanced Filtering, Sorting, Pagination & Export APIs', () => {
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

  it('supports combined intern filters, sorting, pagination, and CSV/Excel exports', async () => {
    const domainsRes = await request(app)
      .get('/api/domains')
      .set('Authorization', `Bearer ${authToken}`);
    const jseId = domainsRes.body.data.domains.find((d) => d.name === 'Junior Software Engineer').id;
    const dmId = domainsRes.body.data.domains.find((d) => d.name === 'Digital Marketing').id;

    const now = new Date();
    const startPast = toISTDateString(addDaysIST(now, -5));
    const endFuture = toISTDateString(addDaysIST(now, 25));
    const endFutureLong = toISTDateString(addDaysIST(now, 45));

    await request(app)
      .post('/api/interns')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        studentName: 'Zoya Khan',
        mobileNumber: '9911001100',
        email: 'zoya@mit.edu',
        collegeName: 'MIT Pune',
        academicYear: 'Final Year',
        department: 'Computer Science',
        domain: jseId,
        city: 'Pune',
        startDate: startPast,
        endDate: endFuture,
      });

    await request(app)
      .post('/api/interns')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        studentName: 'Arjun Patel',
        mobileNumber: '9922002200',
        email: 'arjun@mit.edu',
        collegeName: 'MIT Pune',
        academicYear: 'Final Year',
        department: 'Computer Science',
        domain: jseId,
        city: 'Pune',
        startDate: startPast,
        endDate: endFutureLong,
      });

    await request(app)
      .post('/api/interns')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        studentName: 'Meera Iyer',
        mobileNumber: '9933003300',
        email: 'meera@nit.edu',
        collegeName: 'NIT Trichy',
        academicYear: '3rd Year',
        department: 'Marketing',
        domain: dmId,
        city: 'Chennai',
        startDate: startPast,
        endDate: endFuture,
      });

    // Combined filter: domain + college + city + status + sortBy studentName asc + limit 1
    const res = await request(app)
      .get('/api/interns')
      .query({
        domain: jseId,
        college: 'MIT Pune',
        city: 'Pune',
        status: 'Active',
        sortBy: 'studentName',
        sortOrder: 'asc',
        page: 1,
        limit: 1,
      })
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(2);
    expect(res.body.meta.totalPages).toBe(2);
    expect(res.body.data.interns).toHaveLength(1);
    expect(res.body.data.interns[0].studentName).toBe('Arjun Patel');

    // Export CSV
    const csvRes = await request(app)
      .get('/api/interns/export?format=csv&city=Pune')
      .set('Authorization', `Bearer ${authToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Arjun Patel');
    expect(csvRes.text).toContain('Zoya Khan');
    expect(csvRes.text).not.toContain('Meera Iyer');

    // Export Excel XML
    const xlsRes = await request(app)
      .get('/api/interns/export?format=excel&city=Chennai')
      .set('Authorization', `Bearer ${authToken}`);
    expect(xlsRes.status).toBe(200);
    expect(xlsRes.headers['content-type']).toContain('application/vnd.ms-excel');
    expect(xlsRes.text).toContain('Meera Iyer');
  });

  it('supports combined client filters (cost range, status, dates), sorting, and CSV export', async () => {
    await request(app)
      .post('/api/clients')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        clientName: 'Alpha Systems',
        contactNumber: '9000111222',
        email: 'alpha@sys.in',
        address: 'Pune',
        initialProject: {
          projectTitle: 'Cloud Migration',
          projectDescription: 'AWS migration',
          startDate: '2026-12-01',
          expectedCompletionDate: '2026-12-28',
          projectCost: 200000,
          amountPaid: 100000,
          status: 'In Progress',
        },
      });

    await request(app)
      .post('/api/clients')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        clientName: 'Beta Retail',
        contactNumber: '9000333444',
        email: 'beta@retail.in',
        address: 'Mumbai',
        initialProject: {
          projectTitle: 'Landing Page',
          projectDescription: 'Promo page',
          startDate: '2026-12-05',
          expectedCompletionDate: '2026-12-15',
          projectCost: 30000,
          amountPaid: 30000,
          status: 'Completed',
        },
      });

    const filtered = await request(app)
      .get('/api/clients')
      .query({
        projectStatus: 'In Progress',
        minCost: 100000,
        maxCost: 250000,
        startFrom: '2026-12-01',
        endTo: '2026-12-30',
        sortBy: 'projectCost',
        sortOrder: 'desc',
      })
      .set('Authorization', `Bearer ${authToken}`);

    expect(filtered.status).toBe(200);
    expect(filtered.body.data.clients).toHaveLength(1);
    expect(filtered.body.data.clients[0].clientName).toBe('Alpha Systems');

    const csvRes = await request(app)
      .get('/api/clients/export?format=csv&projectStatus=Completed')
      .set('Authorization', `Bearer ${authToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('Beta Retail');
    expect(csvRes.text).not.toContain('Alpha Systems');
  });
});
