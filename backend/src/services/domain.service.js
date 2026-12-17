import { Intern } from '../models/Intern.js';
import { InternshipDomain } from '../models/InternshipDomain.js';
import { ApiError } from '../utils/ApiError.js';
import { recordActivity } from './activityLog.service.js';

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function listDomains({ activeOnly = false, search = '' } = {}) {
  const filter = {};
  if (activeOnly) {
    filter.isActive = true;
  }
  if (search && search.trim()) {
    filter.name = { $regex: search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  }

  const [domains, internCounts] = await Promise.all([
    InternshipDomain.find(filter).sort({ name: 1 }).lean(),
    Intern.aggregate([{ $group: { _id: '$domain', count: { $sum: 1 } } }]),
  ]);

  const countMap = new Map(internCounts.map((item) => [String(item._id), item.count]));

  return domains.map((domain) => ({
    id: String(domain._id),
    name: domain.name,
    slug: domain.slug,
    description: domain.description,
    isActive: domain.isActive,
    internCount: countMap.get(String(domain._id)) || 0,
    createdAt: domain.createdAt,
    updatedAt: domain.updatedAt,
  }));
}

export async function createDomain(payload, adminId) {
  const slug = slugify(payload.name);
  if (!slug) {
    throw new ApiError(400, 'Invalid domain name', 'INVALID_DOMAIN_NAME');
  }

  const existing = await InternshipDomain.findOne({
    $or: [{ slug }, { name: { $regex: `^${payload.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } }],
  });
  if (existing) {
    throw new ApiError(409, 'An internship domain with this name already exists', 'DUPLICATE_DOMAIN');
  }

  const domain = await InternshipDomain.create({
    name: payload.name,
    slug,
    description: payload.description || '',
    isActive: payload.isActive ?? true,
    createdBy: adminId,
  });

  await recordActivity({
    action: 'DOMAIN_CREATED',
    entityType: 'InternshipDomain',
    entityId: domain._id,
    entityLabel: domain.name,
    description: `Created internship domain "${domain.name}"`,
    performedBy: adminId,
  });

  return {
    id: String(domain._id),
    name: domain.name,
    slug: domain.slug,
    description: domain.description,
    isActive: domain.isActive,
    internCount: 0,
    createdAt: domain.createdAt,
    updatedAt: domain.updatedAt,
  };
}

export async function updateDomain(id, payload, adminId) {
  const domain = await InternshipDomain.findById(id);
  if (!domain) {
    throw new ApiError(404, 'Internship domain not found', 'DOMAIN_NOT_FOUND');
  }

  const slug = slugify(payload.name);
  const duplicate = await InternshipDomain.findOne({
    _id: { $ne: id },
    $or: [{ slug }, { name: { $regex: `^${payload.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } }],
  });
  if (duplicate) {
    throw new ApiError(409, 'Another domain with this name already exists', 'DUPLICATE_DOMAIN');
  }

  domain.name = payload.name;
  domain.slug = slug;
  domain.description = payload.description ?? domain.description;
  if (typeof payload.isActive === 'boolean') {
    domain.isActive = payload.isActive;
  }

  await domain.save();

  await recordActivity({
    action: 'DOMAIN_UPDATED',
    entityType: 'InternshipDomain',
    entityId: domain._id,
    entityLabel: domain.name,
    description: `Updated internship domain "${domain.name}"`,
    performedBy: adminId,
  });

  const internCount = await Intern.countDocuments({ domain: domain._id });

  return {
    id: String(domain._id),
    name: domain.name,
    slug: domain.slug,
    description: domain.description,
    isActive: domain.isActive,
    internCount,
    createdAt: domain.createdAt,
    updatedAt: domain.updatedAt,
  };
}

export async function toggleDomainStatus(id, adminId) {
  const domain = await InternshipDomain.findById(id);
  if (!domain) {
    throw new ApiError(404, 'Internship domain not found', 'DOMAIN_NOT_FOUND');
  }

  domain.isActive = !domain.isActive;
  await domain.save();

  await recordActivity({
    action: 'DOMAIN_UPDATED',
    entityType: 'InternshipDomain',
    entityId: domain._id,
    entityLabel: domain.name,
    description: `${domain.isActive ? 'Activated' : 'Deactivated'} internship domain "${domain.name}"`,
    performedBy: adminId,
  });

  const internCount = await Intern.countDocuments({ domain: domain._id });
  return {
    id: String(domain._id),
    name: domain.name,
    slug: domain.slug,
    description: domain.description,
    isActive: domain.isActive,
    internCount,
    createdAt: domain.createdAt,
    updatedAt: domain.updatedAt,
  };
}

export async function deleteDomain(id, adminId) {
  const domain = await InternshipDomain.findById(id);
  if (!domain) {
    throw new ApiError(404, 'Internship domain not found', 'DOMAIN_NOT_FOUND');
  }

  const assignedCount = await Intern.countDocuments({ domain: domain._id });
  if (assignedCount > 0) {
    throw new ApiError(
      409,
      `Cannot delete domain "${domain.name}" because ${assignedCount} intern(s) are assigned to it. Deactivate it instead.`,
      'DOMAIN_IN_USE'
    );
  }

  await domain.deleteOne();

  await recordActivity({
    action: 'DOMAIN_DELETED',
    entityType: 'InternshipDomain',
    entityId: domain._id,
    entityLabel: domain.name,
    description: `Deleted internship domain "${domain.name}"`,
    performedBy: adminId,
  });
}
