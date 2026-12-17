import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit2, FolderKanban, Mail, MapPin, Phone, Plus, Trash2 } from 'lucide-react';
import { Badge, getStatusBadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { extractApiError } from '../../services/api';
import { clientService, type ClientDetail, type ClientListItem } from '../../services/client.service';
import { formatDateIST, formatINR } from '../../utils/formatters';
import { ProjectFormModal } from '../projects/ProjectFormModal';
import { ClientFormModal } from './ClientFormModal';

export function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [client, setClient] = useState<ClientDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [addProjectOpen, setAddProjectOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadClient = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const detail = await clientService.getById(id);
      setClient(detail);
    } catch (err) {
      toast.error('Failed to load client profile', extractApiError(err));
      navigate('/clients');
    } finally {
      setIsLoading(false);
    }
  }, [id, navigate, toast]);

  useEffect(() => {
    loadClient();
  }, [loadClient]);

  const handleDelete = async () => {
    if (!client) return;
    setIsDeleting(true);
    try {
      await clientService.remove(client.id, client.projects.length > 0);
      toast.success('Client deleted', `${client.clientName} has been removed.`);
      navigate('/clients');
    } catch (err) {
      toast.error('Delete failed', extractApiError(err));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <DashboardLayout
      title={client ? client.clientName : 'Client Profile'}
      subtitle={client ? `${client.clientCode} • Registered ${formatDateIST(client.registrationDate)}` : 'Loading...'}
      actions={
        <>
          <Link to="/clients">
            <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
              All Clients
            </Button>
          </Link>
          {client && (
            <>
              <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={() => setAddProjectOpen(true)}>
                New Project
              </Button>
              <Button variant="outline" size="sm" leftIcon={<Edit2 className="h-3.5 w-3.5" />} onClick={() => setEditOpen(true)}>
                Edit Client
              </Button>
              <Button variant="danger" size="sm" leftIcon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setDeleteOpen(true)}>
                Delete
              </Button>
            </>
          )}
        </>
      }
    >
      {isLoading || !client ? (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <>
          {/* Financial Rollup */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Total Projects</p>
              <p className="mt-2 text-2xl font-semibold text-slate-900">{client.summary.totalProjects}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Total Contract Value</p>
              <p className="mt-2 text-2xl font-semibold text-slate-900">
                {formatINR(client.summary.totalProjectCost)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Total Amount Paid</p>
              <p className="mt-2 text-2xl font-semibold text-emerald-700">
                {formatINR(client.summary.totalAmountPaid)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Total Pending Amount</p>
              <p className="mt-2 text-2xl font-semibold text-amber-700">
                {formatINR(client.summary.totalPendingAmount)}
              </p>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <Card>
              <CardHeader title="Contact & Account Info" />
              <div className="space-y-4 p-5">
                <div className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-400">Contact Number</p>
                    <p className="text-sm font-medium text-slate-900">{client.contactNumber}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Mail className="mt-0.5 h-4 w-4 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-400">Email Address</p>
                    <p className="text-sm font-medium text-slate-900">{client.email}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-400">Address</p>
                    <p className="text-sm text-slate-800">{client.address}</p>
                  </div>
                </div>
                {client.internalNotes && (
                  <div className="border-t border-slate-100 pt-3">
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Internal Notes</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 whitespace-pre-line">
                      {client.internalNotes}
                    </p>
                  </div>
                )}
              </div>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader
                title="Client Projects"
                subtitle="All engagements associated with this client"
                action={
                  <Link to={`/projects?clientId=${client.id}`} className="text-xs font-medium text-emerald-700 hover:underline">
                    Open in Projects
                  </Link>
                }
              />
              {client.projects.length === 0 ? (
                <EmptyState
                  icon={<FolderKanban className="h-5 w-5" />}
                  title="No projects for this client"
                  description="Create a project from the Projects module to track timelines and payments."
                />
              ) : (
                <div className="divide-y divide-slate-100">
                  {client.projects.map((project) => (
                    <div key={project.id} className="p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/projects/${project.id}`}
                            className="text-sm font-semibold text-slate-900 hover:text-emerald-700"
                          >
                            {project.projectTitle}
                          </Link>
                          <Badge variant={getStatusBadgeVariant(project.status)}>{project.status}</Badge>
                        </div>
                        <p className="text-xs text-slate-500">
                          {project.projectCode} • {formatDateIST(project.startDate)} →{' '}
                          {formatDateIST(project.expectedCompletionDate)} ({project.durationDays} days)
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-4 text-right text-xs">
                        <div>
                          <p className="text-slate-400">Cost</p>
                          <p className="font-semibold text-slate-800">{formatINR(project.projectCost)}</p>
                        </div>
                        <div>
                          <p className="text-slate-400">Paid</p>
                          <p className="font-semibold text-emerald-700">{formatINR(project.amountPaid)}</p>
                        </div>
                        <div>
                          <p className="text-slate-400">Pending</p>
                          <p className="font-semibold text-amber-700">{formatINR(project.pendingAmount)}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}

      <ClientFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={loadClient}
        editingClient={client}
      />

      {client && (
        <ProjectFormModal
          open={addProjectOpen}
          onClose={() => setAddProjectOpen(false)}
          onSaved={loadClient}
          clients={[
            {
              id: client.id,
              clientCode: client.clientCode,
              clientName: client.clientName,
              contactNumber: client.contactNumber,
              email: client.email,
              address: client.address,
              registrationDate: client.registrationDate,
              internalNotes: client.internalNotes,
              projectCount: client.summary.totalProjects,
              totalProjectCost: client.summary.totalProjectCost,
              totalAmountPaid: client.summary.totalAmountPaid,
              totalPendingAmount: client.summary.totalPendingAmount,
              primaryProject: null,
            } satisfies ClientListItem,
          ]}
          editingProject={null}
          defaultClientId={client.id}
        />
      )}

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        isLoading={isDeleting}
        title="Delete Client Record"
        description={
          client && client.projects.length > 0
            ? `"${client.clientName}" has ${client.projects.length} associated project(s). Confirming will delete the client and all linked projects.`
            : `Are you sure you want to delete "${client?.clientName}"?`
        }
        confirmLabel="Delete Client"
      />
    </DashboardLayout>
  );
}
