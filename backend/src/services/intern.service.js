import { Intern, computeInternStatus } from '../models/Intern.js';
import { InternshipDomain } from '../models/InternshipDomain.js';
import { ApiError } from '../utils/ApiError.js';
import {
  addDaysIST,
  diffDaysIST,
  endOfDayIST,
  getISTParts,
  startOfDayIST,
} from '../utils/dateIST.js';
import { recordActivity } from './activityLog.service.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function generateInternCode() {
  const { year } = getISTParts();
  const prefix = `MWT-INT-${year}-`;
  const latest = await Intern.findOne({ internCode: { $regex: `^${prefix}` } })
    .sort({ internCode: -1 })
    .select('internCode')
    .lean();

  let nextNum = 1;
  if (latest?.internCode) {
    const tail = Number(latest.internCode.split('-').pop());
    if (!Number.isNaN(tail)) {
      nextNum = tail + 1;
    }
  }
  return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

function formatInternRecord(doc, referenceDate = new Date()) {
  const liveStatus = computeInternStatus(doc.startDate, doc.endDate, referenceDate);
  return {
    id: String(doc._id),
    internCode: doc.internCode,
    studentName: doc.studentName,
    mobileNumber: doc.mobileNumber,
    email: doc.email,
    collegeName: doc.collegeName,
    academicYear: doc.academicYear,
    department: doc.department,
    domain: doc.domain
      ? {
          id: String(doc.domain._id || doc.domain),
          name: doc.domain.name || '',
          isActive: doc.domain.isActive ?? true,
        }
      : null,
    city: doc.city,
    startDate: doc.startDate,
    endDate: doc.endDate,
    durationDays: doc.durationDays,
    registrationDate: doc.registrationDate,
    status: liveStatus,
    certificateStatus: doc.certificateStatus,
    notes: doc.notes,
    statusHistory: doc.statusHistory || [],
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function buildInternFilterQuery(query, referenceDate = new Date()) {
  const filter = {};
  const todayStart = startOfDayIST(referenceDate);
  const todayEnd = endOfDayIST(referenceDate);
  const next7DaysEnd = endOfDayIST(addDaysIST(referenceDate, 7));

  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(escapeRegex(String(query.search).trim()), 'i');
    filter.$or = [
      { studentName: regex },
      { mobileNumber: regex },
      { email: regex },
      { internCode: regex },
    ];
  }

  if (query.domain && /^[0-9a-fA-F]{24}$/.test(String(query.domain))) {
    filter.domain = String(query.domain);
  }
  if (query.college && String(query.college).trim()) {
    filter.collegeName = new RegExp(`^${escapeRegex(String(query.college).trim())}$`, 'i');
  }
  if (query.department && String(query.department).trim()) {
    filter.department = new RegExp(`^${escapeRegex(String(query.department).trim())}$`, 'i');
  }
  if (query.academicYear && String(query.academicYear).trim()) {
    filter.academicYear = String(query.academicYear).trim();
  }
  if (query.city && String(query.city).trim()) {
    filter.city = new RegExp(`^${escapeRegex(String(query.city).trim())}$`, 'i');
  }

  if (query.status && String(query.status).trim()) {
    switch (String(query.status).trim()) {
      case 'Upcoming':
        filter.startDate = { ...(filter.startDate || {}), $gt: todayEnd };
        break;
      case 'Completed':
        filter.endDate = { ...(filter.endDate || {}), $lt: todayStart };
        break;
      case 'Expiring Soon':
        filter.startDate = { ...(filter.startDate || {}), $lte: todayEnd };
        filter.endDate = { ...(filter.endDate || {}), $gte: todayStart, $lte: next7DaysEnd };
        break;
      case 'Active':
        filter.startDate = { ...(filter.startDate || {}), $lte: todayEnd };
        filter.endDate = { ...(filter.endDate || {}), $gt: next7DaysEnd };
        break;
      default:
        break;
    }
  }

  if (query.startFrom) {
    const d = startOfDayIST(new Date(query.startFrom));
    if (!Number.isNaN(d.getTime())) {
      filter.startDate = { ...(filter.startDate || {}), $gte: d };
    }
  }
  if (query.startTo) {
    const d = endOfDayIST(new Date(query.startTo));
    if (!Number.isNaN(d.getTime())) {
      filter.startDate = { ...(filter.startDate || {}), $lte: d };
    }
  }
  if (query.endFrom) {
    const d = startOfDayIST(new Date(query.endFrom));
    if (!Number.isNaN(d.getTime())) {
      filter.endDate = { ...(filter.endDate || {}), $gte: d };
    }
  }
  if (query.endTo) {
    const d = endOfDayIST(new Date(query.endTo));
    if (!Number.isNaN(d.getTime())) {
      filter.endDate = { ...(filter.endDate || {}), $lte: d };
    }
  }
  if (query.regFrom) {
    const d = startOfDayIST(new Date(query.regFrom));
    if (!Number.isNaN(d.getTime())) {
      filter.registrationDate = { ...(filter.registrationDate || {}), $gte: d };
    }
  }
  if (query.regTo) {
    const d = endOfDayIST(new Date(query.regTo));
    if (!Number.isNaN(d.getTime())) {
      filter.registrationDate = { ...(filter.registrationDate || {}), $lte: d };
    }
  }

  return filter;
}

const ALLOWED_SORT_FIELDS = {
  studentName: 'studentName',
  mobileNumber: 'mobileNumber',
  email: 'email',
  collegeName: 'collegeName',
  department: 'department',
  city: 'city',
  startDate: 'startDate',
  endDate: 'endDate',
  durationDays: 'durationDays',
  registrationDate: 'registrationDate',
  status: 'status',
};

export async function exportInterns(query = {}) {
  const sortField = ALLOWED_SORT_FIELDS[query.sortBy] || 'registrationDate';
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;
  const filter = buildInternFilterQuery(query);

  const items = await Intern.find(filter)
    .populate('domain', 'name isActive')
    .sort({ [sortField]: sortDirection, _id: -1 })
    .lean();

  return items.map((doc) => formatInternRecord(doc));
}

export async function listInterns(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 10));
  const sortField = ALLOWED_SORT_FIELDS[query.sortBy] || 'registrationDate';
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;

  const filter = buildInternFilterQuery(query);
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Intern.find(filter)
      .populate('domain', 'name isActive')
      .sort({ [sortField]: sortDirection, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Intern.countDocuments(filter),
  ]);

  return {
    items: items.map((doc) => formatInternRecord(doc)),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getInternFilterOptions() {
  const [colleges, departments, academicYears, cities, domains] = await Promise.all([
    Intern.distinct('collegeName'),
    Intern.distinct('department'),
    Intern.distinct('academicYear'),
    Intern.distinct('city'),
    InternshipDomain.find().sort({ name: 1 }).select('name isActive').lean(),
  ]);

  return {
    colleges: colleges.filter(Boolean).sort((a, b) => a.localeCompare(b)),
    departments: departments.filter(Boolean).sort((a, b) => a.localeCompare(b)),
    academicYears: academicYears.filter(Boolean).sort((a, b) => a.localeCompare(b)),
    cities: cities.filter(Boolean).sort((a, b) => a.localeCompare(b)),
    domains: domains.map((d) => ({ id: String(d._id), name: d.name, isActive: d.isActive })),
  };
}

export async function getInternById(id) {
  const doc = await Intern.findById(id).populate('domain', 'name isActive').lean();
  if (!doc) {
    throw new ApiError(404, 'Intern record not found', 'INTERN_NOT_FOUND');
  }
  return formatInternRecord(doc);
}

export async function createIntern(payload, adminId) {
  const domain = await InternshipDomain.findById(payload.domain);
  if (!domain) {
    throw new ApiError(400, 'Selected internship domain does not exist', 'INVALID_DOMAIN');
  }
  if (!domain.isActive) {
    throw new ApiError(400, `Internship domain "${domain.name}" is currently inactive`, 'INACTIVE_DOMAIN');
  }

  const startDate = startOfDayIST(new Date(payload.startDate));
  const endDate = startOfDayIST(new Date(payload.endDate));
  if (endDate.getTime() < startDate.getTime()) {
    throw new ApiError(400, 'Internship end date cannot be earlier than start date', 'INVALID_DATE_RANGE');
  }

  const durationDays = diffDaysIST(startDate, endDate) + 1;
  const status = computeInternStatus(startDate, endDate);
  const internCode = await generateInternCode();

  const intern = await Intern.create({
    internCode,
    studentName: payload.studentName,
    mobileNumber: payload.mobileNumber,
    email: payload.email,
    collegeName: payload.collegeName,
    academicYear: payload.academicYear,
    department: payload.department,
    domain: domain._id,
    city: payload.city,
    startDate,
    endDate,
    durationDays,
    registrationDate: new Date(),
    status,
    certificateStatus: payload.certificateStatus || 'Not Issued',
    notes: payload.notes || '',
    statusHistory: [
      {
        status,
        changedAt: new Date(),
        note: `Intern registered under ${domain.name} (${durationDays} days)`,
      },
    ],
    createdBy: adminId,
  });

  await intern.populate('domain', 'name isActive');

  await recordActivity({
    action: 'INTERN_CREATED',
    entityType: 'Intern',
    entityId: intern._id,
    entityLabel: `${intern.studentName} (${intern.internCode})`,
    description: `Registered intern ${intern.studentName} in ${domain.name}`,
    metadata: { internCode: intern.internCode, domain: domain.name, durationDays },
    performedBy: adminId,
  });

  return formatInternRecord(intern.toObject());
}

export async function updateIntern(id, payload, adminId) {
  const intern = await Intern.findById(id);
  if (!intern) {
    throw new ApiError(404, 'Intern record not found', 'INTERN_NOT_FOUND');
  }

  const domain = await InternshipDomain.findById(payload.domain);
  if (!domain) {
    throw new ApiError(400, 'Selected internship domain does not exist', 'INVALID_DOMAIN');
  }
  if (!domain.isActive && String(intern.domain) !== String(domain._id)) {
    throw new ApiError(400, `Cannot reassign to inactive domain "${domain.name}"`, 'INACTIVE_DOMAIN');
  }

  const startDate = startOfDayIST(new Date(payload.startDate));
  const endDate = startOfDayIST(new Date(payload.endDate));
  if (endDate.getTime() < startDate.getTime()) {
    throw new ApiError(400, 'Internship end date cannot be earlier than start date', 'INVALID_DATE_RANGE');
  }

  const durationDays = diffDaysIST(startDate, endDate) + 1;
  const newStatus = computeInternStatus(startDate, endDate);
  const previousStatus = intern.status;

  intern.studentName = payload.studentName;
  intern.mobileNumber = payload.mobileNumber;
  intern.email = payload.email;
  intern.collegeName = payload.collegeName;
  intern.academicYear = payload.academicYear;
  intern.department = payload.department;
  intern.domain = domain._id;
  intern.city = payload.city;
  intern.startDate = startDate;
  intern.endDate = endDate;
  intern.durationDays = durationDays;
  intern.status = newStatus;
  intern.certificateStatus = payload.certificateStatus || intern.certificateStatus;
  intern.notes = payload.notes ?? '';

  if (previousStatus !== newStatus) {
    intern.statusHistory.push({
      status: newStatus,
      changedAt: new Date(),
      note: `Status transitioned from ${previousStatus} to ${newStatus} after profile update`,
    });
  }

  await intern.save();
  await intern.populate('domain', 'name isActive');

  await recordActivity({
    action: 'INTERN_UPDATED',
    entityType: 'Intern',
    entityId: intern._id,
    entityLabel: `${intern.studentName} (${intern.internCode})`,
    description: `Updated intern profile for ${intern.studentName}`,
    metadata: { status: newStatus, durationDays },
    performedBy: adminId,
  });

  return formatInternRecord(intern.toObject());
}

export async function deleteIntern(id, adminId) {
  const intern = await Intern.findById(id);
  if (!intern) {
    throw new ApiError(404, 'Intern record not found', 'INTERN_NOT_FOUND');
  }

  const label = `${intern.studentName} (${intern.internCode})`;
  await intern.deleteOne();

  await recordActivity({
    action: 'INTERN_DELETED',
    entityType: 'Intern',
    entityId: intern._id,
    entityLabel: label,
    description: `Deleted intern record ${label}`,
    performedBy: adminId,
  });
}
