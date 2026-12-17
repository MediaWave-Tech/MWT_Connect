import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { PaymentMethodField } from '../../components/ui/PaymentMethodField';
import { Textarea } from '../../components/ui/Textarea';
import { useToast } from '../../context/ToastContext';
import { extractApiError } from '../../services/api';
import { internService, type InternRecord } from '../../services/intern.service';
import { formatINR, fromDateTimeLocalIST, toDateTimeLocalIST } from '../../utils/formatters';
import {
  recordInternFeePaymentSchema,
  type RecordInternFeePaymentValues,
} from '../../validations/intern.schema';

interface InternFeePaymentModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
  onOpenAdjustFees: () => void;
  intern: InternRecord | null;
}

export function InternFeePaymentModal({
  open,
  onClose,
  onSaved,
  onOpenAdjustFees,
  intern,
}: InternFeePaymentModalProps) {
  const toast = useToast();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RecordInternFeePaymentValues>({
    resolver: zodResolver(recordInternFeePaymentSchema),
    defaultValues: {
      amount: 0,
      paymentMethod: 'UPI',
      paidAt: toDateTimeLocalIST(),
      note: '',
    },
  });

  useEffect(() => {
    if (!open || !intern) return;
    reset({
      amount: intern.pendingFees > 0 ? intern.pendingFees : 0,
      paymentMethod: 'UPI',
      paidAt: toDateTimeLocalIST(),
      note: '',
    });
  }, [open, intern, reset]);

  const enteredAmount = Number(watch('amount') || 0);
  const paymentMethod = watch('paymentMethod') || '';
  const exceedsPending = intern ? enteredAmount > intern.pendingFees : false;

  const onSubmit = async (values: RecordInternFeePaymentValues) => {
    if (!intern) return;
    if (values.amount > intern.pendingFees) {
      toast.error(
        'Payment exceeds pending fees',
        `Maximum payable without updating total fees is ${formatINR(intern.pendingFees)}.`
      );
      return;
    }

    try {
      await internService.recordFeePayment(intern.id, {
        amount: values.amount,
        paymentMethod: values.paymentMethod.trim(),
        paidAt: fromDateTimeLocalIST(values.paidAt),
        note: values.note,
      });
      toast.success(
        'Fee payment recorded',
        `Recorded ${formatINR(values.amount)} via ${values.paymentMethod} for ${intern.studentName}.`
      );
      onClose();
      await onSaved();
    } catch (err) {
      toast.error('Payment failed', extractApiError(err));
    }
  };

  if (!intern) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Record Fee Payment • ${intern.internCode}`}
      subtitle={`${intern.studentName} • ${intern.domain?.name || 'Unassigned'}`}
      maxWidth="md"
    >
      <div className="mb-4 grid grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-center text-xs">
        <div>
          <p className="text-slate-400">Total Fees</p>
          <p className="mt-0.5 font-semibold text-slate-900">{formatINR(intern.totalFees)}</p>
        </div>
        <div>
          <p className="text-slate-400">Paid</p>
          <p className="mt-0.5 font-semibold text-emerald-700">{formatINR(intern.feesPaid)}</p>
        </div>
        <div>
          <p className="text-slate-400">Pending</p>
          <p className="mt-0.5 font-semibold text-amber-700">{formatINR(intern.pendingFees)}</p>
        </div>
      </div>

      {exceedsPending && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div className="space-y-1.5">
              <p className="font-medium">
                Entered payment ({formatINR(enteredAmount)}) exceeds pending balance (
                {formatINR(intern.pendingFees)}).
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdjustFees();
                }}
                className="font-semibold text-emerald-800 underline hover:text-emerald-900"
              >
                Update Total Fees First →
              </button>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Received Amount (INR)"
            type="number"
            min={1}
            step="1"
            error={errors.amount?.message}
            required
            {...register('amount')}
          />

          <Input
            label="Date & Time (IST)"
            type="datetime-local"
            error={errors.paidAt?.message}
            required
            {...register('paidAt')}
          />
        </div>

        <PaymentMethodField
          value={paymentMethod}
          onChange={(val) => setValue('paymentMethod', val, { shouldValidate: true })}
          error={errors.paymentMethod?.message}
          required
        />

        <Textarea
          label="Reference / Note"
          rows={2}
          placeholder="UTR / Transaction ID, receipt number, or installment remark..."
          error={errors.note?.message}
          {...register('note')}
        />

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting} disabled={exceedsPending || intern.pendingFees <= 0}>
            Save Fee Payment
          </Button>
        </div>
      </form>
    </Modal>
  );
}
