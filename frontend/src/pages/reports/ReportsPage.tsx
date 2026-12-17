import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileBarChart2, RotateCcw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, getStatusBadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Skeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { extractApiError } from '../../services/api';
import { reportService, type ReportsOverview } from '../../services/report.service';
import { downloadAuthenticatedExport } from '../../utils/exportUtils';
import { formatDateIST, formatINR } from '../../utils/formatters';

type ReportTab = 'internships' | 'clients-projects' | 'financials';

export function ReportsPage() {
  const toast = useToast();
  const [data, setData] = useState<ReportsOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ReportTab>('internships');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [exportingKey, setExportingKey] = useState<string | null>(null);

  const loadReports = useCallback(
    async (range?: { from?: string; to?: string }) => {
      setIsLoading(true);
      try {
        const res = await reportService.getOverview({
          from: range?.from || undefined,
          to: range?.to || undefined,
        });
        setData(res);
      } catch (err) {
        toast.error('Failed to load reports', extractApiError(err));
      } finally {
        setIsLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleApplyRange = (e: React.FormEvent) => {
    e.preventDefault();
    if (from && to && new Date(to) < new Date(from)) {
      toast.error('Invalid date range', '"To" date cannot be earlier than "From" date.');
      return;
    }
    loadReports({ from, to });
  };

  const handleReset = () => {
    setFrom('');
    setTo('');
    loadReports({});
  };

  const handleExport = async (type: string, format: 'csv' | 'excel') => {
    const key = `${type}-${format}`;
    setExportingKey(key);
    try {
      await downloadAuthenticatedExport(
        '/reports/export',
        {
          type,
          format,
          from: from || undefined,
          to: to || undefined,
        },
        `mwt-${type}.${format === 'excel' ? 'xls' : 'csv'}`
      );
      toast.success('Report exported', `Downloaded ${type} report (${format.toUpperCase()}).`);
    } catch (err) {
      toast.error('Export failed', extractApiError(err));
    } finally {
      setExportingKey(null);
    }
  };

  const ExportButtons = ({ type }: { type: string }) => (
    <div className="flex items-center gap-1.5">
      <Button
        variant="outline"
        size="sm"
        leftIcon={<Download className="h-3.5 w-3.5" />}
        onClick={() => handleExport(type, 'csv')}
        isLoading={exportingKey === `${type}-csv`}
      >
        CSV
      </Button>
      <Button
        variant="outline"
        size="sm"
        leftIcon={<Download className="h-3.5 w-3.5" />}
        onClick={() => handleExport(type, 'excel')}
        isLoading={exportingKey === `${type}-excel`}
      >
        Excel
      </Button>
    </div>
  );

  return (
    <DashboardLayout
      title="Reports & Analytics"
      subtitle="Operational, domain, college, client, and financial reporting in Asia/Kolkata"
    >
      {/* Date Range Filter */}
      <Card className="p-4">
        <form onSubmit={handleApplyRange} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="w-full sm:w-48">
            <Input
              label="From Date (IST)"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </div>
          <div className="w-full sm:w-48">
            <Input
              label="To Date (IST)"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <Button type="submit" size="md">
              Apply Filter
            </Button>
            {(from || to) && (
              <Button
                type="button"
                variant="outline"
                size="md"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={handleReset}
              >
                Reset
              </Button>
            )}
          </div>
          <p className="text-xs text-slate-400 sm:ml-auto">
            Interns & Clients filter by Registration Date; Projects filter by Start Date.
          </p>
        </form>
      </Card>

      {/* Summary KPI strip */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {isLoading || !data ? (
          Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx} className="p-4">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="mt-2 h-7 w-14" />
            </Card>
          ))
        ) : (
          <>
            <Card className="p-4">
              <p className="text-xs text-slate-500">Intern Registrations</p>
              <p className="mt-1.5 text-xl font-semibold text-slate-900">
                {data.internshipSummary.totalRegistrations}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">Active Internships</p>
              <p className="mt-1.5 text-xl font-semibold text-emerald-700">
                {data.internshipSummary.active}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">Completed Internships</p>
              <p className="mt-1.5 text-xl font-semibold text-slate-900">
                {data.internshipSummary.completed}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">Client Registrations</p>
              <p className="mt-1.5 text-xl font-semibold text-slate-900">
                {data.clientRegistrationStats.totalClients}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">Total Project Value</p>
              <p className="mt-1.5 text-xl font-semibold text-slate-900">
                {formatINR(data.projectCostReport.totalProjectCost)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">Pending Payments</p>
              <p className="mt-1.5 text-xl font-semibold text-amber-700">
                {formatINR(data.pendingPaymentReport.totalPendingAmount)}
              </p>
            </Card>
          </>
        )}
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {(
          [
            { id: 'internships', label: 'Internship, Domain & College Reports' },
            { id: 'clients-projects', label: 'Client & Project Status Reports' },
            { id: 'financials', label: 'Project Cost & Pending Payment Reports' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-emerald-700 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading || !data ? (
        <Skeleton className="h-72 w-full" />
      ) : activeTab === 'internships' ? (
        <div className="space-y-5">
          {/* Monthly Internship Statistics Chart */}
          <Card>
            <CardHeader
              title="Monthly Internship Statistics"
              subtitle="Registrations grouped by month (IST)"
              action={<ExportButtons type="monthly-internships" />}
            />
            <div className="p-4">
              {data.monthlyInternshipStats.length === 0 ? (
                <EmptyState
                  icon={<FileBarChart2 className="h-5 w-5" />}
                  title="No monthly internship data"
                  description="No internship registrations found in the selected date range."
                />
              ) : (
                <div className="h-60 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.monthlyInternshipStats} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ fontSize: '12px', borderRadius: '8px', borderColor: '#e2e8f0' }} />
                      <Bar dataKey="count" name="Interns" fill="#047857" radius={[4, 4, 0, 0]} maxBarSize={36} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Domain-wise Registrations */}
            <Card className="overflow-hidden">
              <CardHeader
                title="Domain-Wise Registrations"
                action={<ExportButtons type="domains" />}
              />
              {data.domainWiseRegistrations.length === 0 ? (
                <EmptyState title="No domain records" description="No domain data for the selected range." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                      <tr>
                        <th className="px-4 py-2.5">Domain</th>
                        <th className="px-4 py-2.5 text-right">Total</th>
                        <th className="px-4 py-2.5 text-right">Active</th>
                        <th className="px-4 py-2.5 text-right">Completed</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.domainWiseRegistrations.map((row) => (
                        <tr key={row.domainId}>
                          <td className="px-4 py-3 font-medium text-slate-900">{row.name}</td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-800">{row.total}</td>
                          <td className="px-4 py-3 text-right text-emerald-700">{row.active}</td>
                          <td className="px-4 py-3 text-right text-slate-600">{row.completed}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            {/* College-wise Registrations */}
            <Card className="overflow-hidden">
              <CardHeader
                title="College-Wise Registrations"
                action={<ExportButtons type="colleges" />}
              />
              {data.collegeWiseRegistrations.length === 0 ? (
                <EmptyState title="No college records" description="No college data for the selected range." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                      <tr>
                        <th className="px-4 py-2.5">College Name</th>
                        <th className="px-4 py-2.5 text-right">Total</th>
                        <th className="px-4 py-2.5 text-right">Active</th>
                        <th className="px-4 py-2.5 text-right">Completed</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.collegeWiseRegistrations.map((row) => (
                        <tr key={row.collegeName}>
                          <td className="px-4 py-3 font-medium text-slate-900">{row.collegeName}</td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-800">{row.count}</td>
                          <td className="px-4 py-3 text-right text-emerald-700">{row.activeCount}</td>
                          <td className="px-4 py-3 text-right text-slate-600">{row.completedCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        </div>
      ) : activeTab === 'clients-projects' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Client Registration Statistics"
              subtitle={`Total: ${data.clientRegistrationStats.totalClients} client(s)`}
              action={<ExportButtons type="monthly-clients" />}
            />
            <div className="p-4">
              {data.clientRegistrationStats.monthly.length === 0 ? (
                <EmptyState title="No client registration data" description="No clients found in this range." />
              ) : (
                <div className="h-60 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.clientRegistrationStats.monthly} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ fontSize: '12px', borderRadius: '8px', borderColor: '#e2e8f0' }} />
                      <Bar dataKey="count" name="Clients" fill="#334155" radius={[4, 4, 0, 0]} maxBarSize={36} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader
              title="Project Status Report"
              action={<ExportButtons type="project-status" />}
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Projects</th>
                    <th className="px-4 py-2.5 text-right">Total Cost</th>
                    <th className="px-4 py-2.5 text-right">Paid</th>
                    <th className="px-4 py-2.5 text-right">Pending</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.projectStatusReport.map((row) => (
                    <tr key={row.status}>
                      <td className="px-4 py-3">
                        <Badge variant={getStatusBadgeVariant(row.status)}>{row.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-800">{row.count}</td>
                      <td className="px-4 py-3 text-right text-slate-700">{formatINR(row.totalCost)}</td>
                      <td className="px-4 py-3 text-right text-emerald-700">{formatINR(row.totalPaid)}</td>
                      <td className="px-4 py-3 text-right text-amber-700">{formatINR(row.totalPending)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Pending Payments Report */}
          <Card className="overflow-hidden">
            <CardHeader
              title="Pending Payment Report"
              subtitle={`${data.pendingPaymentReport.totalPendingProjects} project(s) with outstanding balance totaling ${formatINR(data.pendingPaymentReport.totalPendingAmount)}`}
              action={<ExportButtons type="pending-payments" />}
            />
            {data.pendingPaymentReport.items.length === 0 ? (
              <EmptyState
                title="No pending payments"
                description="All active projects in this range are fully settled."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-2.5">Project</th>
                      <th className="px-4 py-2.5">Client</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Due Date</th>
                      <th className="px-4 py-2.5 text-right">Cost</th>
                      <th className="px-4 py-2.5 text-right">Paid</th>
                      <th className="px-4 py-2.5 text-right">Pending</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.pendingPaymentReport.items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-medium text-slate-900">
                          <Link to={`/projects/${item.id}`} className="hover:text-emerald-700">
                            {item.projectTitle}
                          </Link>
                          <p className="text-[11px] text-slate-400">{item.projectCode}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {item.clientName}
                          <p className="text-[11px] text-slate-400">{item.contactNumber}</p>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={getStatusBadgeVariant(item.status)}>{item.status}</Badge>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{formatDateIST(item.expectedCompletionDate)}</td>
                        <td className="px-4 py-3 text-right text-slate-700">{formatINR(item.projectCost)}</td>
                        <td className="px-4 py-3 text-right text-emerald-700">{formatINR(item.amountPaid)}</td>
                        <td className="px-4 py-3 text-right font-semibold text-amber-700">
                          {formatINR(item.pendingAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Project Cost Report */}
          <Card className="overflow-hidden">
            <CardHeader
              title="Project Cost Report"
              subtitle={`Average project value: ${formatINR(data.projectCostReport.averageProjectCost)} across ${data.projectCostReport.totalProjects} project(s)`}
              action={<ExportButtons type="project-costs" />}
            />
            {data.projectCostReport.items.length === 0 ? (
              <EmptyState title="No project cost records" description="No projects found in the selected range." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-2.5">Project</th>
                      <th className="px-4 py-2.5">Client</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Project Cost</th>
                      <th className="px-4 py-2.5 text-right">Amount Paid</th>
                      <th className="px-4 py-2.5 text-right">Pending</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.projectCostReport.items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-medium text-slate-900">
                          <Link to={`/projects/${item.id}`} className="hover:text-emerald-700">
                            {item.projectTitle}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{item.clientName}</td>
                        <td className="px-4 py-3">
                          <Badge variant={getStatusBadgeVariant(item.status)}>{item.status}</Badge>
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-slate-800">
                          {formatINR(item.projectCost)}
                        </td>
                        <td className="px-4 py-3 text-right text-emerald-700">{formatINR(item.amountPaid)}</td>
                        <td className="px-4 py-3 text-right font-semibold text-amber-700">
                          {formatINR(item.pendingAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}
