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
const { ActivityLog } = await import('../src/models/ActivityLog.js');
const { ensureDefaultDomains, ensureInitialAdmin } = await import('../src/scripts/seed.js');
const { addDaysIST, toISTDateString } = await import('../src/utils/dateIST.js');

let mongoServer;
let authToken;

describe('Phase 3: Domain & Intern Management APIs', () => {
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

  it('seeds the 3 default domains and supports create, edit, toggle, and safe delete', async () => {
    const listRes = await request(app)
      .get('/api/domains')
      .set('Authorization', `Bearer ${authToken}`);

    expect(listRes.status).toBe(200);
    const names = listRes.body.data.domains.map((d) => d.name);
    expect(names).toEqual(
      expect.arrayContaining(['Junior Software Engineer', 'Digital Marketing', 'HR & Human Resources'])
    );

    const createRes = await request(app)
      .post('/api/domains')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'UI/UX Design', description: 'Product design & prototyping' });
    expect(createRes.status).toBe(201);
    const domainId = createRes.body.data.domain.id;

    const toggleRes = await request(app)
      .patch(`/api/domains/${domainId}/toggle`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(toggleRes.status).toBe(200);
    expect(toggleRes.body.data.domain.isActive).toBe(false);

    const updateRes = await request(app)
      .put(`/api/domains/${domainId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'UI & UX Product Design', description: 'Updated', isActive: true });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.domain.name).toBe('UI & UX Product Design');

    const deleteRes = await request(app)
      .delete(`/api/domains/${domainId}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(deleteRes.status).toBe(200);
  });

  it('validates date ranges, computes duration and IST statuses, and prevents deleting in-use domains', async () => {
    const domainsRes = await request(app)
      .get('/api/domains?activeOnly=true')
      .set('Authorization', `Bearer ${authToken}`);
    const jseDomainId = domainsRes.body.data.domains.find(
      (d) => d.name === 'Junior Software Engineer'
    ).id;

    const now = new Date();
    const todayStr = toISTDateString(now);
    const pastStr = toISTDateString(addDaysIST(now, -10));
    const future30Str = toISTDateString(addDaysIST(now, 30));
    const future4Str = toISTDateString(addDaysIST(now, 4));
    const future40Str = toISTDateString(addDaysIST(now, 40));

    // Reject invalid date range (endDate < startDate)
    const invalidRes = await request(app)
      .post('/api/interns')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        studentName: 'Test Student',
        mobileNumber: '9876543210',
        email: 'test@example.com',
        collegeName: 'MIT',
        academicYear: 'Final Year',
        department: 'CSE',
        domain: jseDomainId,
        city: 'Pune',
        startDate: future30Str,
        endDate: todayStr,
      });
    expect(invalidRes.status).toBe(400);

    // Create Active intern (started 10 days ago, ends in 30 days -> 41 days inclusive)
    const activeRes = await request(app)
      .post('/api/interns')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        studentName: 'Ananya Deshmukh',
        mobileNumber: '9876501234',
        email: 'ananya@college.edu',
        collegeName: 'COEP Pune',
        academicYear: 'Final Year',
        department: 'Computer Engineering',
        domain: jseDomainId,
        city: 'Pune',
        startDate: pastStr,
        endDate: future30Str,
        notes: 'Strong React background',
      });
    expect(activeRes.status).toBe(201);
    expect(activeRes.body.data.intern.status).toBe('Active');
    expect(activeRes.body.data.intern.durationDays).toBe(41);
    expect(activeRes.body.data.intern.statusHistory).toHaveLength(1);

    const internId = activeRes.body.data.intern.id;

    // Attempting to delete assigned domain must fail with 409
    const blockedDelete = await request(app)
      .delete(`/api/domains/${jseDomainId}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(blockedDelete.status).toBe(409);

    // Update endDate to 4 days from today -> status transitions to Expiring Soon
    const updateRes = await request(app)
      .put(`/api/interns/${internId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        studentName: 'Ananya Deshmukh',
        mobileNumber: '9876501234',
        email: 'ananya@college.edu',
        collegeName: 'COEP Pune',
        academicYear: 'Final Year',
        department: 'Computer Engineering',
        domain: jseDomainId,
        city: 'Pune',
        startDate: pastStr,
        endDate: future4Str,
        certificateStatus: 'In Progress',
        notes: 'Ready for evaluation',
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.intern.status).toBe('Expiring Soon');
    expect(updateRes.body.data.intern.durationDays).toBe(15);
    expect(updateRes.body.data.intern.statusHistory).toHaveLength(2);

    // Create Upcoming intern
    const upcomingRes = await request(app)
      .post('/api/interns')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        studentName: 'Kabir Mehta',
        mobileNumber: '9822334455',
        email: 'kabir@college.edu',
        collegeName: 'VJTI Mumbai',
        academicYear: '3rd Year',
        department: 'IT',
        domain: jseDomainId,
        city: 'Mumbai',
        startDate: future4Str,
        endDate: future40Str,
      });
    expect(upcomingRes.status).toBe(201);
    expect(upcomingRes.body.data.intern.status).toBe('Upcoming');

    // Filter by status=Expiring Soon
    const filtered = await request(app)
      .get('/api/interns?status=Expiring%20Soon')
      .set('Authorization', `Bearer ${authToken}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.interns).toHaveLength(1);
    expect(filtered.body.data.interns[0].studentName).toBe('Ananya Deshmukh');

    // Delete intern
    const delRes = await request(app)
      .delete(`/api/interns/${internId}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(delRes.status).toBe(200);

    const afterDel = await request(app)
      .get(`/api/interns/${internId}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(afterDel.status).toBe(404);
  });

  it('tracks dynamic intern fees, paid/pending balances, received method, IST date/time, and adjustments', async () => {
    const domainsRes = await request(app)
      .get('/api/domains?activeOnly=true')
      .set('Authorization', `Bearer ${authToken}`);
    const jseDomainId = domainsRes.body.data.domains.find(
      (d) => d.name === 'Junior Software Engineer'
    ).id;

    const todayStr = toISTDateString(new Date());
    const futureStr = toISTDateString(addDaysIST(new Date(), 30));

    // Reject initial paid fees > totalFees
    const overInitial = await request(app)
      .post('/api/interns')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        studentName: 'Priya Sharma',
        mobileNumber: '9876543211',
        email: 'priya@college.edu',
        collegeName: 'NIT Trichy',
        academicYear: 'Final Year',
        department: 'CSE',
        domain: jseDomainId,
        city: 'Chennai',
        startDate: todayStr,
        endDate: futureStr,
        totalFees: 5000,
        feesPaid: 6000,
      });
    expect(overInitial.status).toBe(400);

    // Create intern with full fees 10000 and initial payment 4000 via UPI + IST datetime
    const createRes = await request(app)
      .post('/api/interns')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        studentName: 'Priya Sharma',
        mobileNumber: '9876543211',
        email: 'priya@college.edu',
        collegeName: 'NIT Trichy',
        academicYear: 'Final Year',
        department: 'CSE',
        domain: jseDomainId,
        city: 'Chennai',
        startDate: todayStr,
        endDate: futureStr,
        totalFees: 10000,
        feesPaid: 4000,
        paymentMethod: 'GPay UPI',
        paidAt: `${todayStr}T14:35:00+05:30`,
        paymentNote: 'Registration advance',
      });
    expect(createRes.status).toBe(201);
    const created = createRes.body.data.intern;
    expect(created.totalFees).toBe(10000);
    expect(created.feesPaid).toBe(4000);
    expect(created.pendingFees).toBe(6000);
    expect(created.feeStatus).toBe('Partial');
    expect(created.feePayments).toHaveLength(1);
    expect(created.feePayments[0].paymentMethod).toBe('GPay UPI');

    // Overpayment beyond pending balance rejected
    const overPay = await request(app)
      .post(`/api/interns/${created.id}/fee-payments`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        amount: 7000,
        paymentMethod: 'Cash',
        paidAt: `${todayStr}T15:00:00+05:30`,
      });
    expect(overPay.status).toBe(400);

    // Adjust total fees to 12000
    const adjustRes = await request(app)
      .patch(`/api/interns/${created.id}/fees`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ totalFees: 12000, reason: 'Added advanced module' });
    expect(adjustRes.status).toBe(200);
    expect(adjustRes.body.data.intern.pendingFees).toBe(8000);
    expect(adjustRes.body.data.intern.feeAdjustments).toHaveLength(1);

    // Record remaining 8000 installment
    const payRes = await request(app)
      .post(`/api/interns/${created.id}/fee-payments`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        amount: 8000,
        paymentMethod: 'HDFC NEFT',
        paidAt: `${todayStr}T16:10:00+05:30`,
        note: 'Final settlement',
      });
    expect(payRes.status).toBe(200);
    expect(payRes.body.data.intern.feesPaid).toBe(12000);
    expect(payRes.body.data.intern.pendingFees).toBe(0);
    expect(payRes.body.data.intern.feeStatus).toBe('Paid');
    expect(payRes.body.data.intern.feePayments).toHaveLength(2);

    // Filter by feeStatus=Paid
    const paidList = await request(app)
      .get('/api/interns?feeStatus=Paid')
      .set('Authorization', `Bearer ${authToken}`);
    expect(paidList.status).toBe(200);
    expect(paidList.body.data.interns).toHaveLength(1);

    // Delete second payment entry -> reverts paid balance to 4000 and status to Partial
    const secondPaymentId = payRes.body.data.intern.feePayments[1].id;
    const delPayRes = await request(app)
      .delete(`/api/interns/${created.id}/fee-payments/${secondPaymentId}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(delPayRes.status).toBe(200);
    expect(delPayRes.body.data.intern.feesPaid).toBe(4000);
    expect(delPayRes.body.data.intern.pendingFees).toBe(8000);
    expect(delPayRes.body.data.intern.feeStatus).toBe('Partial');
  });
});
