import { Client } from '../models/Client.js';
import { Intern, computeInternStatus } from '../models/Intern.js';
import { InternshipDomain } from '../models/InternshipDomain.js';
import { Project } from '../models/Project.js';
import { ApiError } from '../utils/ApiError.js';
import { IST_TIMEZONE, endOfDayIST, startOfDayIST, toISTDateString } from '../utils/dateIST.js';

function buildDateFilter(field, from, to) {
  const filter = {};
  if (from) {
    const start = startOfDayIST(new Date(from));
    if (!Number.isNaN(start.getTime())) {
      filter[field] = { ...(filter[field] || {}), $gte: start };
    }
  }
  if (to) {
    const end = endOfDayIST(new Date(to));
    if (!Number.isNaN(end.getTime())) {
      filter[field] = { ...(filter[field] || {}), $lte: end };
    }
  }
  return filter;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatMonthKey(key) {
  const [y, m] = key.split('-').map(Number);
  if (!y || !m) return key;
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

export async function getReportsOverview({ from, to } = {}, referenceDate = new Date()) {
  const internFilter = buildDateFilter('registrationDate', from, to);
  const clientFilter = buildDateFilter('registrationDate', from, to);
  const projectFilter = buildDateFilter('startDate', from, to);

  const [interns, domains, clients, projects] = await Promise.all([
    Intern.find(internFilter).populate('domain', 'name isActive').sort({ registrationDate: -1 }).lean(),
    InternshipDomain.find().sort({ name: 1 }).lean(),
    Client.find(clientFilter).sort({ registrationDate: -1 }).lean(),
    Project.find(projectFilter)
      .populate('client', 'clientCode clientName contactNumber email')
      .sort({ pendingAmount: -1, createdAt: -1 })
      .lean(),
  ]);

  // 1-3. Internship summary (live IST status)
  const internshipSummary = {
    totalRegistrations: interns.length,
    upcoming: 0,
    active: 0,
    expiringSoon: 0,
    completed: 0,
  };

  const domainMap = new Map(
    domains.map((d) => [
      String(d._id),
      { domainId: String(d._id), name: d.name, isActive: d.isActive, total: 0, active: 0, completed: 0 },
    ])
  );
  const collegeMap = new Map();
  const internMonthMap = new Map();

  for (const intern of interns) {
    const liveStatus = computeInternStatus(intern.startDate, intern.endDate, referenceDate);
    if (liveStatus === 'Upcoming') internshipSummary.upcoming += 1;
    else if (liveStatus === 'Completed') internshipSummary.completed += 1;
    else if (liveStatus === 'Expiring Soon') {
      internshipSummary.expiringSoon += 1;
      internshipSummary.active += 1;
    } else {
      internshipSummary.active += 1;
    }

    const isActiveBucket = liveStatus === 'Active' || liveStatus === 'Expiring Soon';
    const isCompletedBucket = liveStatus === 'Completed';

    // Domain-wise
    const domId = intern.domain ? String(intern.domain._id || intern.domain) : 'unassigned';
    if (!domainMap.has(domId)) {
      domainMap.set(domId, {
        domainId: domId,
        name: intern.domain?.name || 'Unassigned',
        isActive: intern.domain?.isActive ?? true,
        total: 0,
        active: 0,
        completed: 0,
      });
    }
    const domEntry = domainMap.get(domId);
    domEntry.total += 1;
    if (isActiveBucket) domEntry.active += 1;
    if (isCompletedBucket) domEntry.completed += 1;

    // College-wise
    const collegeKey = intern.collegeName || 'Unspecified';
    if (!collegeMap.has(collegeKey)) {
      collegeMap.set(collegeKey, { collegeName: collegeKey, count: 0, activeCount: 0, completedCount: 0 });
    }
    const colEntry = collegeMap.get(collegeKey);
    colEntry.count += 1;
    if (isActiveBucket) colEntry.activeCount += 1;
    if (isCompletedBucket) colEntry.completedCount += 1;

    // Monthly internship stats (IST)
    const regKey = toISTDateString(intern.registrationDate).slice(0, 7);
    internMonthMap.set(regKey, (internMonthMap.get(regKey) || 0) + 1);
  }

  const domainWiseRegistrations = Array.from(domainMap.values()).sort((a, b) => b.total - a.total);
  const collegeWiseRegistrations = Array.from(collegeMap.values()).sort((a, b) => b.count - a.count);
  const monthlyInternshipStats = Array.from(internMonthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, count]) => ({
      monthKey,
      label: formatMonthKey(monthKey),
      count,
    }));

  // 7. Client registration statistics
  const clientMonthMap = new Map();
  for (const client of clients) {
    const regKey = toISTDateString(client.registrationDate).slice(0, 7);
    clientMonthMap.set(regKey, (clientMonthMap.get(regKey) || 0) + 1);
  }
  const clientRegistrationStats = {
    totalClients: clients.length,
    monthly: Array.from(clientMonthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([monthKey, count]) => ({
        monthKey,
        label: formatMonthKey(monthKey),
        count,
      })),
  };

  // 8-10. Project status, cost, and pending payments
  const statusBuckets = ['Planning', 'In Progress', 'On Hold', 'Completed', 'Cancelled'];
  const statusMap = new Map(
    statusBuckets.map((s) => [s, { status: s, count: 0, totalCost: 0, totalPaid: 0, totalPending: 0 }])
  );

  let totalProjectCost = 0;
  let totalAmountPaid = 0;
  let totalPendingAmount = 0;
  const projectCostItems = [];
  const pendingPaymentItems = [];

  for (const p of projects) {
    const cost = p.projectCost || 0;
    const paid = p.amountPaid || 0;
    const pending = p.pendingAmount || 0;

    totalProjectCost += cost;
    totalAmountPaid += paid;
    totalPendingAmount += pending;

    const st = statusMap.get(p.status) || {
      status: p.status,
      count: 0,
      totalCost: 0,
      totalPaid: 0,
      totalPending: 0,
    };
    st.count += 1;
    st.totalCost += cost;
    st.totalPaid += paid;
    st.totalPending += pending;
    statusMap.set(p.status, st);

    const row = {
      id: String(p._id),
      projectCode: p.projectCode,
      projectTitle: p.projectTitle,
      clientId: p.client ? String(p.client._id) : '',
      clientName: p.client?.clientName || 'Unknown',
      contactNumber: p.client?.contactNumber || '',
      startDate: p.startDate,
      expectedCompletionDate: p.expectedCompletionDate,
      status: p.status,
      projectCost: cost,
      amountPaid: paid,
      pendingAmount: pending,
    };
    projectCostItems.push(row);
    if (pending > 0 && p.status !== 'Cancelled') {
      pendingPaymentItems.push(row);
    }
  }

  return {
    timezone: IST_TIMEZONE,
    filters: { from: from || null, to: to || null },
    internshipSummary,
    domainWiseRegistrations,
    collegeWiseRegistrations,
    monthlyInternshipStats,
    clientRegistrationStats,
    projectStatusReport: Array.from(statusMap.values()),
    projectCostReport: {
      totalProjects: projects.length,
      totalProjectCost,
      totalAmountPaid,
      totalPendingAmount,
      averageProjectCost: projects.length > 0 ? Math.round(totalProjectCost / projects.length) : 0,
      items: projectCostItems,
    },
    pendingPaymentReport: {
      totalPendingProjects: pendingPaymentItems.length,
      totalPendingAmount: pendingPaymentItems.reduce((sum, item) => sum + item.pendingAmount, 0),
      items: pendingPaymentItems,
    },
  };
}

