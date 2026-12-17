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
import { clientService } from '../../services/client.service';
import { formatINR } from '../../utils/formatters';
import {
  PROJECT_STATUSES,
  clientRegistrationSchema,
  type ClientFormValues,
} from '../../validations/client.schema';

interface EditableClient {
  id: string;
  clientCode: string;
  clientName: string;
  contactNumber: string;
  email: string;
  address: string;
  internalNotes: string;
}

interface ClientFormModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
  editingClient: EditableClient | null;
}

function todayISTInput(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function ClientFormModal({
  open,
  onClose,
  onSaved,
  editingClient,
}: ClientFormModalProps) {
  const toast = useToast();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ClientFormValues>({
    resolver: zodResolver(clientRegistrationSchema),
    defaultValues: {
      clientName: '',
      contactNumber: '',
      email: '',
      address: '',
      internalNotes: '',
      includeInitialProject: true,
      projectTitle: '',
      projectDescription: '',
      startDate: todayISTInput(),
      expectedCompletionDate: '',
      projectCost: 0,
      amountPaid: 0,
      projectStatus: 'Planning',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingClient) {
      reset({
        clientName: editingClient.clientName,
        contactNumber: editingClient.contactNumber,
        email: editingClient.email,
        address: editingClient.address,
        internalNotes: editingClient.internalNotes || '',
        includeInitialProject: false,
        projectTitle: '',
        projectDescription: '',
        startDate: '',
        expectedCompletionDate: '',
        projectCost: 0,
        amountPaid: 0,
        projectStatus: 'Planning',
      });
    } else {
      reset({
        clientName: '',
        contactNumber: '',
        email: '',
        address: '',
        internalNotes: '',
        includeInitialProject: true,
        projectTitle: '',
        projectDescription: '',
        startDate: todayISTInput(),
        expectedCompletionDate: '',
        projectCost: 0,
        amountPaid: 0,
        projectStatus: 'Planning',
      });
    }
  }, [open, editingClient, reset]);

  const includeInitialProject = watch('includeInitialProject');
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

  const onSubmit = async (values: ClientFormValues) => {
    try {
      if (editingClient) {
        await clientService.update(editingClient.id, {
          clientName: values.clientName,
          contactNumber: values.contactNumber,
          email: values.email,
          address: values.address,
          internalNotes: values.internalNotes,
        });
        toast.success('Client updated', `${values.clientName}'s profile has been updated.`);
      } else {
        await clientService.create({
          clientName: values.clientName,
          contactNumber: values.contactNumber,
          email: values.email,
          address: values.address,
          internalNotes: values.internalNotes,
          initialProject: values.includeInitialProject
            ? {
                projectTitle: values.projectTitle,
                projectDescription: values.projectDescription,
                startDate: values.startDate,
                expectedCompletionDate: values.expectedCompletionDate,
                projectCost: Number(values.projectCost || 0),
                amountPaid: Number(values.amountPaid || 0),
                status: values.projectStatus,
              }
            : undefined,
        });
        toast.success('Client registered', `${values.clientName} has been onboarded.`);
      }
      onClose();
      await onSaved();
    } catch (err) {
      toast.error('Unable to save client', extractApiError(err));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingClient ? `Edit Client • ${editingClient.clientCode}` : 'Register New Client'}
      subtitle={
        editingClient
          ? 'Update client contact details and internal notes.'
          : 'Onboard a new client and optionally register their initial project.'
      }
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Client Name"
            placeholder="Company or client full name"
            error={errors.clientName?.message}
            required
            {...register('clientName')}
          />
          <Input
            label="Contact Number"
            placeholder="e.g. 9876543210"
            error={errors.contactNumber?.message}
            required
            {...register('contactNumber')}
          />
          <Input
            label="Email Address"
            type="email"
            placeholder="client@company.com"
            error={errors.email?.message}
            required
            {...register('email')}
          />
          <Input
            label="Address"
            placeholder="Street, city, state"
            error={errors.address?.message}
            required
            {...register('address')}
          />
        </div>

        <Textarea
          label="Internal Notes"
          rows={2}
          placeholder="Account manager notes, billing preferences, or SLA details..."
          error={errors.internalNotes?.message}
          {...register('internalNotes')}
        />

        {!editingClient && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <p className="text-sm font-semibold text-slate-900">Initial Project Details</p>
                <p className="text-xs text-slate-500">
                  Register the client's first project alongside onboarding.
                </p>
              </div>
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                {...register('includeInitialProject')}
              />
            </label>

            {includeInitialProject && (
              <div className="space-y-4 border-t border-slate-200 pt-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Project Title"
                    placeholder="e.g. E-Commerce Web Application"
                    error={errors.projectTitle?.message}
                    required
                    {...register('projectTitle')}
                  />
                  <Select
                    label="Project Status"
                    error={errors.projectStatus?.message}
                    required
                    {...register('projectStatus')}
                  >
                    {PROJECT_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </Select>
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
                    label="Amount Paid (INR)"
                    type="number"
                    min={0}
                    step="1"
                    error={errors.amountPaid?.message}
                    {...register('amountPaid')}
                  />
                </div>

                <Textarea
                  label="Project Description"
                  rows={2}
                  placeholder="Scope of work, deliverables, and technical requirements..."
                  error={errors.projectDescription?.message}
                  required
                  {...register('projectDescription')}
                />

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs">
                  <div className="flex items-center gap-2 text-emerald-900">
                    <Calendar className="h-4 w-4 text-emerald-700" />
                    <span>
                      Duration:{' '}
                      <strong>{durationDays ? `${durationDays} days` : 'Select valid dates'}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 font-medium text-slate-800">
                    <IndianRupee className="h-3.5 w-3.5 text-emerald-700" />
                    <span>Pending Amount:</span>
                    <strong className="text-emerald-800">{formatINR(pendingAmount)}</strong>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {editingClient ? 'Save Changes' : 'Register Client'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
