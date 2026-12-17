import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Edit2, Eye, FolderKanban, IndianRupee, Plus, Search, SlidersHorizontal, Trash2 } from 'lucide-react';
import { Badge, getStatusBadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Skeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { extractApiError } from '../../services/api';
import { clientService, type ClientListItem } from '../../services/client.service';
import { projectService, type ProjectRecord } from '../../services/project.service';
import { formatDateIST, formatINR } from '../../utils/formatters';
import { PROJECT_STATUSES } from '../../validations/client.schema';
import { CostAdjustmentModal } from './CostAdjustmentModal';
import { PaymentModal } from './PaymentModal';
import { ProjectFormModal } from './ProjectFormModal';

export function ProjectListPage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialClientId = searchParams.get('clientId') || '';

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [clients, setClients] = useState<ClientListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState('');
  const [clientFilter, setClientFilter] = useState(initialClientId);
  const [statusFilter, setStatusFilter] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectRecord | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<ProjectRecord | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<ProjectRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadClients = useCallback(async () => {
    try {
      const res = await clientService.list({ limit: 100 });
      setClients(res.clients);
    } catch {
      // Handled gracefully
    }
  }, []);

  const loadProjects = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await projectService.list({
        page,
        limit: 10,
        search: search.trim() || undefined,
        clientId: clientFilter || undefined,
        status: statusFilter || undefined,
      });
      setProjects(res.projects);
      setTotalPages(res.meta.totalPages);
      setTotal(res.meta.total);
    } catch (err) {
      toast.error('Failed to load projects', extractApiError(err));
    } finally {
      setIsLoading(false);
    }
  }, [page, search, clientFilter, statusFilter, toast]);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProjects();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadProjects]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await projectService.remove(deleteTarget.id);
      toast.success('Project deleted', `"${deleteTarget.projectTitle}" has been removed.`);
      setDeleteTarget(null);
      await loadProjects();
    } catch (err) {
      toast.error('Delete failed', extractApiError(err));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <DashboardLayout
      title="Projects & Payment Tracking"
      subtitle={`${total} project${total === 1 ? '' : 's'} across registered clients`}
      actions={
        <Button
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => {
            setEditingProject(null);
            setFormOpen(true);
          }}
        >
          New Project
        </Button>
      }
    >
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="md:col-span-2">
            <Input
              placeholder="Search by project title, code, or client name..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <Select
            aria-label="Filter by client"
            value={clientFilter}
            onChange={(e) => {
              const val = e.target.value;
              setPage(1);
              setClientFilter(val);
              if (val) {
                setSearchParams({ clientId: val });
              } else {
                setSearchParams({});
              }
            }}
          >
            <option value="">All Clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.clientName}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
          >
            <option value="">All Statuses</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <EmptyState
            icon={<FolderKanban className="h-5 w-5" />}
            title="No projects found"
            description="Create a project for a client to track schedules, payments, and delivery status."
            action={
              <Button
                size="sm"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => {
                  setEditingProject(null);
                  setFormOpen(true);
                }}
              >
                New Project
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1060px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3 text-right">Cost</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Pending</th>
                  <th className="px-4 py-3">Schedule</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projects.map((project) => (
                  <tr key={project.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3.5">
                      <Link
                        to={`/projects/${project.id}`}
                        className="font-medium text-slate-900 hover:text-emerald-700"
                      >
                        {project.projectTitle}
                      </Link>
                      <p className="text-xs text-slate-400">
                        {project.projectCode} • {project.durationDays} days
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      {project.client ? (
                        <Link
                          to={`/clients/${project.client.id}`}
                          className="text-xs font-medium text-slate-700 hover:text-emerald-700"
                        >
                          {project.client.clientName}
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs font-medium text-slate-800">
                      {formatINR(project.projectCost)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs font-medium text-emerald-700">
                      {formatINR(project.amountPaid)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs font-semibold text-amber-700">
                      {formatINR(project.pendingAmount)}
                    </td>
                    <td className="px-4 py-3.5 text-[11px] text-slate-500">
                      <p>{formatDateIST(project.startDate)}</p>
                      <p>to {formatDateIST(project.expectedCompletionDate)}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={getStatusBadgeVariant(project.status)}>{project.status}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setPaymentTarget(project)}
                          title="Record Payment"
                          aria-label="Record payment"
                          className="text-emerald-700 hover:bg-emerald-50"
                        >
                          <IndianRupee className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setAdjustTarget(project)}
                          title="Adjust Cost"
                          aria-label="Adjust cost"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                        </Button>
                        <Link to={`/projects/${project.id}`}>
                          <Button variant="ghost" size="sm" title="View Project" aria-label="View project">
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingProject(project);
                            setFormOpen(true);
                          }}
                          title="Edit"
                          aria-label="Edit project"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(project)}
                          title="Delete"
                          aria-label="Delete project"
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      <ProjectFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={loadProjects}
        clients={clients}
        editingProject={editingProject}
        defaultClientId={clientFilter || undefined}
      />

      <PaymentModal
        open={Boolean(paymentTarget)}
        onClose={() => setPaymentTarget(null)}
        onSaved={loadProjects}
        onOpenCostAdjust={() => {
          if (paymentTarget) setAdjustTarget(paymentTarget);
        }}
        project={paymentTarget}
      />

      <CostAdjustmentModal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        onSaved={loadProjects}
        project={adjustTarget}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        isLoading={isDeleting}
        title="Delete Project"
        description={`Are you sure you want to delete "${deleteTarget?.projectTitle}" (${deleteTarget?.projectCode})? Payment and cost adjustment history for this project will also be removed.`}
        confirmLabel="Delete Project"
      />
    </DashboardLayout>
  );
}
