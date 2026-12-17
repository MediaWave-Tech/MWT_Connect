import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Edit2,
  IndianRupee,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { Badge, getStatusBadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { Select } from '../../components/ui/Select';
import { Skeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { extractApiError } from '../../services/api';
import { clientService, type ClientListItem, type ProjectStatus } from '../../services/client.service';
import { projectService, type ProjectRecord } from '../../services/project.service';
import { formatDateIST, formatDateTimeIST, formatINR } from '../../utils/formatters';
import { PROJECT_STATUSES } from '../../validations/client.schema';
import { CostAdjustmentModal } from './CostAdjustmentModal';
import { PaymentModal } from './PaymentModal';
import { ProjectFormModal } from './ProjectFormModal';

export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [clients, setClients] = useState<ClientListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusUpdating, setStatusUpdating] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const [projRes, clientsRes] = await Promise.all([
        projectService.getById(id),
        clientService.list({ limit: 100 }),
      ]);
      setProject(projRes);
      setClients(clientsRes.clients);
    } catch (err) {
      toast.error('Failed to load project', extractApiError(err));
      navigate('/projects');
    } finally {
      setIsLoading(false);
    }
  }, [id, navigate, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusChange = async (newStatus: ProjectStatus) => {
    if (!project || newStatus === project.status) return;
    setStatusUpdating(true);
    try {
      const updated = await projectService.updateStatus(project.id, newStatus);
      setProject(updated);
      toast.success('Status updated', `Project is now ${newStatus}.`);
    } catch (err) {
      toast.error('Status update failed', extractApiError(err));
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleDelete = async () => {
    if (!project) return;
    setIsDeleting(true);
    try {
      await projectService.remove(project.id);
      toast.success('Project deleted', `"${project.projectTitle}" has been deleted.`);
      navigate('/projects');
    } catch (err) {
      toast.error('Delete failed', extractApiError(err));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <DashboardLayout
      title={project ? project.projectTitle : 'Project Details'}
      subtitle={
        project
          ? `${project.projectCode} • Client: ${project.client?.clientName || 'Unknown'}`
          : 'Loading project...'
      }
      actions={
        <>
          <Link to="/projects">
            <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
              All Projects
            </Button>
          </Link>
          {project && (
            <>
              <Button
                size="sm"
                leftIcon={<IndianRupee className="h-3.5 w-3.5" />}
                onClick={() => setPaymentOpen(true)}
                disabled={project.pendingAmount <= 0}
              >
                Record Payment
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
                onClick={() => setAdjustOpen(true)}
              >
                Adjust Cost
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Edit2 className="h-3.5 w-3.5" />}
                onClick={() => setEditOpen(true)}
              >
                Edit
              </Button>
              <Button
                variant="danger"
                size="sm"
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                onClick={() => setDeleteOpen(true)}
              >
                Delete
              </Button>
            </>
          )}
        </>
      }
    >
      {isLoading || !project ? (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Project Cost</p>
              <p className="mt-2 text-2xl font-semibold text-slate-900">{formatINR(project.projectCost)}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Amount Paid</p>
              <p className="mt-2 text-2xl font-semibold text-emerald-700">{formatINR(project.amountPaid)}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Pending Amount</p>
              <p className="mt-2 text-2xl font-semibold text-amber-700">{formatINR(project.pendingAmount)}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Project Status</p>
              <div className="mt-2 flex items-center gap-2">
                <Select
                  aria-label="Quick update project status"
                  value={project.status}
                  disabled={statusUpdating}
                  onChange={(e) => handleStatusChange(e.target.value as ProjectStatus)}
                >
                  {PROJECT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                title="Project Overview"
                action={<Badge variant={getStatusBadgeVariant(project.status)}>{project.status}</Badge>}
              />
              <div className="space-y-5 p-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-400">Client Account</p>
                    {project.client ? (
                      <Link
                        to={`/clients/${project.client.id}`}
                        className="mt-0.5 inline-block text-sm font-semibold text-emerald-700 hover:underline"
                      >
                        {project.client.clientName} ({project.client.clientCode})
                      </Link>
                    ) : (
                      <p className="text-sm text-slate-700">—</p>
                    )}
                  </div>
                  <div className="flex items-start gap-2">
                    <Calendar className="mt-0.5 h-4 w-4 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-400">Schedule & Duration</p>
                      <p className="text-sm font-medium text-slate-900">
                        {formatDateIST(project.startDate)} → {formatDateIST(project.expectedCompletionDate)}
                      </p>
                      <p className="text-xs text-slate-500">{project.durationDays} days planned</p>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Project Description
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                    {project.projectDescription}
                  </p>
                </div>

                {project.internalNotes && (
                  <div className="border-t border-slate-100 pt-4">
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                      Internal Notes
                    </p>
                    <p className="mt-1.5 text-sm text-slate-600 whitespace-pre-line">
                      {project.internalNotes}
                    </p>
                  </div>
                )}
              </div>
            </Card>

            <div className="space-y-5">
              <Card>
                <CardHeader title="Payment Ledger" subtitle={`${project.paymentHistory.length} transaction(s)`} />
                {project.paymentHistory.length === 0 ? (
                  <EmptyState
                    title="No payments recorded"
                    description="Record payments as installments are received."
                  />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {[...project.paymentHistory].reverse().map((p, idx) => (
                      <div key={p.id || idx} className="px-5 py-3.5">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-emerald-700">
                            +{formatINR(p.amount)}
                          </span>
                          <span className="text-[11px] text-slate-400">{formatDateIST(p.paidAt)}</span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {p.paymentMethod} {p.note ? `• ${p.note}` : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card>
                <CardHeader
                  title="Cost Adjustments"
                  subtitle="Audited scope/price updates"
                />
                {project.costAdjustments.length === 0 ? (
                  <p className="p-5 text-xs text-slate-500">No cost adjustments recorded.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {[...project.costAdjustments].reverse().map((adj, idx) => (
                      <div key={adj.id || idx} className="px-5 py-3.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-900">
                            {formatINR(adj.previousCost)} → {formatINR(adj.newCost)}
                          </span>
                          <span className="text-[11px] text-slate-400">{formatDateTimeIST(adj.adjustedAt)}</span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">{adj.reason}</p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        </>
      )}

      <ProjectFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={loadData}
        clients={clients}
        editingProject={project}
      />

      <PaymentModal
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        onSaved={loadData}
        onOpenCostAdjust={() => setAdjustOpen(true)}
        project={project}
      />

      <CostAdjustmentModal
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        onSaved={loadData}
        project={project}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        isLoading={isDeleting}
        title="Delete Project"
        description={`Are you sure you want to delete "${project?.projectTitle}"?`}
        confirmLabel="Delete Project"
      />
    </DashboardLayout>
  );
}
