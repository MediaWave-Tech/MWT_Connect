import { NavLink } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  Building2,
  ChevronLeft,
  ChevronRight,
  FileBarChart2,
  FolderKanban,
  GraduationCap,
  History,
  Layers,
  LayoutDashboard,
  Settings,
  X,
} from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';

interface NavSection {
  label: string;
  items: Array<{
    to: string;
    label: string;
    icon: typeof LayoutDashboard;
  }>;
}

const navSections: NavSection[] = [
  {
    label: 'Overview',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/notifications', label: 'Notifications', icon: Bell },
    ],
  },
  {
    label: 'Internships',
    items: [
      { to: '/interns', label: 'Interns', icon: GraduationCap },
      { to: '/domains', label: 'Domains', icon: Layers },
    ],
  },
  {
    label: 'Clients & Delivery',
    items: [
      { to: '/clients', label: 'Clients', icon: Building2 },
      { to: '/projects', label: 'Projects', icon: FolderKanban },
    ],
  },
  {
    label: 'Analytics & Admin',
    items: [
      { to: '/reports', label: 'Reports', icon: FileBarChart2 },
      { to: '/activity-logs', label: 'Activity Log', icon: History },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  unreadCount?: number;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  unreadCount = 0,
}: SidebarProps) {
  const renderNavContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <BrandLogo size="sm" surface="light" />
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight text-slate-900">MWT Connect</p>
              <p className="truncate text-[11px] text-slate-500">Media Wave Tech</p>
            </div>
          )}
        </div>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      {/* Navigation items */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {navSections.map((section) => (
          <div key={section.label}>
            {(!collapsed || isMobile) && (
              <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {section.label}
              </p>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => {
                      if (isMobile) onCloseMobile();
                    }}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={({ isActive }) =>
                      `group flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive ? 'text-emerald-700' : 'text-slate-400 group-hover:text-slate-600'
                            }`}
                          />
                          {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                        </span>
                        {item.to === '/notifications' && unreadCount > 0 && (!collapsed || isMobile) && (
                          <span className="ml-2 inline-flex min-w-[20px] items-center justify-center rounded-full bg-emerald-700 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            {unreadCount > 99 ? '99+' : unreadCount}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer badge */}
      {(!collapsed || isMobile) && (
        <div className="border-t border-slate-200 p-3.5">
          <div className="flex items-center gap-2.5 rounded-lg bg-slate-50 px-3 py-2 border border-slate-200/70">
            <Briefcase className="h-4 w-4 shrink-0 text-emerald-700" />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-slate-800">Internal Admin Suite</p>
              <p className="truncate text-[11px] text-slate-500">Asia/Kolkata (IST)</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop fixed/collapsible sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className={`fixed inset-y-0 left-0 z-30 transition-all duration-200 ${collapsed ? 'w-[72px]' : 'w-64'}`}>
          {renderNavContent(false)}
        </div>
      </aside>

      {/* Mobile & tablet slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw]">{renderNavContent(true)}</div>
        </div>
      )}
    </>
  );
}
