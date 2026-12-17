import { Client } from '../models/Client.js';
import { Project } from '../models/Project.js';
import { ApiError } from '../utils/ApiError.js';
import { diffDaysIST, endOfDayIST, getISTParts, startOfDayIST } from '../utils/dateIST.js';
import { recordActivity } from './activityLog.service.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function generateClientCode() {
  const { year } = getISTParts();
  const prefix = `MWT-CLT-${year}-`;
  const latest = await Client.findOne({ clientCode: { $regex: `^${prefix}` } })
    .sort({ clientCode: -1 })
    .select('clientCode')
    .lean();

  let nextNum = 1;
  if (latest?.clientCode) {
    const tail = Number(latest.clientCode.split('-').pop());
    if (!Number.isNaN(tail)) nextNum = tail + 1;
  }
  return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

export async function generateProjectCode() {
  const { year } = getISTParts();
  const prefix = `MWT-PRJ-${year}-`;
  const latest = await Project.findOne({ projectCode: { $regex: `^${prefix}` } })
    .sort({ projectCode: -1 })
    .select('projectCode')
    .lean();

  let nextNum = 1;
  if (latest?.projectCode) {
    const tail = Number(latest.projectCode.split('-').pop());
    if (!Number.isNaN(tail)) nextNum = tail + 1;
  }
  return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

export function buildClientListPipeline(query = {}) {
  const preMatch = {};
  if (query.regFrom) {
    const d = startOfDayIST(new Date(query.regFrom));
    if (!Number.isNaN(d.getTime())) {
      preMatch.registrationDate = { ...(preMatch.registrationDate || {}), $gte: d };
    }
  }
  if (query.regTo) {
    const d = endOfDayIST(new Date(query.regTo));
    if (!Number.isNaN(d.getTime())) {
      preMatch.registrationDate = { ...(preMatch.registrationDate || {}), $lte: d };
    }
  }

  const pipeline = [];
  if (Object.keys(preMatch).length > 0) {
    pipeline.push({ $match: preMatch });
  }

  pipeline.push(
    {
      $lookup: {
        from: 'projects',
        let: { clientId: '$_id' },
        pipeline: [
          { $match: { $expr: { $eq: ['$client', '$$clientId'] } } },
          { $sort: { createdAt: -1 } },
        ],
        as: 'projects',
      },
    },
    {
      $addFields: {
        projectCount: { $size: '$projects' },
        totalProjectCost: { $sum: '$projects.projectCost' },
        totalAmountPaid: { $sum: '$projects.amountPaid' },
        totalPendingAmount: { $sum: '$projects.pendingAmount' },
        primaryProject: { $arrayElemAt: ['$projects', 0] },
      },
    },
    {
      $addFields: {
        primaryProjectTitle: { $ifNull: ['$primaryProject.projectTitle', ''] },
        primaryProjectStatus: { $ifNull: ['$primaryProject.status', ''] },
        primaryStartDate: '$primaryProject.startDate',
        primaryExpectedCompletionDate: '$primaryProject.expectedCompletionDate',
      },
    }
  );

  const postMatch = {};

  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(escapeRegex(String(query.search).trim()), 'i');
    postMatch.$or = [
      { clientName: regex },
      { contactNumber: regex },
      { email: regex },
      { clientCode: regex },
      { 'projects.projectTitle': regex },
    ];
  }

  if (query.projectStatus && String(query.projectStatus).trim()) {
    postMatch['projects.status'] = String(query.projectStatus).trim();
  }

  if (query.minCost !== undefined && query.minCost !== '') {
    const min = Number(query.minCost);
    if (!Number.isNaN(min)) {
      postMatch.totalProjectCost = { ...(postMatch.totalProjectCost || {}), $gte: min };
    }
  }
  if (query.maxCost !== undefined && query.maxCost !== '') {
    const max = Number(query.maxCost);
    if (!Number.isNaN(max)) {
      postMatch.totalProjectCost = { ...(postMatch.totalProjectCost || {}), $lte: max };
    }
  }

  if (query.startFrom) {
    const d = startOfDayIST(new Date(query.startFrom));
    if (!Number.isNaN(d.getTime())) {
      postMatch['projects.startDate'] = { ...(postMatch['projects.startDate'] || {}), $gte: d };
    }
  }
  if (query.startTo) {
    const d = endOfDayIST(new Date(query.startTo));
    if (!Number.isNaN(d.getTime())) {
      postMatch['projects.startDate'] = { ...(postMatch['projects.startDate'] || {}), $lte: d };
    }
  }
  if (query.endFrom) {
    const d = startOfDayIST(new Date(query.endFrom));
    if (!Number.isNaN(d.getTime())) {
      postMatch['projects.expectedCompletionDate'] = {
        ...(postMatch['projects.expectedCompletionDate'] || {}),
        $gte: d,
      };
    }
  }
  if (query.endTo) {
    const d = endOfDayIST(new Date(query.endTo));
    if (!Number.isNaN(d.getTime())) {
      postMatch['projects.expectedCompletionDate'] = {
        ...(postMatch['projects.expectedCompletionDate'] || {}),
        $lte: d,
      };
    }
  }

  if (Object.keys(postMatch).length > 0) {
    pipeline.push({ $match: postMatch });
  }

  return pipeline;
}

