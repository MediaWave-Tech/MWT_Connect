import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

const segmentLabels: Record<string, string> = {
  dashboard: 'Dashboard',
  interns: 'Interns',
  domains: 'Internship Domains',
  clients: 'Clients',
  projects: 'Projects',
  reports: 'Reports',
  notifications: 'Notifications',
  'activity-logs': 'Activity Logs',
  settings: 'Settings',
  new: 'New',
};

export function Breadcrumbs() {
  const location = useLocation();
  const segments = location.pathname.split('/').filter(Boolean);

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500">
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-1 rounded px-1 py-0.5 hover:bg-slate-100 hover:text-slate-800"
      >
        <Home className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Home</span>
      </Link>
      {segments.map((segment, index) => {
        const href = `/${segments.slice(0, index + 1).join('/')}`;
        const isLast = index === segments.length - 1;
        const label = segmentLabels[segment] || (segment.length > 16 ? 'Details' : segment);
        return (
          <span key={href} className="flex items-center gap-1.5">
            <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
            {isLast ? (
              <span className="font-medium text-slate-900">{label}</span>
            ) : (
              <Link to={href} className="rounded px-1 py-0.5 hover:bg-slate-100 hover:text-slate-800">
                {label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
