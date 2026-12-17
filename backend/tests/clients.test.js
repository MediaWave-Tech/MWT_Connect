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
const { ActivityLog } = await import('../src/models/ActivityLog.js');
const { ensureInitialAdmin } = await import('../src/scripts/seed.js');

let mongoServer;
let authToken;

describe('Phase 4: Client Management API', () => {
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
      ActivityLog.deleteMany({}),
    ]);
    await ensureInitialAdmin();

    const loginRes = await request(app).post('/api/auth/login').send({
      email: env.SEED_ADMIN_EMAIL,
      password: env.SEED_ADMIN_PASSWORD,
    });
    authToken = loginRes.body.data.token;
  });

  it('rejects overpayment or invalid dates on initial project creation', async () => {
    const overpayRes = await request(app)
      .post('/api/clients')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        clientName: 'Vertex Media',
        contactNumber: '9876543210',
        email: 'hello@vertexmedia.in',
        address: 'Pune, MH',
        initialProject: {
          projectTitle: 'Brand Website',
          projectDescription: 'Corporate site',
          startDate: '2026-12-01',
          expectedCompletionDate: '2026-12-30',
          projectCost: 50000,
          amountPaid: 60000,
          status: 'In Progress',
        },
      });
    expect(overpayRes.status).toBe(400);
    expect(await Client.countDocuments()).toBe(0);

    const badDateRes = await request(app)
      .post('/api/clients')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        clientName: 'Vertex Media',
        contactNumber: '9876543210',
        email: 'hello@vertexmedia.in',
        address: 'Pune, MH',
        initialProject: {
          projectTitle: 'Brand Website',
          projectDescription: 'Corporate site',
          startDate: '2026-12-20',
          expectedCompletionDate: '2026-12-05',
          projectCost: 50000,
          amountPaid: 10000,
          status: 'Planning',
        },
      });
    expect(badDateRes.status).toBe(400);
  });

  it('creates client with initial project, aggregates list, updates profile, and protects delete', async () => {
    const createRes = await request(app)
      .post('/api/clients')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        clientName: 'BluePeak Logistics',
        contactNumber: '9811223344',
        email: 'tech@bluepeak.in',
        address: '14 MG Road, Bengaluru',
        internalNotes: 'Key enterprise account',
        initialProject: {
          projectTitle: 'Fleet Dispatch Dashboard',
          projectDescription: 'Real-time dispatch & GPS reporting portal',
          startDate: '2026-12-01',
          expectedCompletionDate: '2026-12-31',
          projectCost: 120000,
          amountPaid: 45000,
          status: 'In Progress',
        },
      });

    expect(createRes.status).toBe(201);
    const client = createRes.body.data.client;
    expect(client.clientCode).toMatch(/^MWT-CLT-/);
    expect(client.summary.totalProjects).toBe(1);
    expect(client.summary.totalProjectCost).toBe(120000);
    expect(client.summary.totalAmountPaid).toBe(45000);
    expect(client.summary.totalPendingAmount).toBe(75000);
    expect(client.projects[0].durationDays).toBe(31);

    // Search by project title in GET /api/clients
    const listRes = await request(app)
      .get('/api/clients?search=Fleet')
      .set('Authorization', `Bearer ${authToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.clients).toHaveLength(1);
    expect(listRes.body.data.clients[0].totalPendingAmount).toBe(75000);
    expect(listRes.body.data.clients[0].primaryProject.projectTitle).toBe('Fleet Dispatch Dashboard');

    // Update client details
    const updateRes = await request(app)
      .put(`/api/clients/${client.id}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        clientName: 'BluePeak Logistics Pvt Ltd',
        contactNumber: '9811223344',
        email: 'tech@bluepeak.in',
        address: '14 MG Road, Indiranagar, Bengaluru',
        internalNotes: 'Upgraded to SLA tier',
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.client.clientName).toBe('BluePeak Logistics Pvt Ltd');

    // Delete without cascade must be blocked with 409
    const blockedDelete = await request(app)
      .delete(`/api/clients/${client.id}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(blockedDelete.status).toBe(409);

    // Delete with cascade=true removes client and linked projects
    const cascadeDelete = await request(app)
      .delete(`/api/clients/${client.id}?cascade=true`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(cascadeDelete.status).toBe(200);
    expect(await Client.countDocuments()).toBe(0);
    expect(await Project.countDocuments()).toBe(0);
  });
});
