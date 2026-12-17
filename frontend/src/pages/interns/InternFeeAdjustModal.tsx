import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Textarea } from '../../components/ui/Textarea';
import { useToast } from '../../context/ToastContext';
import { extractApiError } from '../../services/api';
import { internService, type InternRecord } from '../../services/intern.service';
import { formatINR } from '../../utils/formatters';
import { adjustInternFeesSchema, type AdjustInternFeesValues } from '../../validations/intern.schema';

interface InternFeeAdjustModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
  intern: InternRecord | null;
}

export function InternFeeAdjustModal({
  open,
  onClose,
  onSaved,
  intern,
}: InternFeeAdjustModalProps) {
  const toast = useToast();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<AdjustInternFeesValues>({
    resolver: zodResolver(adjustInternFeesSchema),
    defaultValues: {
      totalFees: 0,
      reason: '',
    },
  });

  useEffect(() => {
    if (!open || !intern) return;
    reset({
      totalFees: intern.totalFees,
      reason: '',
    });
  }, [open, intern, reset]);

  const nextTotal = Number(watch('totalFees') || 0);
  const nextPending = intern ? Math.max(0, nextTotal - intern.feesPaid) : 0;

  const onSubmit = async (values: AdjustInternFeesValues) => {
    if (!intern) return;
    if (values.totalFees < intern.feesPaid) {
      toast.error(
        'Invalid total fees',
        `Total fees cannot be lower than already paid amount (${formatINR(intern.feesPaid)}).`
      );
      return;
    }

    try {
      await internService.adjustFees(intern.id, values);
      toast.success('Total fees updated', `Updated total fees to ${formatINR(values.totalFees)}.`);
      onClose();
      await onSaved();
    } catch (err) {
      toast.error('Fee update failed', extractApiError(err));
    }
  };

  if (!intern) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Update Internship Fees • ${intern.internCode}`}
      subtitle={`${intern.studentName} • Changes are recorded in the fee adjustment log.`}
      maxWidth="md"
    >
      <div className="mb-4 grid grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-center text-xs">
        <div>
          <p className="text-slate-400">Current Total</p>
          <p className="mt-0.5 font-semibold text-slate-900">{formatINR(intern.totalFees)}</p>
        </div>
        <div>
          <p className="text-slate-400">Already Paid</p>
          <p className="mt-0.5 font-semibold text-emerald-700">{formatINR(intern.feesPaid)}</p>
        </div>
        <div>
          <p className="text-slate-400">New Pending</p>
          <p className="mt-0.5 font-semibold text-amber-700">{formatINR(nextPending)}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          label="Total Internship Fees (INR)"
          type="number"
          min={intern.feesPaid}
          step="1"
          hint={`Minimum allowed: ${formatINR(intern.feesPaid)} (already paid)`}
          error={errors.totalFees?.message}
          required
          {...register('totalFees')}
        />

        <Textarea
          label="Reason (Optional)"
          rows={2}
          placeholder="e.g. Fee revision, scholarship discount, or extended duration..."
          error={errors.reason?.message}
          {...register('reason')}
        />

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            Save Total Fees
          </Button>
        </div>
      </form>
    </Modal>
  );
}
