import { ActivityLog } from '../models/ActivityLog.js';
import { endOfDayIST, startOfDayIST } from '../utils/dateIST.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function recordActivity({
  action,
  entityType,
  entityId,
  entityLabel,
  description,
  metadata = null,
  performedBy,
}) {
  return ActivityLog.create({
    action,
    entityType,
    entityId,
    entityLabel,
    description,
    metadata,
    performedBy,
  });
}

export async function listActivityLogs(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const filter = {};
  if (query.action && String(query.action).trim()) {
    filter.action = String(query.action).trim();
  }
  if (query.entityType && String(query.entityType).trim()) {
    filter.entityType = String(query.entityType).trim();
  }
  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(escapeRegex(String(query.search).trim()), 'i');
    filter.$or = [{ entityLabel: regex }, { description: regex }];
  }
  if (query.from) {
    const d = startOfDayIST(new Date(query.from));
    if (!Number.isNaN(d.getTime())) {
      filter.createdAt = { ...(filter.createdAt || {}), $gte: d };
    }
  }
  if (query.to) {
    const d = endOfDayIST(new Date(query.to));
    if (!Number.isNaN(d.getTime())) {
      filter.createdAt = { ...(filter.createdAt || {}), $lte: d };
    }
  }

  const [items, total] = await Promise.all([
    ActivityLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('performedBy', 'name email')
      .lean(),
    ActivityLog.countDocuments(filter),
  ]);

  return {
    logs: items.map((item) => ({
      id: String(item._id),
      action: item.action,
      entityType: item.entityType,
      entityId: String(item.entityId),
      entityLabel: item.entityLabel,
      description: item.description,
      metadata: item.metadata,
      performedBy: item.performedBy
        ? { name: item.performedBy.name, email: item.performedBy.email }
        : { name: 'System', email: '' },
      createdAt: item.createdAt,
    })),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}
