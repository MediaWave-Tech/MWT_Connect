import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Textarea } from '../../components/ui/Textarea';
import { useToast } from '../../context/ToastContext';
import { extractApiError } from '../../services/api';
import { projectService, type ProjectRecord } from '../../services/project.service';
import { formatINR } from '../../utils/formatters';
import { adjustCostSchema, type AdjustCostValues } from '../../validations/project.schema';

interface CostAdjustmentModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
  project: ProjectRecord | null;
}

export function CostAdjustmentModal({
  open,
  onClose,
  onSaved,
  project,
}: CostAdjustmentModalProps) {
  const toast = useToast();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<AdjustCostValues>({
    resolver: zodResolver(adjustCostSchema),
    defaultValues: {
      newProjectCost: 0,
      reason: '',
    },
  });

  useEffect(() => {
    if (!open || !project) return;
    reset({
      newProjectCost: project.projectCost,
      reason: '',
    });
  }, [open, project, reset]);

  const newCost = Number(watch('newProjectCost') || 0);
  const newPending = project ? Math.max(0, newCost - project.amountPaid) : 0;

  const onSubmit = async (values: AdjustCostValues) => {
    if (!project) return;
    if (values.newProjectCost < project.amountPaid) {
      toast.error(
        'Invalid cost adjustment',
        `New cost cannot be lower than already paid amount (${formatINR(project.amountPaid)}).`
      );
      return;
    }

    try {
      await projectService.adjustCost(project.id, values);
      toast.success('Project cost adjusted', `Updated cost to ${formatINR(values.newProjectCost)}.`);
      onClose();
      await onSaved();
    } catch (err) {
      toast.error('Cost adjustment failed', extractApiError(err));
    }
  };

  if (!project) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Adjust Project Cost • ${project.projectCode}`}
      subtitle="Explicit cost changes are permanently recorded in the project's audit trail."
      maxWidth="md"
    >
      <div className="mb-4 grid grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-center text-xs">
        <div>
          <p className="text-slate-400">Current Cost</p>
          <p className="mt-0.5 font-semibold text-slate-900">{formatINR(project.projectCost)}</p>
        </div>
        <div>
          <p className="text-slate-400">Already Paid</p>
          <p className="mt-0.5 font-semibold text-emerald-700">{formatINR(project.amountPaid)}</p>
        </div>
        <div>
          <p className="text-slate-400">New Pending</p>
          <p className="mt-0.5 font-semibold text-amber-700">{formatINR(newPending)}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          label="New Project Cost (INR)"
          type="number"
          min={project.amountPaid}
          step="1"
          hint={`Minimum allowed: ${formatINR(project.amountPaid)} (already paid)`}
          error={errors.newProjectCost?.message}
          required
          {...register('newProjectCost')}
        />

        <Textarea
          label="Adjustment Reason"
          rows={3}
          placeholder="e.g. Approved scope expansion for additional API integrations..."
          error={errors.reason?.message}
          required
          {...register('reason')}
        />

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            Confirm Cost Adjustment
          </Button>
        </div>
      </form>
    </Modal>
  );
}
