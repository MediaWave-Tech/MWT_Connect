import { Intern, computeInternStatus } from '../models/Intern.js';
import { Notification } from '../models/Notification.js';
import { Project } from '../models/Project.js';
import { ApiError } from '../utils/ApiError.js';
import { diffDaysIST, toISTDateString } from '../utils/dateIST.js';

async function upsertNotification({
  eventKey,
  category,
  type,
  severity,
  title,
  message,
  entityType,
  entityId,
  triggerDateIST,
}) {
  const result = await Notification.updateOne(
    { eventKey },
    {
      $setOnInsert: {
        eventKey,
        category,
        type,
        severity,
        title,
        message,
        entityType,
        entityId,
        triggerDateIST,
        isRead: false,
        readAt: null,
      },
    },
    { upsert: true }
  );
  return result.upsertedCount > 0 ? 1 : 0;
}

export async function generateSmartReminders(referenceDate = new Date()) {
  const todayIST = toISTDateString(referenceDate);
  let generatedCount = 0;

  const [interns, projects] = await Promise.all([
    Intern.find().populate('domain', 'name').lean(),
    Project.find().populate('client', 'clientName').lean(),
  ]);

  // 1. Sync intern statuses & evaluate intern reminder conditions
  const internStatusUpdates = [];
  for (const intern of interns) {
    const computedStatus = computeInternStatus(intern.startDate, intern.endDate, referenceDate);
    if (intern.status !== computedStatus) {
      internStatusUpdates.push({
        updateOne: {
          filter: { _id: intern._id },
          update: {
            $set: { status: computedStatus },
            $push: {
              statusHistory: {
                status: computedStatus,
                changedAt: new Date(),
                note: `Automatic IST lifecycle update (${todayIST})`,
              },
            },
          },
        },
      });
    }

    const startStr = toISTDateString(intern.startDate);
    const endStr = toISTDateString(intern.endDate);
    const daysToStart = diffDaysIST(referenceDate, intern.startDate);
    const daysToEnd = diffDaysIST(referenceDate, intern.endDate);
    const domainName = intern.domain?.name || 'Internship';

    if (daysToStart >= 1 && daysToStart <= 3) {
      generatedCount += await upsertNotification({
        eventKey: `INTERN_STARTING_SOON:${intern._id}:${startStr}`,
        category: 'intern',
        type: 'INTERN_STARTING_SOON',
        severity: 'info',
        title: `Internship Starting Soon: ${intern.studentName}`,
        message: `${intern.studentName} (${domainName}) starts in ${daysToStart} day${daysToStart === 1 ? '' : 's'} on ${startStr}.`,
        entityType: 'Intern',
        entityId: intern._id,
        triggerDateIST: todayIST,
      });
    }

    if (daysToStart <= 0 && daysToEnd >= 1 && daysToEnd <= 7) {
      generatedCount += await upsertNotification({
        eventKey: `INTERN_EXPIRING_SOON:${intern._id}:${endStr}`,
        category: 'intern',
        type: 'INTERN_EXPIRING_SOON',
        severity: 'warning',
        title: `Internship Expiring Soon: ${intern.studentName}`,
        message: `${intern.studentName}'s ${domainName} internship ends in ${daysToEnd} day${daysToEnd === 1 ? '' : 's'} (${endStr}).`,
        entityType: 'Intern',
        entityId: intern._id,
        triggerDateIST: todayIST,
      });
    }

    if (daysToEnd === 0) {
      generatedCount += await upsertNotification({
        eventKey: `INTERN_COMPLETION_TODAY:${intern._id}:${endStr}`,
        category: 'intern',
        type: 'INTERN_COMPLETION_TODAY',
        severity: 'warning',
        title: `Internship Completion Today: ${intern.studentName}`,
        message: `${intern.studentName} reaches internship completion date today (${endStr}).`,
        entityType: 'Intern',
        entityId: intern._id,
        triggerDateIST: todayIST,
      });
    }

    if (daysToEnd < 0 && intern.certificateStatus !== 'Issued') {
      const overdueDays = Math.abs(daysToEnd);
      generatedCount += await upsertNotification({
        eventKey: `INTERN_OVERDUE:${intern._id}:${endStr}`,
        category: 'intern',
        type: 'INTERN_OVERDUE',
        severity: 'critical',
        title: `Internship Overdue / Pending Closure: ${intern.studentName}`,
        message: `${intern.studentName}'s internship ended ${overdueDays} day${overdueDays === 1 ? '' : 's'} ago (${endStr}) and certificate status is "${intern.certificateStatus}".`,
        entityType: 'Intern',
        entityId: intern._id,
        triggerDateIST: todayIST,
      });
    }
  }

  if (internStatusUpdates.length > 0) {
    await Intern.bulkWrite(internStatusUpdates);
  }

  // 2. Evaluate project reminder conditions
  for (const project of projects) {
    const endStr = toISTDateString(project.expectedCompletionDate);
    const clientName = project.client?.clientName || 'Client';

    if (project.status === 'Completed') {
      const completedDateStr = toISTDateString(project.actualCompletionDate || project.updatedAt || referenceDate);
      generatedCount += await upsertNotification({
        eventKey: `PROJECT_COMPLETED:${project._id}:${completedDateStr}`,
        category: 'project',
        type: 'PROJECT_COMPLETED',
        severity: 'success',
        title: `Project Completed: ${project.projectTitle}`,
        message: `Project "${project.projectTitle}" for ${clientName} is marked Completed.`,
        entityType: 'Project',
        entityId: project._id,
        triggerDateIST: todayIST,
      });
      continue;
    }

    if (project.status === 'Cancelled') {
      continue;
    }

    const daysToDeadline = diffDaysIST(referenceDate, project.expectedCompletionDate);

    if (daysToDeadline >= 1 && daysToDeadline <= 7) {
      generatedCount += await upsertNotification({
        eventKey: `PROJECT_DEADLINE_UPCOMING:${project._id}:${endStr}`,
        category: 'project',
        type: 'PROJECT_DEADLINE_UPCOMING',
        severity: 'warning',
        title: `Upcoming Project Deadline: ${project.projectTitle}`,
        message: `"${project.projectTitle}" (${clientName}) is due in ${daysToDeadline} day${daysToDeadline === 1 ? '' : 's'} on ${endStr}.`,
        entityType: 'Project',
        entityId: project._id,
        triggerDateIST: todayIST,
      });
    }

    if (daysToDeadline === 0) {
      generatedCount += await upsertNotification({
        eventKey: `PROJECT_DEADLINE_TODAY:${project._id}:${endStr}`,
        category: 'project',
        type: 'PROJECT_DEADLINE_TODAY',
        severity: 'warning',
        title: `Project Deadline Today: ${project.projectTitle}`,
        message: `"${project.projectTitle}" (${clientName}) has its expected completion date today (${endStr}).`,
        entityType: 'Project',
        entityId: project._id,
        triggerDateIST: todayIST,
      });
    }

    if (daysToDeadline < 0) {
      const overdueDays = Math.abs(daysToDeadline);
      generatedCount += await upsertNotification({
        eventKey: `PROJECT_OVERDUE:${project._id}:${endStr}`,
        category: 'project',
        type: 'PROJECT_OVERDUE',
        severity: 'critical',
        title: `Overdue Project: ${project.projectTitle}`,
        message: `"${project.projectTitle}" (${clientName}) is ${overdueDays} day${overdueDays === 1 ? '' : 's'} past its expected completion date (${endStr}).`,
        entityType: 'Project',
        entityId: project._id,
        triggerDateIST: todayIST,
      });
    }
  }

  return {
    scannedAtIST: todayIST,
    generatedCount,
  };
}

