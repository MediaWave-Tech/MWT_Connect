import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { useToast } from '../../context/ToastContext';
import { extractApiError } from '../../services/api';
import { projectService, type ProjectRecord } from '../../services/project.service';
import { formatINR } from '../../utils/formatters';
import { recordPaymentSchema, type RecordPaymentValues } from '../../validations/project.schema';

interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
  onOpenCostAdjust: () => void;
  project: ProjectRecord | null;
}

export function PaymentModal({
  open,
  onClose,
  onSaved,
  onOpenCostAdjust,
  project,
}: PaymentModalProps) {
  const toast = useToast();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RecordPaymentValues>({
    resolver: zodResolver(recordPaymentSchema),
    defaultValues: {
      amount: 0,
      paymentMethod: 'Bank Transfer',
      paidAt: '',
      note: '',
    },
  });

  useEffect(() => {
    if (!open || !project) return;
    reset({
      amount: project.pendingAmount > 0 ? project.pendingAmount : 0,
      paymentMethod: 'Bank Transfer',
      paidAt: new Date().toISOString().slice(0, 10),
      note: '',
    });
  }, [open, project, reset]);

  const enteredAmount = Number(watch('amount') || 0);
  const exceedsPending = project ? enteredAmount > project.pendingAmount : false;

  const onSubmit = async (values: RecordPaymentValues) => {
    if (!project) return;
    if (values.amount > project.pendingAmount) {
      toast.error(
        'Payment exceeds project cost',
        `Maximum payable without cost adjustment is ${formatINR(project.pendingAmount)}.`
      );
      return;
    }

    try {
      await projectService.recordPayment(project.id, values);
      toast.success('Payment recorded', `Recorded ${formatINR(values.amount)} for ${project.projectTitle}.`);
      onClose();
      await onSaved();
    } catch (err) {
      toast.error('Payment failed', extractApiError(err));
    }
  };

  if (!project) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Record Payment • ${project.projectCode}`}
      subtitle={project.projectTitle}
      maxWidth="md"
    >
      <div className="mb-4 grid grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-center text-xs">
        <div>
          <p className="text-slate-400">Total Cost</p>
          <p className="mt-0.5 font-semibold text-slate-900">{formatINR(project.projectCost)}</p>
        </div>
        <div>
          <p className="text-slate-400">Paid</p>
          <p className="mt-0.5 font-semibold text-emerald-700">{formatINR(project.amountPaid)}</p>
        </div>
        <div>
          <p className="text-slate-400">Pending</p>
          <p className="mt-0.5 font-semibold text-amber-700">{formatINR(project.pendingAmount)}</p>
        </div>
      </div>

      {exceedsPending && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div className="space-y-1.5">
              <p className="font-medium">
                Entered payment ({formatINR(enteredAmount)}) exceeds pending balance (
                {formatINR(project.pendingAmount)}).
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCostAdjust();
                }}
                className="font-semibold text-emerald-800 underline hover:text-emerald-900"
              >
                Adjust Project Cost First →
              </button>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          label="Payment Amount (INR)"
          type="number"
          min={1}
          step="1"
          error={errors.amount?.message}
          required
          {...register('amount')}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select label="Payment Method" error={errors.paymentMethod?.message} {...register('paymentMethod')}>
            <option value="Bank Transfer">Bank Transfer / NEFT</option>
            <option value="UPI">UPI</option>
            <option value="Cheque">Cheque</option>
            <option value="Card">Card</option>
            <option value="Cash">Cash</option>
          </Select>

          <Input label="Payment Date" type="date" error={errors.paidAt?.message} {...register('paidAt')} />
        </div>

        <Textarea
          label="Reference / Note"
          rows={2}
          placeholder="Transaction ID, milestone note, or invoice reference..."
          error={errors.note?.message}
          {...register('note')}
        />

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting} disabled={exceedsPending || project.pendingAmount <= 0}>
            Save Payment
          </Button>
        </div>
      </form>
    </Modal>
  );
}
