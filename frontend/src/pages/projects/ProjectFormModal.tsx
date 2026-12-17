import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Calendar, IndianRupee } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { useToast } from '../../context/ToastContext';
import { extractApiError } from '../../services/api';
import type { ClientListItem } from '../../services/client.service';
import { projectService, type ProjectRecord } from '../../services/project.service';
import { formatINR } from '../../utils/formatters';
import { PROJECT_STATUSES } from '../../validations/client.schema';
import { projectFormSchema, type ProjectFormValues } from '../../validations/project.schema';

function toDateInputValue(dateInput?: string | Date | null): string {
  if (!dateInput) return '';
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

interface ProjectFormModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
  clients: ClientListItem[];
  editingProject: ProjectRecord | null;
  defaultClientId?: string;
}

export function ProjectFormModal({
  open,
  onClose,
  onSaved,
  clients,
  editingProject,
  defaultClientId,
}: ProjectFormModalProps) {
  const toast = useToast();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: {
      client: '',
      projectTitle: '',
      projectDescription: '',
      startDate: toDateInputValue(new Date()),
      expectedCompletionDate: '',
      projectCost: 0,
      amountPaid: 0,
      status: 'Planning',
      internalNotes: '',
      isEditMode: false,
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingProject) {
      reset({
        client: editingProject.client?.id || '',
        projectTitle: editingProject.projectTitle,
        projectDescription: editingProject.projectDescription,
        startDate: toDateInputValue(editingProject.startDate),
        expectedCompletionDate: toDateInputValue(editingProject.expectedCompletionDate),
        projectCost: editingProject.projectCost,
        amountPaid: editingProject.amountPaid,
        status: editingProject.status,
        internalNotes: editingProject.internalNotes || '',
        isEditMode: true,
      });
    } else {
      reset({
        client: defaultClientId || clients[0]?.id || '',
        projectTitle: '',
        projectDescription: '',
        startDate: toDateInputValue(new Date()),
        expectedCompletionDate: '',
        projectCost: 0,
        amountPaid: 0,
        status: 'Planning',
        internalNotes: '',
        isEditMode: false,
      });
    }
  }, [open, editingProject, defaultClientId, clients, reset]);

  const startDate = watch('startDate');
  const expectedCompletionDate = watch('expectedCompletionDate');
  const projectCost = Number(watch('projectCost') || 0);
  const amountPaid = Number(watch('amountPaid') || 0);

  const durationDays = useMemo(() => {
    if (!startDate || !expectedCompletionDate) return null;
    const s = new Date(startDate);
    const e = new Date(expectedCompletionDate);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return null;
    return Math.round((e.getTime() - s.getTime()) / (24 * 60 * 60 * 1000)) + 1;
  }, [startDate, expectedCompletionDate]);

  const pendingAmount = Math.max(0, projectCost - amountPaid);

  const onSubmit = async (values: ProjectFormValues) => {
    try {
      if (editingProject) {
        await projectService.update(editingProject.id, {
          client: values.client,
          projectTitle: values.projectTitle,
          projectDescription: values.projectDescription,
          startDate: values.startDate,
          expectedCompletionDate: values.expectedCompletionDate,
          status: values.status,
          internalNotes: values.internalNotes,
        });
        toast.success('Project updated', `"${values.projectTitle}" has been updated.`);
      } else {
        await projectService.create({
          client: values.client,
          projectTitle: values.projectTitle,
          projectDescription: values.projectDescription,
          startDate: values.startDate,
          expectedCompletionDate: values.expectedCompletionDate,
          projectCost: Number(values.projectCost || 0),
          amountPaid: Number(values.amountPaid || 0),
          status: values.status,
          internalNotes: values.internalNotes,
        });
        toast.success('Project created', `"${values.projectTitle}" has been added.`);
      }
      onClose();
      await onSaved();
    } catch (err) {
      toast.error('Unable to save project', extractApiError(err));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingProject ? `Edit Project • ${editingProject.projectCode}` : 'Create New Project'}
      subtitle={
        editingProject
          ? 'Use Record Payment or Adjust Cost actions for auditable financial changes.'
          : 'Assign a new project to a registered client.'
      }
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Client"
            error={errors.client?.message}
            required
            {...register('client')}
          >
            <option value="">Select client...</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.clientName} ({c.clientCode})
              </option>
            ))}
          </Select>

          <Select
            label="Project Status"
            error={errors.status?.message}
            required
            {...register('status')}
          >
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>

          <div className="sm:col-span-2">
            <Input
              label="Project Title"
              placeholder="e.g. Enterprise CRM Integration"
              error={errors.projectTitle?.message}
              required
              {...register('projectTitle')}
            />
          </div>

          <Input
            label="Project Start Date"
            type="date"
            error={errors.startDate?.message}
            required
            {...register('startDate')}
          />
          <Input
            label="Expected Completion Date"
            type="date"
            error={errors.expectedCompletionDate?.message}
            required
            {...register('expectedCompletionDate')}
          />

          {!editingProject && (
            <>
              <Input
                label="Project Cost (INR)"
                type="number"
                min={0}
                step="1"
                error={errors.projectCost?.message}
                required
                {...register('projectCost')}
              />
              <Input
                label="Initial Amount Paid (INR)"
                type="number"
                min={0}
                step="1"
                error={errors.amountPaid?.message}
                {...register('amountPaid')}
              />
            </>
          )}
        </div>

        <Textarea
          label="Project Description"
          rows={3}
          placeholder="Deliverables, milestones, and technical scope..."
          error={errors.projectDescription?.message}
          required
          {...register('projectDescription')}
        />

        <Textarea
          label="Internal Notes"
          rows={2}
          placeholder="Internal team remarks..."
          error={errors.internalNotes?.message}
          {...register('internalNotes')}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-emerald-900">
            <Calendar className="h-4 w-4 text-emerald-700" />
            <span>
              Duration: <strong>{durationDays ? `${durationDays} days` : 'Select valid dates'}</strong>
            </span>
          </div>
          {!editingProject && (
            <div className="flex items-center gap-1.5 font-medium text-slate-800">
              <IndianRupee className="h-3.5 w-3.5 text-emerald-700" />
              <span>Pending Balance:</span>
              <strong className="text-emerald-800">{formatINR(pendingAmount)}</strong>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {editingProject ? 'Save Changes' : 'Create Project'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
