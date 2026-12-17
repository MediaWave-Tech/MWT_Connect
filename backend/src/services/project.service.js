import { Client } from '../models/Client.js';
import { Notification } from '../models/Notification.js';
import { Project } from '../models/Project.js';
import { ApiError } from '../utils/ApiError.js';
import { diffDaysIST, endOfDayIST, startOfDayIST, toISTDateString } from '../utils/dateIST.js';
import { recordActivity } from './activityLog.service.js';
import { generateProjectCode } from './client.service.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatProject(doc) {
  return {
    id: String(doc._id),
    projectCode: doc.projectCode,
    client: doc.client
      ? {
          id: String(doc.client._id || doc.client),
          clientCode: doc.client.clientCode || '',
          clientName: doc.client.clientName || '',
          contactNumber: doc.client.contactNumber || '',
          email: doc.client.email || '',
        }
      : null,
    projectTitle: doc.projectTitle,
    projectDescription: doc.projectDescription,
    startDate: doc.startDate,
    expectedCompletionDate: doc.expectedCompletionDate,
    actualCompletionDate: doc.actualCompletionDate,
    durationDays: doc.durationDays,
    projectCost: doc.projectCost,
    amountPaid: doc.amountPaid,
    pendingAmount: doc.pendingAmount,
    status: doc.status,
    internalNotes: doc.internalNotes,
    paymentHistory: (doc.paymentHistory || []).map((p) => ({
      id: p._id ? String(p._id) : undefined,
      amount: p.amount,
      paidAt: p.paidAt,
      paymentMethod: p.paymentMethod,
      note: p.note,
    })),
    costAdjustments: (doc.costAdjustments || []).map((c) => ({
      id: c._id ? String(c._id) : undefined,
      previousCost: c.previousCost,
      newCost: c.newCost,
      reason: c.reason,
      adjustedAt: c.adjustedAt,
    })),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function emitProjectCompletedNotification(project, clientName) {
  const todayIST = toISTDateString();
  const eventKey = `PROJECT_COMPLETED:${project._id}:${todayIST}`;
  await Notification.updateOne(
    { eventKey },
    {
      $setOnInsert: {
        eventKey,
        category: 'project',
        type: 'PROJECT_COMPLETED',
        severity: 'success',
        title: `Project Completed: ${project.projectTitle}`,
        message: `Project "${project.projectTitle}" for ${clientName} was marked as Completed.`,
        entityType: 'Project',
        entityId: project._id,
        triggerDateIST: todayIST,
        isRead: false,
      },
    },
    { upsert: true }
  );
}

const ALLOWED_SORT_FIELDS = {
  projectTitle: 'projectTitle',
  projectCost: 'projectCost',
  amountPaid: 'amountPaid',
  pendingAmount: 'pendingAmount',
  startDate: 'startDate',
  expectedCompletionDate: 'expectedCompletionDate',
  status: 'status',
  createdAt: 'createdAt',
};

export async function listProjects(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 10));
  const sortField = ALLOWED_SORT_FIELDS[query.sortBy] || 'createdAt';
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;
  const skip = (page - 1) * limit;

  const filter = {};

  if (query.clientId && /^[0-9a-fA-F]{24}$/.test(String(query.clientId))) {
    filter.client = String(query.clientId);
  }

  if (query.status && String(query.status).trim()) {
    filter.status = String(query.status).trim();
  }

  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(escapeRegex(String(query.search).trim()), 'i');
    const matchingClients = await Client.find({
      $or: [{ clientName: regex }, { contactNumber: regex }, { clientCode: regex }],
    })
      .select('_id')
      .lean();
    const clientIds = matchingClients.map((c) => c._id);
    filter.$or = [
      { projectTitle: regex },
      { projectCode: regex },
      ...(clientIds.length > 0 ? [{ client: { $in: clientIds } }] : []),
    ];
  }

  if (query.minCost !== undefined && query.minCost !== '') {
    const min = Number(query.minCost);
    if (!Number.isNaN(min)) filter.projectCost = { ...(filter.projectCost || {}), $gte: min };
  }
  if (query.maxCost !== undefined && query.maxCost !== '') {
    const max = Number(query.maxCost);
    if (!Number.isNaN(max)) filter.projectCost = { ...(filter.projectCost || {}), $lte: max };
  }

  if (query.startFrom) {
    const d = startOfDayIST(new Date(query.startFrom));
    if (!Number.isNaN(d.getTime())) filter.startDate = { ...(filter.startDate || {}), $gte: d };
  }
  if (query.startTo) {
    const d = endOfDayIST(new Date(query.startTo));
    if (!Number.isNaN(d.getTime())) filter.startDate = { ...(filter.startDate || {}), $lte: d };
  }
  if (query.endFrom) {
    const d = startOfDayIST(new Date(query.endFrom));
    if (!Number.isNaN(d.getTime())) {
      filter.expectedCompletionDate = { ...(filter.expectedCompletionDate || {}), $gte: d };
    }
  }
  if (query.endTo) {
    const d = endOfDayIST(new Date(query.endTo));
    if (!Number.isNaN(d.getTime())) {
      filter.expectedCompletionDate = { ...(filter.expectedCompletionDate || {}), $lte: d };
    }
  }

  const [items, total] = await Promise.all([
    Project.find(filter)
      .populate('client', 'clientCode clientName contactNumber email')
      .sort({ [sortField]: sortDirection, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Project.countDocuments(filter),
  ]);

  return {
    items: items.map(formatProject),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getProjectById(id) {
  const doc = await Project.findById(id)
    .populate('client', 'clientCode clientName contactNumber email')
    .lean();
  if (!doc) {
    throw new ApiError(404, 'Project record not found', 'PROJECT_NOT_FOUND');
  }
  return formatProject(doc);
}

export async function createProject(payload, adminId) {
  const client = await Client.findById(payload.client);
  if (!client) {
    throw new ApiError(404, 'Selected client does not exist', 'CLIENT_NOT_FOUND');
  }

  const startDate = startOfDayIST(new Date(payload.startDate));
  const expectedCompletionDate = startOfDayIST(new Date(payload.expectedCompletionDate));
  if (expectedCompletionDate < startDate) {
    throw new ApiError(400, 'Expected completion date cannot be earlier than start date', 'INVALID_DATE_RANGE');
  }
  if (payload.amountPaid > payload.projectCost) {
    throw new ApiError(
      400,
      'Initial amount paid cannot exceed project cost without adjusting the project cost',
      'PAYMENT_EXCEEDS_COST'
    );
  }

  const durationDays = diffDaysIST(startDate, expectedCompletionDate) + 1;
  const pendingAmount = Math.max(0, payload.projectCost - payload.amountPaid);
  const projectCode = await generateProjectCode();

  const project = await Project.create({
    projectCode,
    client: client._id,
    projectTitle: payload.projectTitle,
    projectDescription: payload.projectDescription,
    startDate,
    expectedCompletionDate,
    actualCompletionDate: payload.status === 'Completed' ? new Date() : null,
    durationDays,
    projectCost: payload.projectCost,
    amountPaid: payload.amountPaid,
    pendingAmount,
    status: payload.status || 'Planning',
    internalNotes: payload.internalNotes || '',
    paymentHistory:
      payload.amountPaid > 0
        ? [
            {
              amount: payload.amountPaid,
              paidAt: new Date(),
              paymentMethod: 'Initial Payment',
              note: 'Recorded at project creation',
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

  if (project.status === 'Completed') {
    await emitProjectCompletedNotification(project, client.clientName);
  }

  return getProjectById(project._id);
}

export async function updateProject(id, payload, adminId) {
  const project = await Project.findById(id);
  if (!project) {
    throw new ApiError(404, 'Project record not found', 'PROJECT_NOT_FOUND');
  }

  const client = await Client.findById(payload.client);
  if (!client) {
    throw new ApiError(404, 'Selected client does not exist', 'CLIENT_NOT_FOUND');
  }

  const startDate = startOfDayIST(new Date(payload.startDate));
  const expectedCompletionDate = startOfDayIST(new Date(payload.expectedCompletionDate));
  if (expectedCompletionDate < startDate) {
    throw new ApiError(400, 'Expected completion date cannot be earlier than start date', 'INVALID_DATE_RANGE');
  }

  const previousStatus = project.status;
  project.client = client._id;
  project.projectTitle = payload.projectTitle;
  project.projectDescription = payload.projectDescription;
  project.startDate = startDate;
  project.expectedCompletionDate = expectedCompletionDate;
  project.durationDays = diffDaysIST(startDate, expectedCompletionDate) + 1;
  project.status = payload.status;
  project.internalNotes = payload.internalNotes ?? '';

  if (payload.status === 'Completed' && previousStatus !== 'Completed') {
    project.actualCompletionDate = new Date();
  } else if (payload.status !== 'Completed') {
    project.actualCompletionDate = null;
  }

  await project.save();

  await recordActivity({
    action: previousStatus !== payload.status ? 'PROJECT_STATUS_CHANGED' : 'PROJECT_UPDATED',
    entityType: 'Project',
    entityId: project._id,
    entityLabel: `${project.projectTitle} (${project.projectCode})`,
    description:
      previousStatus !== payload.status
        ? `Updated project "${project.projectTitle}" (${previousStatus} → ${payload.status})`
        : `Updated project "${project.projectTitle}"`,
    metadata: { status: payload.status },
    performedBy: adminId,
  });

  if (payload.status === 'Completed' && previousStatus !== 'Completed') {
    await emitProjectCompletedNotification(project, client.clientName);
  }

  return getProjectById(project._id);
}

export async function updateProjectStatus(id, { status, note }, adminId) {
  const project = await Project.findById(id).populate('client', 'clientName');
  if (!project) {
    throw new ApiError(404, 'Project record not found', 'PROJECT_NOT_FOUND');
  }

  const previousStatus = project.status;
  if (previousStatus === status) {
    return getProjectById(project._id);
  }

  project.status = status;
  project.actualCompletionDate = status === 'Completed' ? new Date() : null;
  await project.save();

  await recordActivity({
    action: 'PROJECT_STATUS_CHANGED',
    entityType: 'Project',
    entityId: project._id,
    entityLabel: `${project.projectTitle} (${project.projectCode})`,
    description: `Changed status of "${project.projectTitle}" from ${previousStatus} to ${status}`,
    metadata: { previousStatus, newStatus: status, note },
    performedBy: adminId,
  });

  if (status === 'Completed') {
    await emitProjectCompletedNotification(project, project.client?.clientName || 'Client');
  }

  return getProjectById(project._id);
}

export async function recordProjectPayment(id, payload, adminId) {
  const project = await Project.findById(id);
  if (!project) {
    throw new ApiError(404, 'Project record not found', 'PROJECT_NOT_FOUND');
  }

  const newTotalPaid = Number((project.amountPaid + payload.amount).toFixed(2));
  if (newTotalPaid > project.projectCost) {
    throw new ApiError(
      400,
      `Payment of ₹${payload.amount} exceeds pending balance of ₹${project.pendingAmount}. Use the Project Cost Adjustment workflow first if the project scope/cost increased.`,
      'PAYMENT_EXCEEDS_COST'
    );
  }

  project.amountPaid = newTotalPaid;
  project.pendingAmount = Math.max(0, Number((project.projectCost - newTotalPaid).toFixed(2)));
  project.paymentHistory.push({
    amount: payload.amount,
    paidAt: payload.paidAt ? new Date(payload.paidAt) : new Date(),
    paymentMethod: payload.paymentMethod || 'Bank Transfer',
    note: payload.note || '',
    recordedBy: adminId,
  });

  await project.save();

  await recordActivity({
    action: 'PAYMENT_RECORDED',
    entityType: 'Project',
    entityId: project._id,
    entityLabel: `${project.projectTitle} (${project.projectCode})`,
    description: `Recorded payment of ₹${payload.amount} for "${project.projectTitle}"`,
    metadata: {
      paymentAmount: payload.amount,
      amountPaid: project.amountPaid,
      pendingAmount: project.pendingAmount,
    },
    performedBy: adminId,
  });

  return getProjectById(project._id);
}

export async function adjustProjectCost(id, { newProjectCost, reason }, adminId) {
  const project = await Project.findById(id);
  if (!project) {
    throw new ApiError(404, 'Project record not found', 'PROJECT_NOT_FOUND');
  }

  if (newProjectCost < project.amountPaid) {
    throw new ApiError(
      400,
      `Adjusted project cost (₹${newProjectCost}) cannot be less than amount already paid (₹${project.amountPaid}).`,
      'ADJUSTED_COST_BELOW_PAID'
    );
  }

  const previousCost = project.projectCost;
  project.projectCost = newProjectCost;
  project.pendingAmount = Math.max(0, Number((newProjectCost - project.amountPaid).toFixed(2)));
  project.costAdjustments.push({
    previousCost,
    newCost: newProjectCost,
    reason,
    adjustedAt: new Date(),
    adjustedBy: adminId,
  });

  await project.save();

  await recordActivity({
    action: 'PROJECT_COST_ADJUSTED',
    entityType: 'Project',
    entityId: project._id,
    entityLabel: `${project.projectTitle} (${project.projectCode})`,
    description: `Adjusted cost of "${project.projectTitle}" from ₹${previousCost} to ₹${newProjectCost}`,
    metadata: { previousCost, newCost: newProjectCost, reason },
    performedBy: adminId,
  });

  return getProjectById(project._id);
}

export async function deleteProject(id, adminId) {
  const project = await Project.findById(id);
  if (!project) {
    throw new ApiError(404, 'Project record not found', 'PROJECT_NOT_FOUND');
  }

  const label = `${project.projectTitle} (${project.projectCode})`;
  await project.deleteOne();

  await recordActivity({
    action: 'PROJECT_DELETED',
    entityType: 'Project',
    entityId: project._id,
    entityLabel: label,
    description: `Deleted project ${label}`,
    performedBy: adminId,
  });
}
