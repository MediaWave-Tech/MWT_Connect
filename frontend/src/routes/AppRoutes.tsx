import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { LoginPage } from '../pages/auth/LoginPage';
import { ProtectedRoute } from './ProtectedRoute';

const DashboardPage = lazy(() =>
  import('../pages/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const InternListPage = lazy(() =>
  import('../pages/interns/InternListPage').then((m) => ({ default: m.InternListPage }))
);
const InternDetailPage = lazy(() =>
  import('../pages/interns/InternDetailPage').then((m) => ({ default: m.InternDetailPage }))
);
const DomainManagementPage = lazy(() =>
  import('../pages/domains/DomainManagementPage').then((m) => ({ default: m.DomainManagementPage }))
);
const ClientListPage = lazy(() =>
  import('../pages/clients/ClientListPage').then((m) => ({ default: m.ClientListPage }))
);
const ClientDetailPage = lazy(() =>
  import('../pages/clients/ClientDetailPage').then((m) => ({ default: m.ClientDetailPage }))
);
const ProjectListPage = lazy(() =>
  import('../pages/projects/ProjectListPage').then((m) => ({ default: m.ProjectListPage }))
);
const ProjectDetailPage = lazy(() =>
  import('../pages/projects/ProjectDetailPage').then((m) => ({ default: m.ProjectDetailPage }))
);
const NotificationsPage = lazy(() =>
  import('../pages/notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const ReportsPage = lazy(() =>
  import('../pages/reports/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const ActivityLogsPage = lazy(() =>
  import('../pages/settings/ActivityLogsPage').then((m) => ({ default: m.ActivityLogsPage }))
);
const SettingsPage = lazy(() =>
  import('../pages/settings/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function RouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <Loader2 className="h-6 w-6 animate-spin text-emerald-700" />
    </div>
  );
}

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/interns" element={<InternListPage />} />
            <Route path="/interns/:id" element={<InternDetailPage />} />
            <Route path="/domains" element={<DomainManagementPage />} />
            <Route path="/clients" element={<ClientListPage />} />
            <Route path="/clients/:id" element={<ClientDetailPage />} />
            <Route path="/projects" element={<ProjectListPage />} />
            <Route path="/projects/:id" element={<ProjectDetailPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/activity-logs" element={<ActivityLogsPage />} />
            <Route
              path="/settings"
              element={
                <DashboardLayout
                  title="Account & Security Settings"
                  subtitle="Manage administrator profile and password security"
                >
                  <SettingsPage />
                </DashboardLayout>
              }
            />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