const ALLOWED_SORT_FIELDS = {
  clientName: 'clientName',
  contactNumber: 'contactNumber',
  projectTitle: 'primaryProjectTitle',
  projectCost: 'totalProjectCost',
  amountPaid: 'totalAmountPaid',
  pendingAmount: 'totalPendingAmount',
  startDate: 'primaryStartDate',
  expectedCompletionDate: 'primaryExpectedCompletionDate',
  projectStatus: 'primaryProjectStatus',
  registrationDate: 'registrationDate',
};

export async function listClients(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 10));
  const sortField = ALLOWED_SORT_FIELDS[query.sortBy] || 'registrationDate';
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;
  const skip = (page - 1) * limit;

  const pipeline = buildClientListPipeline(query);

  const [facetResult] = await Client.aggregate([
    ...pipeline,
    {
      $facet: {
        items: [
          { $sort: { [sortField]: sortDirection, _id: -1 } },
          { $skip: skip },
          { $limit: limit },
          {
            $project: {
              _id: 1,
              clientCode: 1,
              clientName: 1,
              contactNumber: 1,
              email: 1,
              address: 1,
              registrationDate: 1,
              internalNotes: 1,
              projectCount: 1,
              totalProjectCost: 1,
              totalAmountPaid: 1,
              totalPendingAmount: 1,
              primaryProject: {
                id: '$primaryProject._id',
                projectCode: '$primaryProject.projectCode',
                projectTitle: '$primaryProject.projectTitle',
                startDate: '$primaryProject.startDate',
                expectedCompletionDate: '$primaryProject.expectedCompletionDate',
                status: '$primaryProject.status',
                projectCost: '$primaryProject.projectCost',
                amountPaid: '$primaryProject.amountPaid',
                pendingAmount: '$primaryProject.pendingAmount',
              },
            },
          },
        ],
        totalCount: [{ $count: 'count' }],
      },
    },
  ]);

  const total = facetResult?.totalCount?.[0]?.count || 0;
  const items = (facetResult?.items || []).map((doc) => ({
    id: String(doc._id),
    clientCode: doc.clientCode,
    clientName: doc.clientName,
    contactNumber: doc.contactNumber,
    email: doc.email,
    address: doc.address,
    registrationDate: doc.registrationDate,
    internalNotes: doc.internalNotes,
    projectCount: doc.projectCount || 0,
    totalProjectCost: doc.totalProjectCost || 0,
    totalAmountPaid: doc.totalAmountPaid || 0,
    totalPendingAmount: doc.totalPendingAmount || 0,
    primaryProject: doc.primaryProject?.id
      ? {
          id: String(doc.primaryProject.id),
          projectCode: doc.primaryProject.projectCode,
          projectTitle: doc.primaryProject.projectTitle,
          startDate: doc.primaryProject.startDate,
          expectedCompletionDate: doc.primaryProject.expectedCompletionDate,
          status: doc.primaryProject.status,
          projectCost: doc.primaryProject.projectCost,
          amountPaid: doc.primaryProject.amountPaid,
          pendingAmount: doc.primaryProject.pendingAmount,
        }
      : null,
  }));

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function exportClients(query = {}) {
  const sortField = ALLOWED_SORT_FIELDS[query.sortBy] || 'registrationDate';
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;
  const pipeline = buildClientListPipeline(query);

  const items = await Client.aggregate([
    ...pipeline,
    { $sort: { [sortField]: sortDirection, _id: -1 } },
    {
      $project: {
        _id: 1,
        clientCode: 1,
        clientName: 1,
        contactNumber: 1,
        email: 1,
        address: 1,
        registrationDate: 1,
        projectCount: 1,
        totalProjectCost: 1,
        totalAmountPaid: 1,
        totalPendingAmount: 1,
        primaryProject: {
          projectTitle: '$primaryProject.projectTitle',
          startDate: '$primaryProject.startDate',
          expectedCompletionDate: '$primaryProject.expectedCompletionDate',
          status: '$primaryProject.status',
        },
      },
    },
  ]);

  return items;
}

