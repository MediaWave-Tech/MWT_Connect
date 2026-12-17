import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Calendar, IndianRupee } from 'lucide-react';
import { Badge, getStatusBadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { PaymentMethodField } from '../../components/ui/PaymentMethodField';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { useToast } from '../../context/ToastContext';
import { extractApiError } from '../../services/api';
import type { InternshipDomainItem } from '../../services/domain.service';
import { internService, type InternRecord } from '../../services/intern.service';
import { formatINR, fromDateTimeLocalIST, toDateTimeLocalIST } from '../../utils/formatters';
import { internSchema, type InternFormValues } from '../../validations/intern.schema';

const ACADEMIC_YEARS = ['1st Year', '2nd Year', '3rd Year', 'Final Year', 'Graduate', 'Post Graduate'];

function toDateInputValue(dateInput: string | Date | undefined): string {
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

function previewDurationAndStatus(startStr: string, endStr: string) {
  if (!startStr || !endStr) return null;
  const start = new Date(`${startStr}T00:00:00+05:30`);
  const end = new Date(`${endStr}T00:00:00+05:30`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return null;

  const days = Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
  const todayStr = toDateInputValue(new Date());
  const today = new Date(`${todayStr}T00:00:00+05:30`);

  let status = 'Active';
  if (today < start) {
    status = 'Upcoming';
  } else if (today > end) {
    status = 'Completed';
  } else {
    const remaining = Math.round((end.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
    if (remaining <= 7) status = 'Expiring Soon';
  }

  return { days, status };
}

interface InternFormModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
  domains: InternshipDomainItem[];
  editingIntern: InternRecord | null;
}

export function InternFormModal({
  open,
  onClose,
  onSaved,
  domains,
  editingIntern,
}: InternFormModalProps) {
  const toast = useToast();

  const availableDomains = useMemo(() => {
    return domains.filter(
      (d) => d.isActive || (editingIntern?.domain && d.id === editingIntern.domain.id)
    );
  }, [domains, editingIntern]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<InternFormValues>({
    resolver: zodResolver(internSchema),
    defaultValues: {
      studentName: '',
      mobileNumber: '',
      email: '',
      collegeName: '',
      academicYear: 'Final Year',
      department: '',
      domain: '',
      city: '',
      startDate: '',
      endDate: '',
      certificateStatus: 'Not Issued',
      notes: '',
      totalFees: 0,
      feesPaid: 0,
      paymentMethod: 'UPI',
      paidAt: toDateTimeLocalIST(),
      paymentNote: '',
      feeAdjustmentReason: '',
      isEditMode: false,
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingIntern) {
      reset({
        studentName: editingIntern.studentName,
        mobileNumber: editingIntern.mobileNumber,
        email: editingIntern.email,
        collegeName: editingIntern.collegeName,
        academicYear: editingIntern.academicYear,
        department: editingIntern.department,
        domain: editingIntern.domain?.id || '',
        city: editingIntern.city,
        startDate: toDateInputValue(editingIntern.startDate),
        endDate: toDateInputValue(editingIntern.endDate),
        certificateStatus: editingIntern.certificateStatus,
        notes: editingIntern.notes || '',
        totalFees: editingIntern.totalFees || 0,
        feesPaid: editingIntern.feesPaid || 0,
        paymentMethod: 'UPI',
        paidAt: toDateTimeLocalIST(),
        paymentNote: '',
        feeAdjustmentReason: '',
        isEditMode: true,
      });
    } else {
      const today = toDateInputValue(new Date());
      reset({
        studentName: '',
        mobileNumber: '',
        email: '',
        collegeName: '',
        academicYear: 'Final Year',
        department: '',
        domain: availableDomains[0]?.id || '',
        city: '',
        startDate: today,
        endDate: '',
        certificateStatus: 'Not Issued',
        notes: '',
        totalFees: 0,
        feesPaid: 0,
        paymentMethod: 'UPI',
        paidAt: toDateTimeLocalIST(),
        paymentNote: '',
        feeAdjustmentReason: '',
        isEditMode: false,
      });
    }
  }, [open, editingIntern, availableDomains, reset]);

  const startDate = watch('startDate');
  const endDate = watch('endDate');
  const totalFees = Number(watch('totalFees') || 0);
  const feesPaidInput = Number(watch('feesPaid') || 0);
  const paymentMethod = watch('paymentMethod') || '';
  const effectivePaid = editingIntern ? editingIntern.feesPaid : feesPaidInput;
  const pendingFeesPreview = Math.max(0, totalFees - effectivePaid);
  const feeStatusPreview =
    totalFees <= 0
      ? effectivePaid > 0
        ? 'Paid'
        : 'No Fee'
      : effectivePaid <= 0
        ? 'Unpaid'
        : effectivePaid >= totalFees
          ? 'Paid'
          : 'Partial';
  const feesChangedInEdit = Boolean(editingIntern && totalFees !== editingIntern.totalFees);
  const preview = useMemo(() => previewDurationAndStatus(startDate, endDate), [startDate, endDate]);

  const onSubmit = async (values: InternFormValues) => {
    try {
      if (editingIntern) {
        if ((values.totalFees ?? 0) < editingIntern.feesPaid) {
          toast.error(
            'Invalid total fees',
            `Total fees cannot be lower than already paid amount (${formatINR(editingIntern.feesPaid)}).`
          );
          return;
        }
        await internService.update(editingIntern.id, {
          studentName: values.studentName,
          mobileNumber: values.mobileNumber,
          email: values.email,
          collegeName: values.collegeName,
          academicYear: values.academicYear,
          department: values.department,
          domain: values.domain,
          city: values.city,
          startDate: values.startDate,
          endDate: values.endDate,
          certificateStatus: values.certificateStatus,
          notes: values.notes,
          totalFees: Number(values.totalFees || 0),
          feeAdjustmentReason: values.feeAdjustmentReason || undefined,
        });
        toast.success('Intern updated', `${values.studentName}'s record has been updated.`);
      } else {
        await internService.create({
          studentName: values.studentName,
          mobileNumber: values.mobileNumber,
          email: values.email,
          collegeName: values.collegeName,
          academicYear: values.academicYear,
          department: values.department,
          domain: values.domain,
          city: values.city,
          startDate: values.startDate,
          endDate: values.endDate,
          certificateStatus: values.certificateStatus,
          notes: values.notes,
          totalFees: Number(values.totalFees || 0),
          feesPaid: Number(values.feesPaid || 0),
          paymentMethod:
            Number(values.feesPaid || 0) > 0 ? values.paymentMethod?.trim() || 'UPI' : undefined,
          paidAt: Number(values.feesPaid || 0) > 0 ? fromDateTimeLocalIST(values.paidAt) : undefined,
          paymentNote: Number(values.feesPaid || 0) > 0 ? values.paymentNote : undefined,
        });
        toast.success('Intern registered', `${values.studentName} has been added.`);
      }
      onClose();
      await onSaved();
    } catch (err) {
      toast.error('Unable to save intern', extractApiError(err));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingIntern ? `Edit Intern • ${editingIntern.internCode}` : 'Register New Intern'}
      subtitle="Duration and internship status are automatically calculated in Asia/Kolkata."
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Student Name"
            placeholder="Full student name"
            error={errors.studentName?.message}
            required
            {...register('studentName')}
          />
          <Input
            label="Mobile Number"
            placeholder="e.g. 9876543210"
            error={errors.mobileNumber?.message}
            required
            {...register('mobileNumber')}
          />
          <Input
            label="Email Address"
            type="email"
            placeholder="student@college.edu"
            error={errors.email?.message}
            required
            {...register('email')}
          />
          <Input
            label="City"
            placeholder="e.g. Pune"
            error={errors.city?.message}
            required
            {...register('city')}
          />
          <Input
            label="College Name"
            placeholder="College or university name"
            error={errors.collegeName?.message}
            required
            {...register('collegeName')}
          />
          <Select
            label="Academic Year"
            error={errors.academicYear?.message}
            required
            {...register('academicYear')}
          >
            {ACADEMIC_YEARS.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </Select>
          <Input
            label="Department"
            placeholder="e.g. Computer Science"
            error={errors.department?.message}
            required
            {...register('department')}
          />
          <Select
            label="Internship Domain"
            error={errors.domain?.message}
            required
            {...register('domain')}
          >
            <option value="">Select domain...</option>
            {availableDomains.map((domain) => (
              <option key={domain.id} value={domain.id}>
                {domain.name} {!domain.isActive ? '(Inactive)' : ''}
              </option>
            ))}
          </Select>
          <Input
            label="Internship Start Date"
            type="date"
            error={errors.startDate?.message}
            required
            {...register('startDate')}
          />
          <Input
            label="Internship End Date"
            type="date"
            error={errors.endDate?.message}
            required
            {...register('endDate')}
          />
        </div>

        {preview && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-emerald-900">
              <Calendar className="h-4 w-4 text-emerald-700" />
              <span>
                Calculated Duration: <strong>{preview.days} days</strong> (
                {Math.floor(preview.days / 7)} wks {preview.days % 7} days)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-600">Automatic Status:</span>
              <Badge variant={getStatusBadgeVariant(preview.status)}>{preview.status}</Badge>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Certificate Status"
            error={errors.certificateStatus?.message}
            {...register('certificateStatus')}
          >
            <option value="Not Issued">Not Issued</option>
            <option value="In Progress">In Progress</option>
            <option value="Issued">Issued</option>
          </Select>
        </div>

        {/* Dynamic Internship Fees Section */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-slate-900">Internship Fees Details</p>
              <p className="text-xs text-slate-500">
                {editingIntern
                  ? 'Update total fees below. Use Record Fee Payment from the list or profile to add installments.'
                  : 'Set total fees, optional initial paid amount, received method, and IST date/time.'}
              </p>
            </div>
            <Badge variant={getStatusBadgeVariant(feeStatusPreview)}>{feeStatusPreview}</Badge>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Total Fees (INR)"
              type="number"
              min={editingIntern ? editingIntern.feesPaid : 0}
              step="1"
              hint={
                editingIntern
                  ? `Minimum: ${formatINR(editingIntern.feesPaid)} (already paid)`
                  : undefined
              }
              error={errors.totalFees?.message}
              {...register('totalFees')}
            />

            {!editingIntern ? (
              <Input
                label="Paid Amount (INR)"
                type="number"
                min={0}
                step="1"
                error={errors.feesPaid?.message}
                {...register('feesPaid')}
              />
            ) : (
              <div>
                <p className="mb-1.5 block text-sm font-medium text-slate-700">Already Paid</p>
                <div className="flex h-[42px] items-center rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-emerald-700">
                  {formatINR(editingIntern.feesPaid)}
                </div>
              </div>
            )}
          </div>

          {!editingIntern && feesPaidInput > 0 && (
            <div className="space-y-4 border-t border-slate-200 pt-4">
              <PaymentMethodField
                value={paymentMethod}
                onChange={(val) => setValue('paymentMethod', val, { shouldValidate: true })}
                error={errors.paymentMethod?.message}
                required
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Received Date & Time (IST)"
                  type="datetime-local"
                  error={errors.paidAt?.message}
                  {...register('paidAt')}
                />
                <Input
                  label="Payment Reference / Note"
                  placeholder="e.g. UTR #123456, registration advance"
                  error={errors.paymentNote?.message}
                  {...register('paymentNote')}
                />
              </div>
            </div>
          )}

          {feesChangedInEdit && (
            <Input
              label="Fee Update Reason (Optional)"
              placeholder="e.g. Scholarship discount or batch extension"
              error={errors.feeAdjustmentReason?.message}
              {...register('feeAdjustmentReason')}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-2 text-xs">
            <div className="flex items-center gap-1.5 text-slate-700">
              <IndianRupee className="h-3.5 w-3.5 text-emerald-700" />
              <span>Pending Fees:</span>
              <strong className="text-amber-800">{formatINR(pendingFeesPreview)}</strong>
            </div>
            <span className="text-slate-600">
              Full: <strong>{formatINR(totalFees)}</strong> • Paid:{' '}
              <strong className="text-emerald-800">{formatINR(effectivePaid)}</strong>
            </span>
          </div>
        </div>

        <Textarea
          label="Notes"
          rows={3}
          placeholder="Optional observations, mentor notes, or onboarding remarks..."
          error={errors.notes?.message}
          {...register('notes')}
        />

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {editingIntern ? 'Save Changes' : 'Register Intern'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
