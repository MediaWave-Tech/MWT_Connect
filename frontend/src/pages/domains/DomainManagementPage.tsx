import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Edit2, Layers, Plus, Power, Search, Trash2 } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import { Textarea } from '../../components/ui/Textarea';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { extractApiError } from '../../services/api';
import { domainService, type InternshipDomainItem } from '../../services/domain.service';
import { domainSchema, type DomainFormValues } from '../../validations/domain.schema';

export function DomainManagementPage() {
  const toast = useToast();
  const [domains, setDomains] = useState<InternshipDomainItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDomain, setEditingDomain] = useState<InternshipDomainItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InternshipDomainItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DomainFormValues>({
    resolver: zodResolver(domainSchema),
    defaultValues: { name: '', description: '', isActive: true },
  });

  const loadDomains = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await domainService.list({ search: search.trim() || undefined });
      setDomains(list);
    } catch (err) {
      toast.error('Failed to load domains', extractApiError(err));
    } finally {
      setIsLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    loadDomains();
  }, [loadDomains]);

  const openCreateModal = () => {
    setEditingDomain(null);
    reset({ name: '', description: '', isActive: true });
    setModalOpen(true);
  };

  const openEditModal = (domain: InternshipDomainItem) => {
    setEditingDomain(domain);
    reset({
      name: domain.name,
      description: domain.description || '',
      isActive: domain.isActive,
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: DomainFormValues) => {
    try {
      if (editingDomain) {
        await domainService.update(editingDomain.id, values);
        toast.success('Domain updated', `"${values.name}" has been updated.`);
      } else {
        await domainService.create(values);
        toast.success('Domain created', `"${values.name}" has been added.`);
      }
      setModalOpen(false);
      await loadDomains();
    } catch (err) {
      toast.error('Save failed', extractApiError(err));
    }
  };

  const handleToggle = async (domain: InternshipDomainItem) => {
    setTogglingId(domain.id);
    try {
      const updated = await domainService.toggle(domain.id);
      setDomains((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      toast.success(
        updated.isActive ? 'Domain activated' : 'Domain deactivated',
        `"${updated.name}" is now ${updated.isActive ? 'active' : 'inactive'}.`
      );
    } catch (err) {
      toast.error('Status update failed', extractApiError(err));
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await domainService.remove(deleteTarget.id);
      toast.success('Domain deleted', `"${deleteTarget.name}" has been removed.`);
      setDeleteTarget(null);
      await loadDomains();
    } catch (err) {
      toast.error('Cannot delete domain', extractApiError(err));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <DashboardLayout
      title="Internship Domains"
      subtitle="Add, edit, activate, deactivate, and organize internship tracks"
      actions={
        <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
          Add Domain
        </Button>
      }
    >
      <Card className="p-4">
        <div className="max-w-sm">
          <Input
            placeholder="Search domains..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
          />
        </div>
      </Card>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="p-5 space-y-3">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-8 w-28" />
            </Card>
          ))}
        </div>
      ) : domains.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Layers className="h-5 w-5" />}
            title="No internship domains found"
            description="Create an internship domain to assign students during registration."
            action={
              <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
                Create Domain
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {domains.map((domain) => (
            <Card key={domain.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-semibold text-slate-900">{domain.name}</h3>
                  <Badge variant={domain.isActive ? 'emerald' : 'neutral'}>
                    {domain.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-500">
                  {domain.description || 'No description provided.'}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                <span className="text-xs font-medium text-slate-600">
                  {domain.internCount} {domain.internCount === 1 ? 'intern' : 'interns'}
                </span>

                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleToggle(domain)}
                    isLoading={togglingId === domain.id}
                    title={domain.isActive ? 'Deactivate domain' : 'Activate domain'}
                    aria-label={domain.isActive ? 'Deactivate domain' : 'Activate domain'}
                  >
                    <Power className={`h-3.5 w-3.5 ${domain.isActive ? 'text-amber-600' : 'text-emerald-700'}`} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEditModal(domain)}
                    title="Edit domain"
                    aria-label="Edit domain"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleteTarget(domain)}
                    title="Delete domain"
                    aria-label="Delete domain"
                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingDomain ? 'Edit Internship Domain' : 'Add Internship Domain'}
        subtitle="Manage internship tracks available during student registration."
        maxWidth="md"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Input
            label="Domain Name"
            placeholder="e.g. Junior Software Engineer"
            error={errors.name?.message}
            required
            {...register('name')}
          />

          <Textarea
            label="Description"
            rows={3}
            placeholder="Brief summary of responsibilities and skills covered..."
            error={errors.description?.message}
            {...register('description')}
          />

          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              {...register('isActive')}
            />
            Active (available for new intern registrations)
          </label>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              {editingDomain ? 'Save Changes' : 'Create Domain'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        isLoading={isDeleting}
        title="Delete Internship Domain"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? Domains with assigned interns cannot be deleted and should be deactivated instead.`}
        confirmLabel="Delete Domain"
      />
    </DashboardLayout>
  );
}
