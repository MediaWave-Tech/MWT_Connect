import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  FolderKanban,
  GraduationCap,
  Plus,
  RefreshCw,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, getStatusBadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { extractApiError } from '../../services/api';
import { dashboardService, type DashboardOverview } from '../../services/dashboard.service';
import { formatDateIST, formatDateTimeIST, formatINR } from '../../utils/formatters';

const DOMAIN_BAR_COLORS = ['#047857', '#059669', '#0f766e', '#334155', '#475569'];

export function DashboardPage() {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const overview = await dashboardService.getOverview();
      setData(overview);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load dashboard overview.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const kpiCards = data
    ? [
        {
          label: 'Total Interns',
          value: data.kpis.totalInterns,
          sub: 'All registered trainees',
          icon: GraduationCap,
          tone: 'text-emerald-700 bg-emerald-50',
        },
        {
          label: 'Active Interns',
          value: data.kpis.activeInterns,
          sub: 'Currently ongoing in IST',
          icon: UserCheck,
          tone: 'text-emerald-700 bg-emerald-50',
        },
        {
          label: 'Completed Internships',
          value: data.kpis.completedInternships,
          sub: 'End date completed',
          icon: CheckCircle2,
          tone: 'text-slate-700 bg-slate-100',
        },
        {
          label: 'Total Clients',
          value: data.kpis.totalClients,
          sub: 'Registered accounts',
          icon: Building2,
          tone: 'text-emerald-700 bg-emerald-50',
        },
        {
          label: 'Total Projects',
          value: data.kpis.totalProjects,
          sub: 'All client engagements',
          icon: FolderKanban,
          tone: 'text-slate-700 bg-slate-100',
        },
        {
          label: 'Active Projects',
          value: data.kpis.activeProjects,
          sub: 'Currently in progress',
          icon: Activity,
          tone: 'text-emerald-700 bg-emerald-50',
        },
        {
          label: "Today's New Interns",
          value: data.kpis.todaysNewInterns,
          sub: `Date: ${data.currentDateIST}`,
          icon: UserPlus,
          tone: 'text-emerald-700 bg-emerald-50',
        },
        {
          label: "Today's New Clients",
          value: data.kpis.todaysNewClients,
          sub: `Date: ${data.currentDateIST}`,
          icon: Users,
          tone: 'text-emerald-700 bg-emerald-50',
        },
      ]
    : [];

  return (
    <DashboardLayout
      title="Operations Dashboard"
      subtitle={
        data
          ? `Live MongoDB metrics calculated in Asia/Kolkata (${data.currentDateIST})`
          : 'Real-time overview of internships, clients, projects, and reminders'
      }
      unreadCount={data?.unreadNotifications || 0}
      actions={
        <>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />}
            onClick={loadDashboard}
            disabled={isLoading}
          >
            Refresh
          </Button>
          <Link to="/interns">
            <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />}>
              Manage Interns
            </Button>
          </Link>
          <Link to="/clients">
            <Button variant="secondary" size="sm" leftIcon={<Building2 className="h-3.5 w-3.5" />}>
              Manage Clients
            </Button>
          </Link>
        </>
      }
    >
      {error && (
        <Card className="border-red-200 bg-red-50/60 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-red-700">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="text-sm font-semibold">Unable to load dashboard analytics</p>
                <p className="text-xs text-red-600">{error}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={loadDashboard}>
              Retry
            </Button>
          </div>
        </Card>
      )}

      {/* 8 KPI Cards */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isLoading
          ? Array.from({ length: 8 }).map((_, idx) => (
              <Card key={idx} className="p-4">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-8 w-8 rounded-lg" />
                </div>
                <Skeleton className="mt-3 h-7 w-16" />
                <Skeleton className="mt-2 h-3 w-32" />
              </Card>
            ))
          : kpiCards.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <Card key={kpi.label} className="p-4 transition-colors hover:border-slate-300">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
                    <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${kpi.tone}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>
                  <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{kpi.value}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{kpi.sub}</p>
                </Card>
              );
            })}
      </section>

      {/* Analytics Charts */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Monthly Internship Registrations */}
        <Card>
          <CardHeader title="Monthly Intern Registrations" subtitle="Last 12 months (IST)" />
          <div className="p-4">
            {isLoading ? (
              <Skeleton className="h-56 w-full" />
            ) : !data || data.charts.monthlyInternRegistrations.every((m) => m.count === 0) ? (
              <EmptyState
                title="No registration trend yet"
                description="Monthly internship bar analytics will appear once interns are registered."
              />
            ) : (
              <div className="h-56 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.monthlyInternRegistrations} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ fontSize: '12px', borderRadius: '8px', borderColor: '#e2e8f0' }}
                    />
                    <Bar dataKey="count" name="Interns" fill="#047857" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </Card>

        {/* Monthly Client Registrations */}
        <Card>
          <CardHeader title="Monthly Client Registrations" subtitle="Last 12 months (IST)" />
          <div className="p-4">
            {isLoading ? (
              <Skeleton className="h-56 w-full" />
            ) : !data || data.charts.monthlyClientRegistrations.every((m) => m.count === 0) ? (
              <EmptyState
                title="No client trend yet"
                description="Monthly client acquisition trends will populate automatically as clients are added."
              />
            ) : (
              <div className="h-56 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.monthlyClientRegistrations} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ fontSize: '12px', borderRadius: '8px', borderColor: '#e2e8f0' }}
                    />
                    <Bar dataKey="count" name="Clients" fill="#334155" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </Card>

        {/* Internship Domain Distribution */}
        <Card>
          <CardHeader
            title="Internship Domain Distribution"
            subtitle="Registrations by domain"
            action={
              <Link to="/domains" className="text-xs font-medium text-emerald-700 hover:underline">
                Manage
              </Link>
            }
          />
          <div className="p-4">
            {isLoading ? (
              <Skeleton className="h-56 w-full" />
            ) : !data || data.charts.domainDistribution.length === 0 ? (
              <EmptyState
                title="No domains configured"
                description="Configure internship domains to visualize trainee distribution."
              />
            ) : (
              <div className="h-56 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.charts.domainDistribution}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={120}
                      tick={{ fontSize: 11, fill: '#334155' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={{ fontSize: '12px', borderRadius: '8px', borderColor: '#e2e8f0' }} />
                    <Bar dataKey="count" name="Interns" radius={[0, 4, 4, 0]} maxBarSize={22}>
                      {data.charts.domainDistribution.map((_, index) => (
                        <Cell key={index} fill={DOMAIN_BAR_COLORS[index % DOMAIN_BAR_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </Card>
      </section>

      {/* Reminders & Expired Records */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Upcoming Internship Completion Reminders */}
        <Card>
          <CardHeader
            title="Upcoming Intern Completions"
            subtitle="Ending within next 7 days"
            action={<CalendarClock className="h-4 w-4 text-amber-600" />}
          />
          <div className="divide-y divide-slate-100">
            {isLoading ? (
              <div className="space-y-3 p-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : !data || data.upcomingInternReminders.length === 0 ? (
              <EmptyState
                title="No internships expiring soon"
                description="No interns are scheduled to complete within the next 7 days."
              />
            ) : (
              data.upcomingInternReminders.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{item.studentName}</p>
                    <p className="truncate text-xs text-slate-500">
                      {item.domainName} • Ends {formatDateIST(item.endDate)}
                    </p>
                  </div>
                  <Badge variant="amber">
                    {item.daysRemaining === 0 ? 'Ends today' : `${item.daysRemaining}d left`}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Expired Internship Records */}
        <Card>
          <CardHeader
            title="Expired Internship Records"
            subtitle="Completed / past end date"
            action={<Clock className="h-4 w-4 text-slate-500" />}
          />
          <div className="divide-y divide-slate-100">
            {isLoading ? (
              <div className="space-y-3 p-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : !data || data.expiredInterns.length === 0 ? (
              <EmptyState
                title="No expired internships"
                description="Completed internship records will appear here once their end date passes."
              />
            ) : (
              data.expiredInterns.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{item.studentName}</p>
                    <p className="truncate text-xs text-slate-500">
                      {item.domainName} • Ended {formatDateIST(item.endDate)}
                    </p>
                  </div>
                  <Badge variant={getStatusBadgeVariant(item.certificateStatus)}>
                    {item.certificateStatus}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Upcoming Project Completion Reminders */}
        <Card>
          <CardHeader
            title="Upcoming Project Deadlines"
            subtitle="Due within next 7 days"
            action={<AlertTriangle className="h-4 w-4 text-emerald-700" />}
          />
          <div className="divide-y divide-slate-100">
            {isLoading ? (
              <div className="space-y-3 p-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : !data || data.upcomingProjectReminders.length === 0 ? (
              <EmptyState
                title="No upcoming project deadlines"
                description="Active client projects due within 7 days will appear here."
              />
            ) : (
              data.upcomingProjectReminders.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{item.projectTitle}</p>
                    <p className="truncate text-xs text-slate-500">
                      {item.clientName} • Pending {formatINR(item.pendingAmount)}
                    </p>
                  </div>
                  <Badge variant={item.daysRemaining <= 2 ? 'red' : 'amber'}>
                    {item.daysRemaining === 0 ? 'Due today' : `${item.daysRemaining}d left`}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </Card>
      </section>

      {/* Recent Interns, Recent Clients & Activity History */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Recently Registered Interns */}
        <Card>
          <CardHeader
            title="Recently Registered Interns"
            action={
              <Link to="/interns" className="text-xs font-medium text-emerald-700 hover:underline">
                View all
              </Link>
            }
          />
          <div className="divide-y divide-slate-100">
            {isLoading ? (
              <div className="space-y-3 p-4">
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
              </div>
            ) : !data || data.recentInterns.length === 0 ? (
              <EmptyState
                title="No interns registered"
                description="Newly registered interns will show up here immediately."
              />
            ) : (
              data.recentInterns.map((intern) => (
                <div key={intern.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{intern.studentName}</p>
                    <p className="truncate text-xs text-slate-500">
                      {intern.domainName} • {intern.collegeName}
                    </p>
                  </div>
                  <Badge variant={getStatusBadgeVariant(intern.status)}>{intern.status}</Badge>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Recently Added Clients */}
        <Card>
          <CardHeader
            title="Recently Added Clients"
            action={
              <Link to="/clients" className="text-xs font-medium text-emerald-700 hover:underline">
                View all
              </Link>
            }
          />
          <div className="divide-y divide-slate-100">
            {isLoading ? (
              <div className="space-y-3 p-4">
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
              </div>
            ) : !data || data.recentClients.length === 0 ? (
              <EmptyState
                title="No clients added"
                description="Newly onboarded company clients will appear here."
              />
            ) : (
              data.recentClients.map((client) => (
                <div key={client.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{client.clientName}</p>
                    <p className="truncate text-xs text-slate-500">
                      {client.contactNumber} • {formatDateIST(client.registrationDate)}
                    </p>
                  </div>
                  <Badge variant="neutral">
                    {client.projectCount} {client.projectCount === 1 ? 'project' : 'projects'}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Recent Activity History */}
        <Card>
          <CardHeader
            title="Recent Activity History"
            subtitle="Admin audit trail"
            action={
              <Link to="/activity-logs" className="text-xs font-medium text-emerald-700 hover:underline">
                View all
              </Link>
            }
          />
          <div className="divide-y divide-slate-100">
            {isLoading ? (
              <div className="space-y-3 p-4">
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
              </div>
            ) : !data || data.recentActivity.length === 0 ? (
              <EmptyState
                title="No recorded activities"
                description="Administrative actions will be logged here automatically."
              />
            ) : (
              data.recentActivity.map((log) => (
                <div key={log.id} className="px-5 py-3">
                  <p className="text-xs font-medium text-slate-800">{log.description}</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {log.performedByName} • {formatDateTimeIST(log.createdAt)}
                  </p>
                </div>
              ))
            )}
          </div>
        </Card>
      </section>
    </DashboardLayout>
  );
}