export async function listNotifications(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 15));
  const skip = (page - 1) * limit;

  const filter = {};
  if (query.category && ['intern', 'project'].includes(String(query.category))) {
    filter.category = String(query.category);
  }
  if (query.unreadOnly === 'true') {
    filter.isRead = false;
  }

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ isRead: 1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ isRead: false }),
  ]);

  return {
    notifications: items.map((item) => ({
      id: String(item._id),
      category: item.category,
      type: item.type,
      severity: item.severity,
      title: item.title,
      message: item.message,
      entityType: item.entityType,
      entityId: String(item.entityId),
      triggerDateIST: item.triggerDateIST,
      isRead: item.isRead,
      readAt: item.readAt,
      createdAt: item.createdAt,
    })),
    unreadCount,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function markNotificationRead(id) {
  const doc = await Notification.findById(id);
  if (!doc) {
    throw new ApiError(404, 'Notification not found', 'NOTIFICATION_NOT_FOUND');
  }
  if (!doc.isRead) {
    doc.isRead = true;
    doc.readAt = new Date();
    await doc.save();
  }
  return {
    id: String(doc._id),
    isRead: doc.isRead,
    readAt: doc.readAt,
  };
}

export async function markAllNotificationsRead() {
  const result = await Notification.updateMany(
    { isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { modifiedCount: result.modifiedCount };
}