export async function getClientById(id) {
  const client = await Client.findById(id).lean();
  if (!client) {
    throw new ApiError(404, 'Client record not found', 'CLIENT_NOT_FOUND');
  }

  const projects = await Project.find({ client: client._id }).sort({ createdAt: -1 }).lean();

  const summary = projects.reduce(
    (acc, proj) => {
      acc.totalProjects += 1;
      acc.totalProjectCost += proj.projectCost || 0;
      acc.totalAmountPaid += proj.amountPaid || 0;
      acc.totalPendingAmount += proj.pendingAmount || 0;
      return acc;
    },
    { totalProjects: 0, totalProjectCost: 0, totalAmountPaid: 0, totalPendingAmount: 0 }
  );

  return {
    id: String(client._id),
    clientCode: client.clientCode,
    clientName: client.clientName,
    contactNumber: client.contactNumber,
    email: client.email,
    address: client.address,
    registrationDate: client.registrationDate,
    internalNotes: client.internalNotes,
    createdAt: client.createdAt,
    updatedAt: client.updatedAt,
    summary,
    projects: projects.map((proj) => ({
      id: String(proj._id),
      projectCode: proj.projectCode,
      projectTitle: proj.projectTitle,
      projectDescription: proj.projectDescription,
      startDate: proj.startDate,
      expectedCompletionDate: proj.expectedCompletionDate,
      actualCompletionDate: proj.actualCompletionDate,
      durationDays: proj.durationDays,
      projectCost: proj.projectCost,
      amountPaid: proj.amountPaid,
      pendingAmount: proj.pendingAmount,
      status: proj.status,
      internalNotes: proj.internalNotes,
      createdAt: proj.createdAt,
    })),
  };
}

