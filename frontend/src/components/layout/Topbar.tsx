import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, Check, CheckCheck, ChevronDown, LogOut, Menu, Settings, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { useToast } from '../../context/ToastContext';
import { formatDateTimeIST } from '../../utils/formatters';
import { Breadcrumbs } from './Breadcrumbs';

interface TopbarProps {
  onOpenMobileMenu: () => void;
  unreadCount?: number;
}

export function Topbar({ onOpenMobileMenu, unreadCount: propUnread }: TopbarProps) {
  const { admin, logout } = useAuth();
  const { unreadCount: ctxUnread, recentNotifications, markOneRead, markAllRead } = useNotifications();
  const toast = useToast();
  const navigate = useNavigate();

  const unreadCount = propUnread ?? ctxUnread;

  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    toast.info('Signed out', 'You have logged out of MWT Connect.');
    navigate('/login');
  };

  const initials = (admin?.name || 'AD')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Breadcrumbs />
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* Live Notification Bell Popover */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-700 px-1 text-[10px] font-semibold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-lg shadow-slate-900/5">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <div>
                  <p className="text-xs font-semibold text-slate-900">Notifications</p>
                  <p className="text-[11px] text-slate-500">{unreadCount} unread reminder(s)</p>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllRead()}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                {recentNotifications.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-slate-500">
                    No reminders generated yet.
                  </p>
                ) : (
                  recentNotifications.map((item) => {
                    const targetPath =
                      item.entityType === 'Intern'
                        ? `/interns/${item.entityId}`
                        : `/projects/${item.entityId}`;
                    return (
                      <div
                        key={item.id}
                        className={`flex items-start justify-between gap-2 px-4 py-3 ${
                          item.isRead ? 'bg-white' : 'bg-emerald-50/40'
                        }`}
                      >
                        <Link
                          to={targetPath}
                          onClick={() => {
                            setNotifOpen(false);
                            if (!item.isRead) markOneRead(item.id);
                          }}
                          className="min-w-0 flex-1"
                        >
                          <p className="truncate text-xs font-semibold text-slate-900">{item.title}</p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">{item.message}</p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            {formatDateTimeIST(item.createdAt)}
                          </p>
                        </Link>
                        {!item.isRead && (
                          <button
                            type="button"
                            onClick={() => markOneRead(item.id)}
                            className="mt-0.5 rounded p-1 text-emerald-700 hover:bg-emerald-100"
                            title="Mark as read"
                            aria-label="Mark notification as read"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="border-t border-slate-100 p-2">
                <Link
                  to="/notifications"
                  onClick={() => setNotifOpen(false)}
                  className="block w-full rounded-lg bg-slate-50 py-2 text-center text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                >
                  View All Notifications
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Admin profile dropdown */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left hover:bg-slate-50"
            aria-expanded={profileOpen}
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-700 text-xs font-semibold text-white">
              {initials}
            </div>
            <div className="hidden sm:block">
              <p className="max-w-[130px] truncate text-xs font-medium text-slate-900">{admin?.name}</p>
              <p className="text-[10px] text-slate-500">Administrator</p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg shadow-slate-900/5">
              <div className="border-b border-slate-100 px-3.5 py-2.5">
                <p className="truncate text-xs font-semibold text-slate-900">{admin?.name}</p>
                <p className="truncate text-[11px] text-slate-500">{admin?.email}</p>
                <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                  <ShieldCheck className="h-3 w-3" />
                  {admin?.role === 'super_admin' ? 'Super Admin' : 'Admin'}
                </span>
              </div>

              <div className="p-1">
                <Link
                  to="/settings"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Settings className="h-3.5 w-3.5 text-slate-400" />
                  Account & Security
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