export async function buildReportExportData({ type, from, to }) {
  const overview = await getReportsOverview({ from, to });

  switch (type) {
    case 'domains':
      return {
        filenameBase: `mwt-report-domains-${toISTDateString()}`,
        sheetName: 'Domain Report',
        headers: [
          { key: 'name', label: 'Internship Domain' },
          { key: 'total', label: 'Total Registrations' },
          { key: 'active', label: 'Active' },
          { key: 'completed', label: 'Completed' },
        ],
        rows: overview.domainWiseRegistrations,
      };
    case 'colleges':
      return {
        filenameBase: `mwt-report-colleges-${toISTDateString()}`,
        sheetName: 'College Report',
        headers: [
          { key: 'collegeName', label: 'College Name' },
          { key: 'count', label: 'Total Registrations' },
          { key: 'activeCount', label: 'Active' },
          { key: 'completedCount', label: 'Completed' },
        ],
        rows: overview.collegeWiseRegistrations,
      };
    case 'monthly-internships':
      return {
        filenameBase: `mwt-report-monthly-internships-${toISTDateString()}`,
        sheetName: 'Monthly Interns',
        headers: [
          { key: 'monthKey', label: 'Month (IST)' },
          { key: 'label', label: 'Period' },
          { key: 'count', label: 'Registrations' },
        ],
        rows: overview.monthlyInternshipStats,
      };
    case 'monthly-clients':
      return {
        filenameBase: `mwt-report-monthly-clients-${toISTDateString()}`,
        sheetName: 'Monthly Clients',
        headers: [
          { key: 'monthKey', label: 'Month (IST)' },
          { key: 'label', label: 'Period' },
          { key: 'count', label: 'Registrations' },
        ],
        rows: overview.clientRegistrationStats.monthly,
      };
    case 'project-status':
      return {
        filenameBase: `mwt-report-project-status-${toISTDateString()}`,
        sheetName: 'Project Status',
        headers: [
          { key: 'status', label: 'Project Status' },
          { key: 'count', label: 'Projects' },
          { key: 'totalCost', label: 'Total Cost (INR)' },
          { key: 'totalPaid', label: 'Amount Paid (INR)' },
          { key: 'totalPending', label: 'Pending Amount (INR)' },
        ],
        rows: overview.projectStatusReport,
      };
    case 'project-costs':
      return {
        filenameBase: `mwt-report-project-costs-${toISTDateString()}`,
        sheetName: 'Project Costs',
        headers: [
          { key: 'projectCode', label: 'Project Code' },
          { key: 'projectTitle', label: 'Project Title' },
          { key: 'clientName', label: 'Client Name' },
          { key: 'status', label: 'Status' },
          { key: 'projectCost', label: 'Project Cost (INR)' },
          { key: 'amountPaid', label: 'Amount Paid (INR)' },
          { key: 'pendingAmount', label: 'Pending Amount (INR)' },
        ],
        rows: overview.projectCostReport.items,
      };
    case 'pending-payments':
      return {
        filenameBase: `mwt-report-pending-payments-${toISTDateString()}`,
        sheetName: 'Pending Payments',
        headers: [
          { key: 'projectCode', label: 'Project Code' },
          { key: 'projectTitle', label: 'Project Title' },
          { key: 'clientName', label: 'Client Name' },
          { key: 'contactNumber', label: 'Contact Number' },
          { key: 'status', label: 'Project Status' },
          { key: 'projectCost', label: 'Project Cost (INR)' },
          { key: 'amountPaid', label: 'Amount Paid (INR)' },
          { key: 'pendingAmount', label: 'Pending Amount (INR)' },
        ],
        rows: overview.pendingPaymentReport.items,
      };
    default:
      throw new ApiError(400, 'Invalid report export type', 'INVALID_REPORT_TYPE');
  }
}