export async function createClient(payload, adminId) {
  const clientCode = await generateClientCode();
  const client = await Client.create({
    clientCode,
    clientName: payload.clientName,
    contactNumber: payload.contactNumber,
    email: payload.email,
    address: payload.address,
    registrationDate: new Date(),
    internalNotes: payload.internalNotes || '',
    createdBy: adminId,
  });

  await recordActivity({
    action: 'CLIENT_CREATED',
    entityType: 'Client',
    entityId: client._id,
    entityLabel: `${client.clientName} (${client.clientCode})`,
    description: `Registered client ${client.clientName}`,
    metadata: { clientCode: client.clientCode },
    performedBy: adminId,
  });

  if (payload.initialProject) {
    const p = payload.initialProject;
    const startDate = startOfDayIST(new Date(p.startDate));
    const expectedCompletionDate = startOfDayIST(new Date(p.expectedCompletionDate));
    if (expectedCompletionDate < startDate) {
      await client.deleteOne();
      throw new ApiError(400, 'Expected completion date cannot be earlier than start date', 'INVALID_DATE_RANGE');
    }
    if (p.amountPaid > p.projectCost) {
      await client.deleteOne();
      throw new ApiError(400, 'Amount paid cannot exceed project cost', 'PAYMENT_EXCEEDS_COST');
    }

    const durationDays = diffDaysIST(startDate, expectedCompletionDate) + 1;
    const pendingAmount = Math.max(0, p.projectCost - p.amountPaid);
    const projectCode = await generateProjectCode();

    const project = await Project.create({
      projectCode,
      client: client._id,
      projectTitle: p.projectTitle,
      projectDescription: p.projectDescription,
      startDate,
      expectedCompletionDate,
      actualCompletionDate: p.status === 'Completed' ? new Date() : null,
      durationDays,
      projectCost: p.projectCost,
      amountPaid: p.amountPaid,
      pendingAmount,
      status: p.status || 'Planning',
      internalNotes: p.internalNotes || '',
      paymentHistory:
        p.amountPaid > 0
          ? [
              {
                amount: p.amountPaid,
                paidAt: new Date(),
                paymentMethod: 'Initial Payment',
                note: 'Recorded at client onboarding',
                recordedBy: adminId,
              },
            ]
          : [],
      createdBy: adminId,
    });

    await recordActivity({
      action: 'PROJECT_CREATED',
      entityType: 'Project',
      entityId: project._id,
      entityLabel: `${project.projectTitle} (${project.projectCode})`,
      description: `Created project "${project.projectTitle}" for client ${client.clientName}`,
      metadata: { projectCode: project.projectCode, projectCost: project.projectCost, amountPaid: project.amountPaid },
      performedBy: adminId,
    });
  }

  return getClientById(client._id);
}

export async function updateClient(id, payload, adminId) {
  const client = await Client.findById(id);
  if (!client) {
    throw new ApiError(404, 'Client record not found', 'CLIENT_NOT_FOUND');
  }

  client.clientName = payload.clientName;
  client.contactNumber = payload.contactNumber;
  client.email = payload.email;
  client.address = payload.address;
  client.internalNotes = payload.internalNotes ?? '';

  await client.save();

  await recordActivity({
    action: 'CLIENT_UPDATED',
    entityType: 'Client',
    entityId: client._id,
    entityLabel: `${client.clientName} (${client.clientCode})`,
    description: `Updated client details for ${client.clientName}`,
    performedBy: adminId,
  });

  return getClientById(client._id);
}

export async function deleteClient(id, { cascade = false } = {}, adminId) {
  const client = await Client.findById(id);
  if (!client) {
    throw new ApiError(404, 'Client record not found', 'CLIENT_NOT_FOUND');
  }

  const projectCount = await Project.countDocuments({ client: client._id });
  if (projectCount > 0 && !cascade) {
    throw new ApiError(
      409,
      `Client "${client.clientName}" has ${projectCount} associated project(s). Confirm cascade deletion to remove client and linked projects.`,
      'CLIENT_HAS_PROJECTS'
    );
  }

  if (projectCount > 0 && cascade) {
    await Project.deleteMany({ client: client._id });
  }

  const label = `${client.clientName} (${client.clientCode})`;
  await client.deleteOne();

  await recordActivity({
    action: 'CLIENT_DELETED',
    entityType: 'Client',
    entityId: client._id,
    entityLabel: label,
    description: `Deleted client ${label}${projectCount > 0 ? ` and ${projectCount} linked project(s)` : ''}`,
    performedBy: adminId,
  });
}
