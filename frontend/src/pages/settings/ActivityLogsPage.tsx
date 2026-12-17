import { useCallback, useEffect, useState } from 'react';
import { History, RotateCcw, Search } from 'lucide-react';
import { TablePagination } from '../../components/tables/TablePagination';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Skeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { activityLogService, type ActivityLogEntry } from '../../services/activityLog.service';
import { extractApiError } from '../../services/api';
import { formatDateTimeIST } from '../../utils/formatters';

const ACTION_OPTIONS = [
  'INTERN_CREATED',
  'INTERN_UPDATED',
  'INTERN_FEE_PAYMENT_RECORDED',
  'INTERN_FEES_ADJUSTED',
  'INTERN_DELETED',
  'CLIENT_CREATED',
  'CLIENT_UPDATED',
  'CLIENT_DELETED',
  'PROJECT_CREATED',
  'PROJECT_UPDATED',
  'PROJECT_STATUS_CHANGED',
  'PAYMENT_RECORDED',
  'PROJECT_COST_ADJUSTED',
  'PROJECT_DELETED',
  'DOMAIN_CREATED',
  'DOMAIN_UPDATED',
  'DOMAIN_DELETED',
  'ADMIN_LOGIN',
  'ADMIN_LOGOUT',
  'PASSWORD_CHANGED',
];

export function ActivityLogsPage() {
  const toast = useToast();
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [entityType, setEntityType] = useState('');
  const [action, setAction] = useState('');

  const loadLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await activityLogService.list({
        page,
        limit,
        search: debouncedSearch.trim() || undefined,
        entityType: entityType || undefined,
        action: action || undefined,
      });
      setLogs(res.logs);
      setTotal(res.meta.total);
      setTotalPages(res.meta.totalPages);
    } catch (err) {
      toast.error('Failed to load activity logs', extractApiError(err));
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, debouncedSearch, entityType, action, toast]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const hasFilters = Boolean(search || entityType || action);

  return (
    <DashboardLayout
      title="Activity & Audit Logs"
      subtitle="Immutable history of administrative operations in Asia/Kolkata"
    >
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="md:col-span-2">
            <Input
              placeholder="Search description or entity..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <Select
            aria-label="Filter by entity type"
            value={entityType}
            onChange={(e) => {
              setPage(1);
              setEntityType(e.target.value);
            }}
          >
            <option value="">All Entities</option>
            <option value="Intern">Intern</option>
            <option value="Client">Client</option>
            <option value="Project">Project</option>
            <option value="InternshipDomain">Internship Domain</option>
            <option value="Admin">Admin</option>
          </Select>
          <div className="flex items-center gap-2">
            <Select
              aria-label="Filter by action"
              value={action}
              onChange={(e) => {
                setPage(1);
                setAction(e.target.value);
              }}
            >
              <option value="">All Actions</option>
              {ACTION_OPTIONS.map((a) => (
                <option key={a} value={a}>
                  {a.replace(/_/g, ' ')}
                </option>
              ))}
            </Select>
            {hasFilters && (
              <Button
                variant="outline"
                size="md"
                onClick={() => {
                  setPage(1);
                  setSearch('');
                  setEntityType('');
                  setAction('');
                }}
                title="Clear filters"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <EmptyState
            icon={<History className="h-5 w-5" />}
            title="No activity logs found"
            description="Administrative mutations and authentication events appear here automatically."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Timestamp (IST)</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Performed By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                      {formatDateTimeIST(log.createdAt)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Badge variant="neutral">{log.action.replace(/_/g, ' ')}</Badge>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">{log.entityLabel}</td>
                    <td className="px-4 py-3 text-slate-700">{log.description}</td>
                    <td className="px-4 py-3 text-slate-600">{log.performedBy.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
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
