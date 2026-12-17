import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Edit2,
  GraduationCap,
  IndianRupee,
  Mail,
  MapPin,
  Phone,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { Badge, getStatusBadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { extractApiError } from '../../services/api';
import { domainService, type InternshipDomainItem } from '../../services/domain.service';
import {
  internService,
  type InternFeePaymentEntry,
  type InternRecord,
} from '../../services/intern.service';
import { formatDateIST, formatDateTimeIST, formatINR } from '../../utils/formatters';
import { InternFeeAdjustModal } from './InternFeeAdjustModal';
import { InternFeePaymentModal } from './InternFeePaymentModal';
import { InternFormModal } from './InternFormModal';

export function InternDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [intern, setIntern] = useState<InternRecord | null>(null);
  const [domains, setDomains] = useState<InternshipDomainItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [deletePaymentTarget, setDeletePaymentTarget] = useState<InternFeePaymentEntry | null>(null);
  const [isRemovingPayment, setIsRemovingPayment] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const [internRes, domainsRes] = await Promise.all([internService.getById(id), domainService.list()]);
      setIntern(internRes);
      setDomains(domainsRes);
    } catch (err) {
      toast.error('Failed to load intern profile', extractApiError(err));
      navigate('/interns');
    } finally {
      setIsLoading(false);
    }
  }, [id, navigate, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDelete = async () => {
    if (!intern) return;
    setIsDeleting(true);
    try {
      await internService.remove(intern.id);
      toast.success('Intern deleted', `${intern.studentName} has been removed.`);
      navigate('/interns');
    } catch (err) {
      toast.error('Delete failed', extractApiError(err));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeletePayment = async () => {
    if (!intern || !deletePaymentTarget) return;
    setIsRemovingPayment(true);
    try {
      const updated = await internService.deleteFeePayment(intern.id, deletePaymentTarget.id);
      setIntern(updated);
      toast.success('Payment entry removed', 'Fee totals and pending balance were recalculated.');
      setDeletePaymentTarget(null);
    } catch (err) {
      toast.error('Remove failed', extractApiError(err));
    } finally {
      setIsRemovingPayment(false);
    }
  };

  return (
    <DashboardLayout
      title={intern ? intern.studentName : 'Intern Profile'}
      subtitle={intern ? `${intern.internCode} • ${intern.domain?.name || 'Unassigned'}` : 'Loading intern details'}
      actions={
        <>
          <Link to="/interns">
            <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
              All Interns
            </Button>
          </Link>
          {intern && (
            <>
              <Button
                size="sm"
                leftIcon={<IndianRupee className="h-3.5 w-3.5" />}
                onClick={() => setPaymentOpen(true)}
                disabled={intern.pendingFees <= 0}
              >
                Record Fee Payment
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
                onClick={() => setAdjustOpen(true)}
              >
                Update Fees
              </Button>
              <Button variant="outline" size="sm" leftIcon={<Edit2 className="h-3.5 w-3.5" />} onClick={() => setEditOpen(true)}>
                Edit Profile
              </Button>
              <Button variant="danger" size="sm" leftIcon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setDeleteOpen(true)}>
                Delete
              </Button>
            </>
          )}
        </>
      }
    >
      {isLoading || !intern ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Skeleton className="h-64 lg:col-span-2" />
          <Skeleton className="h-64" />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Fee Summary Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Full Internship Fees</p>
              <p className="mt-2 text-2xl font-semibold text-slate-900">{formatINR(intern.totalFees)}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Total Fees Paid</p>
              <p className="mt-2 text-2xl font-semibold text-emerald-700">{formatINR(intern.feesPaid)}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Pending Balance</p>
              <p className="mt-2 text-2xl font-semibold text-amber-700">{formatINR(intern.pendingFees)}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-slate-500">Fee Payment Status</p>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <Badge variant={getStatusBadgeVariant(intern.feeStatus)}>{intern.feeStatus}</Badge>
                <span className="text-xs text-slate-500">
                  {intern.feePayments.length} receipt{intern.feePayments.length === 1 ? '' : 's'}
                </span>
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="space-y-5 lg:col-span-2">
              <Card>
                <CardHeader
                  title="Student & Internship Details"
                  action={<Badge variant={getStatusBadgeVariant(intern.status)}>{intern.status}</Badge>}
                />
                <div className="grid grid-cols-1 gap-5 p-6 sm:grid-cols-2">
                  <div className="flex items-start gap-2.5">
                    <Phone className="mt-0.5 h-4 w-4 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-400">Mobile Number</p>
                      <p className="text-sm font-medium text-slate-900">{intern.mobileNumber}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Mail className="mt-0.5 h-4 w-4 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-400">Email Address</p>
                      <p className="text-sm font-medium text-slate-900">{intern.email}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <GraduationCap className="mt-0.5 h-4 w-4 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-400">College / Department / Year</p>
                      <p className="text-sm font-medium text-slate-900">{intern.collegeName}</p>
                      <p className="text-xs text-slate-500">
                        {intern.department} • {intern.academicYear}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-400">City</p>
                      <p className="text-sm font-medium text-slate-900">{intern.city}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Calendar className="mt-0.5 h-4 w-4 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-400">Internship Period</p>
                      <p className="text-sm font-medium text-slate-900">
                        {formatDateIST(intern.startDate)} → {formatDateIST(intern.endDate)}
                      </p>
                      <p className="text-xs text-slate-500">{intern.durationDays} days inclusive</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Clock className="mt-0.5 h-4 w-4 text-slate-400" />
                    <div>
                      <p className="text-xs text-slate-400">Certificate & Registration</p>
                      <div className="mt-1 flex items-center gap-2">
                        <Badge variant={getStatusBadgeVariant(intern.certificateStatus)}>
                          {intern.certificateStatus}
                        </Badge>
                        <span className="text-xs text-slate-500">
                          Reg: {formatDateIST(intern.registrationDate)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {intern.notes && (
                  <div className="border-t border-slate-100 px-6 py-4">
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Notes</p>
                    <p className="mt-1.5 text-sm text-slate-700 whitespace-pre-line">{intern.notes}</p>
                  </div>
                )}
              </Card>

              <Card>
                <CardHeader
                  title="Fee Payment Ledger"
                  subtitle={`${intern.feePayments.length} payment entry(s) • Exact IST date & time`}
                  action={
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<IndianRupee className="h-3.5 w-3.5" />}
                      onClick={() => setPaymentOpen(true)}
                      disabled={intern.pendingFees <= 0}
                    >
                      Add Payment
                    </Button>
                  }
                />
                {intern.feePayments.length === 0 ? (
                  <EmptyState
                    title="No fee payments recorded"
                    description="Record fee installments with received method, date, and time."
                  />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {[...intern.feePayments].reverse().map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-col gap-2 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-emerald-700">
                              +{formatINR(p.amount)}
                            </span>
                            <Badge variant="neutral">{p.paymentMethod}</Badge>
                          </div>
                          {p.note && <p className="text-xs text-slate-600">{p.note}</p>}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-slate-500 whitespace-nowrap">
                            {formatDateTimeIST(p.paidAt)}
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeletePaymentTarget(p)}
                            title="Remove payment entry"
                            aria-label="Remove payment entry"
                            className="text-red-600 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            <div className="space-y-5">
              <Card>
                <CardHeader title="Internship History" subtitle="Status & milestone log" />
                <div className="divide-y divide-slate-100">
                  {intern.statusHistory.length === 0 ? (
                    <p className="p-5 text-xs text-slate-500">No history entries recorded.</p>
                  ) : (
                    [...intern.statusHistory].reverse().map((entry, idx) => (
                      <div key={idx} className="px-5 py-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant={getStatusBadgeVariant(entry.status)}>{entry.status}</Badge>
                          <span className="text-[11px] text-slate-400">{formatDateTimeIST(entry.changedAt)}</span>
                        </div>
                        {entry.note && <p className="mt-1.5 text-xs text-slate-600">{entry.note}</p>}
                      </div>
                    ))
                  )}
                </div>
              </Card>

              <Card>
                <CardHeader title="Fee Adjustments" subtitle="Audit trail for full fees updates" />
                {intern.feeAdjustments.length === 0 ? (
                  <p className="p-5 text-xs text-slate-500">No fee adjustments recorded.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {[...intern.feeAdjustments].reverse().map((adj) => (
                      <div key={adj.id} className="px-5 py-3.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-900">
                            {formatINR(adj.previousFees)} → {formatINR(adj.newFees)}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {formatDateTimeIST(adj.adjustedAt)}
                          </span>
                        </div>
                        {adj.reason && <p className="mt-1 text-xs text-slate-600">{adj.reason}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        </div>
      )}

      <InternFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={loadData}
        domains={domains}
        editingIntern={intern}
      />

      <InternFeePaymentModal
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        onSaved={loadData}
        onOpenAdjustFees={() => setAdjustOpen(true)}
        intern={intern}
      />

      <InternFeeAdjustModal
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        onSaved={loadData}
        intern={intern}
      />

      <ConfirmDialog
        open={Boolean(deletePaymentTarget)}
        onClose={() => setDeletePaymentTarget(null)}
        onConfirm={handleDeletePayment}
        isLoading={isRemovingPayment}
        title="Remove Fee Payment Entry"
        description={`Remove payment of ${formatINR(deletePaymentTarget?.amount)} (${deletePaymentTarget?.paymentMethod})? Paid and pending fee balances will recalculate automatically.`}
        confirmLabel="Remove Payment"
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        isLoading={isDeleting}
        title="Delete Intern Record"
        description={`Are you sure you want to delete ${intern?.studentName}? This cannot be undone.`}
        confirmLabel="Delete Intern"
      />
    </DashboardLayout>
  );
}
