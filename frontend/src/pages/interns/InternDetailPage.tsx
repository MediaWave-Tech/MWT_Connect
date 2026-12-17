import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, Edit2, GraduationCap, Mail, MapPin, Phone, Trash2 } from 'lucide-react';
import { Badge, getStatusBadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Skeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { extractApiError } from '../../services/api';
import { domainService, type InternshipDomainItem } from '../../services/domain.service';
import { internService, type InternRecord } from '../../services/intern.service';
import { formatDateIST, formatDateTimeIST } from '../../utils/formatters';
import { InternFormModal } from './InternFormModal';

export function InternDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [intern, setIntern] = useState<InternRecord | null>(null);
  const [domains, setDomains] = useState<InternshipDomainItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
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
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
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
        </div>
      )}

      <InternFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={loadData}
        domains={domains}
        editingIntern={intern}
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
