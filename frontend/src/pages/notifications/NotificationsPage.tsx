import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, CheckCheck, ExternalLink, RefreshCw } from 'lucide-react';
import { TablePagination } from '../../components/tables/TablePagination';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Select } from '../../components/ui/Select';
import { Skeleton } from '../../components/ui/Skeleton';
import { useNotifications } from '../../context/NotificationContext';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { extractApiError } from '../../services/api';
import { notificationService, type NotificationItem } from '../../services/notification.service';
import { formatDateTimeIST } from '../../utils/formatters';

function getSeverityBadge(severity: NotificationItem['severity']) {
  switch (severity) {
    case 'critical':
      return <Badge variant="red">Overdue / Action Required</Badge>;
    case 'warning':
      return <Badge variant="amber">Upcoming / Due</Badge>;
    case 'success':
      return <Badge variant="emerald">Completed</Badge>;
    default:
      return <Badge variant="blue">Info</Badge>;
  }
}

export function NotificationsPage() {
  const toast = useToast();
  const { refreshNotifications } = useNotifications();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [category, setCategory] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const loadList = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await notificationService.list({
        page,
        limit,
        category: category || undefined,
        unreadOnly,
      });
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
      setTotal(res.meta.total);
      setTotalPages(res.meta.totalPages);
    } catch (err) {
      toast.error('Failed to load notifications', extractApiError(err));
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, category, unreadOnly, toast]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const res = await notificationService.syncNow();
      toast.success(
        'Reminder scan complete',
        res.generatedCount > 0
          ? `Generated ${res.generatedCount} new reminder(s).`
          : 'No new reminders to generate.'
      );
      await Promise.all([loadList(), refreshNotifications()]);
    } catch (err) {
      toast.error('Sync failed', extractApiError(err));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await notificationService.markRead(id);
      await Promise.all([loadList(), refreshNotifications()]);
    } catch (err) {
      toast.error('Action failed', extractApiError(err));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead();
      toast.success('All marked as read', 'Every notification has been marked as read.');
      await Promise.all([loadList(), refreshNotifications()]);
    } catch (err) {
      toast.error('Action failed', extractApiError(err));
    }
  };

  return (
    <DashboardLayout
      title="Smart Notifications & Reminders"
      subtitle={`${unreadCount} unread reminder${unreadCount === 1 ? '' : 's'} tracked in Asia/Kolkata`}
      unreadCount={unreadCount}
      actions={
        <>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />}
            onClick={handleSync}
            disabled={isSyncing}
          >
            Scan Reminders Now
          </Button>
          {unreadCount > 0 && (
            <Button
              size="sm"
              leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
              onClick={handleMarkAllRead}
            >
              Mark All Read
            </Button>
          )}
        </>
      }
    >
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-48">
              <Select
                aria-label="Filter by category"
                value={category}
                onChange={(e) => {
                  setPage(1);
                  setCategory(e.target.value);
                }}
              >
                <option value="">All Categories</option>
                <option value="intern">Intern Reminders</option>
                <option value="project">Project Reminders</option>
              </Select>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => {
                  setPage(1);
                  setUnreadOnly(e.target.checked);
                }}
                className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              Unread only
            </label>
          </div>
          <p className="text-xs text-slate-400">
            Automated hourly IST scans prevent duplicate alerts for the same event.
          </p>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-5 w-5" />}
            title="No notifications found"
            description="Run a reminder scan or adjust your unread/category filter."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((item) => {
              const targetPath =
                item.entityType === 'Intern'
                  ? `/interns/${item.entityId}`
                  : `/projects/${item.entityId}`;
              return (
                <div
                  key={item.id}
                  className={`flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${
                    item.isRead ? 'bg-white' : 'bg-emerald-50/35'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!item.isRead && (
                        <span className="h-2 w-2 rounded-full bg-emerald-600" aria-label="Unread" />
                      )}
                      <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                      {getSeverityBadge(item.severity)}
                      <Badge variant="neutral">
                        {item.category === 'intern' ? 'Intern' : 'Project'}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-600">{item.message}</p>
                    <p className="text-[11px] text-slate-400">
                      IST Date: {item.triggerDateIST} • Created {formatDateTimeIST(item.createdAt)}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Link to={targetPath}>
                      <Button variant="outline" size="sm" leftIcon={<ExternalLink className="h-3.5 w-3.5" />}>
                        View {item.entityType}
                      </Button>
                    </Link>
                    {!item.isRead && (
                      <Button
                        variant="ghost"
                        size="sm"
                        leftIcon={<Check className="h-3.5 w-3.5" />}
                        onClick={() => handleMarkRead(item.id)}
                      >
                        Mark Read
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <TablePagination
          page={page}
          limit={limit}
          total={total}
          totalPages={totalPages}
          onPageChange={setPage}
          onLimitChange={(newLimit) => {
            setLimit(newLimit);
            setPage(1);
          }}
        />
      </Card>
    </DashboardLayout>
  );
}
