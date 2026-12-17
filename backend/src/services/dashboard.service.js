import { ActivityLog } from '../models/ActivityLog.js';
import { Client } from '../models/Client.js';
import { Intern, computeInternStatus } from '../models/Intern.js';
import { InternshipDomain } from '../models/InternshipDomain.js';
import { Notification } from '../models/Notification.js';
import { Project } from '../models/Project.js';
import {
  IST_TIMEZONE,
  addDaysIST,
  diffDaysIST,
  endOfDayIST,
  getLastNMonthsIST,
  startOfDayIST,
  toISTDateString,
} from '../utils/dateIST.js';

export async function getDashboardOverview(referenceDate = new Date()) {
  const todayStart = startOfDayIST(referenceDate);
  const todayEnd = endOfDayIST(referenceDate);
  const next7DaysEnd = endOfDayIST(addDaysIST(referenceDate, 7));
  const { months, rangeStart, rangeEnd } = getLastNMonthsIST(12, referenceDate);

  const [
    totalInterns,
    activeInterns,
    completedInternships,
    totalClients,
    totalProjects,
    activeProjects,
    todaysNewInterns,
    todaysNewClients,
    unreadNotifications,
    monthlyInternAgg,
    monthlyClientAgg,
    domainAgg,
    allDomains,
    recentInternsRaw,
    recentClientsRaw,
    upcomingInternRemindersRaw,
    expiredInternsRaw,
    upcomingProjectRemindersRaw,
    recentActivityRaw,
  ] = await Promise.all([
    Intern.countDocuments(),
    Intern.countDocuments({
      startDate: { $lte: todayEnd },
      endDate: { $gte: todayStart },
    }),
    Intern.countDocuments({
      endDate: { $lt: todayStart },
    }),
    Client.countDocuments(),
    Project.countDocuments(),
    Project.countDocuments({ status: 'In Progress' }),
    Intern.countDocuments({
      registrationDate: { $gte: todayStart, $lte: todayEnd },
    }),
    Client.countDocuments({
      registrationDate: { $gte: todayStart, $lte: todayEnd },
    }),
    Notification.countDocuments({ isRead: false }),
    Intern.aggregate([
      { $match: { registrationDate: { $gte: rangeStart, $lte: rangeEnd } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m',
              date: '$registrationDate',
              timezone: IST_TIMEZONE,
            },
          },
          count: { $sum: 1 },
        },
      },
    ]),
    Client.aggregate([
      { $match: { registrationDate: { $gte: rangeStart, $lte: rangeEnd } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m',
              date: '$registrationDate',
              timezone: IST_TIMEZONE,
            },
          },
          count: { $sum: 1 },
        },
      },
    ]),
    Intern.aggregate([
      {
        $group: {
          _id: '$domain',
          count: { $sum: 1 },
        },
      },
    ]),
    InternshipDomain.find().select('name isActive').lean(),
    Intern.find()
      .sort({ registrationDate: -1, createdAt: -1 })
      .limit(5)
      .populate('domain', 'name')
      .lean(),
    Client.find()
      .sort({ registrationDate: -1, createdAt: -1 })
      .limit(5)
      .lean(),
    Intern.find({
      endDate: { $gte: todayStart, $lte: next7DaysEnd },
    })
      .sort({ endDate: 1 })
      .limit(6)
      .populate('domain', 'name')
      .lean(),
    Intern.find({
      endDate: { $lt: todayStart },
    })
      .sort({ endDate: -1 })
      .limit(6)
      .populate('domain', 'name')
      .lean(),
    Project.find({
      expectedCompletionDate: { $gte: todayStart, $lte: next7DaysEnd },
      status: { $nin: ['Completed', 'Cancelled'] },
    })
      .sort({ expectedCompletionDate: 1 })
      .limit(6)
      .populate('client', 'clientName')
      .lean(),
    ActivityLog.find()
      .sort({ createdAt: -1 })
      .limit(8)
      .populate('performedBy', 'name email')
      .lean(),
  ]);

  const internMonthMap = new Map(monthlyInternAgg.map((item) => [item._id, item.count]));
  const clientMonthMap = new Map(monthlyClientAgg.map((item) => [item._id, item.count]));

  const monthlyInternRegistrations = months.map((m) => ({
    month: m.label,
    key: m.key,
    count: internMonthMap.get(m.key) || 0,
  }));

  const monthlyClientRegistrations = months.map((m) => ({
    month: m.label,
    key: m.key,
    count: clientMonthMap.get(m.key) || 0,
  }));

  const domainCountMap = new Map(domainAgg.map((d) => [String(d._id), d.count]));
  const domainDistribution = allDomains.map((d) => ({
    domainId: String(d._id),
    name: d.name,
    isActive: d.isActive,
    count: domainCountMap.get(String(d._id)) || 0,
  }));

  // Count projects per recent client
  const recentClientIds = recentClientsRaw.map((c) => c._id);
  const clientProjectCounts = recentClientIds.length
    ? await Project.aggregate([
        { $match: { client: { $in: recentClientIds } } },
        { $group: { _id: '$client', count: { $sum: 1 } } },
      ])
    : [];
  const projectCountByClient = new Map(clientProjectCounts.map((p) => [String(p._id), p.count]));

  return {
    timezone: IST_TIMEZONE,
    currentDateIST: toISTDateString(referenceDate),
    unreadNotifications,
    kpis: {
      totalInterns,
      activeInterns,
      completedInternships,
      totalClients,
      totalProjects,
      activeProjects,
      todaysNewInterns,
      todaysNewClients,
    },
    charts: {
      monthlyInternRegistrations,
      monthlyClientRegistrations,
      domainDistribution,
    },
    recentInterns: recentInternsRaw.map((item) => ({
      id: String(item._id),
      internCode: item.internCode,
      studentName: item.studentName,
      email: item.email,
      collegeName: item.collegeName,
      domainName: item.domain?.name || 'Unassigned',
      startDate: item.startDate,
      endDate: item.endDate,
      registrationDate: item.registrationDate,
      status: computeInternStatus(item.startDate, item.endDate, referenceDate),
    })),
    recentClients: recentClientsRaw.map((item) => ({
      id: String(item._id),
      clientCode: item.clientCode,
      clientName: item.clientName,
      contactNumber: item.contactNumber,
      email: item.email,
      projectCount: projectCountByClient.get(String(item._id)) || 0,
      registrationDate: item.registrationDate,
    })),
    upcomingInternReminders: upcomingInternRemindersRaw.map((item) => ({
      id: String(item._id),
      internCode: item.internCode,
      studentName: item.studentName,
      domainName: item.domain?.name || 'Unassigned',
      endDate: item.endDate,
      daysRemaining: diffDaysIST(referenceDate, item.endDate),
      status: computeInternStatus(item.startDate, item.endDate, referenceDate),
    })),
    expiredInterns: expiredInternsRaw.map((item) => ({
      id: String(item._id),
      internCode: item.internCode,
      studentName: item.studentName,
      domainName: item.domain?.name || 'Unassigned',
      endDate: item.endDate,
      certificateStatus: item.certificateStatus,
      daysExpired: Math.abs(diffDaysIST(referenceDate, item.endDate)),
    })),
    upcomingProjectReminders: upcomingProjectRemindersRaw.map((item) => ({
      id: String(item._id),
      projectCode: item.projectCode,
      projectTitle: item.projectTitle,
      clientName: item.client?.clientName || 'Unknown Client',
      expectedCompletionDate: item.expectedCompletionDate,
      daysRemaining: diffDaysIST(referenceDate, item.expectedCompletionDate),
      status: item.status,
      pendingAmount: item.pendingAmount,
    })),
    recentActivity: recentActivityRaw.map((item) => ({
      id: String(item._id),
      action: item.action,
      entityType: item.entityType,
      entityLabel: item.entityLabel,
      description: item.description,
      performedByName: item.performedBy?.name || 'System',
      createdAt: item.createdAt,
    })),
  };
}
