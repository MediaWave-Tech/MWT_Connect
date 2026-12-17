import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Download,
  Edit2,
  Eye,
  Filter,
  GraduationCap,
  IndianRupee,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { ColumnVisibilityMenu, type ColumnDef } from '../../components/tables/ColumnVisibilityMenu';
import { SortableHeader } from '../../components/tables/SortableHeader';
import { TablePagination } from '../../components/tables/TablePagination';
import { Badge, getStatusBadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Skeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { extractApiError } from '../../services/api';
import { domainService, type InternshipDomainItem } from '../../services/domain.service';
import {
  internService,
  type InternFilterOptions,
  type InternRecord,
} from '../../services/intern.service';
import { downloadAuthenticatedExport } from '../../utils/exportUtils';
import { formatDateIST, formatINR } from '../../utils/formatters';
import { FEE_STATUSES } from '../../validations/intern.schema';
import { InternFeeAdjustModal } from './InternFeeAdjustModal';
import { InternFeePaymentModal } from './InternFeePaymentModal';
import { InternFormModal } from './InternFormModal';

const INTERN_COLUMNS: ColumnDef[] = [
  { key: 'studentName', label: 'Student Name', alwaysVisible: true },
  { key: 'mobileNumber', label: 'Mobile' },
  { key: 'email', label: 'Email' },
  { key: 'collegeName', label: 'College' },
  { key: 'domain', label: 'Domain' },
  { key: 'department', label: 'Department' },
  { key: 'city', label: 'City' },
  { key: 'totalFees', label: 'Full Fees' },
  { key: 'feesPaid', label: 'Paid Fees' },
  { key: 'pendingFees', label: 'Pending Fees' },
  { key: 'feeStatus', label: 'Fee Status' },
  { key: 'startDate', label: 'Start Date' },
  { key: 'endDate', label: 'End Date' },
  { key: 'durationDays', label: 'Duration' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Actions', alwaysVisible: true },
];

interface InternFiltersState {
  domain: string;
  college: string;
  department: string;
  academicYear: string;
  city: string;
  status: string;
  feeStatus: string;
  startFrom: string;
  startTo: string;
  endFrom: string;
  endTo: string;
  regFrom: string;
  regTo: string;
}

const EMPTY_FILTERS: InternFiltersState = {
  domain: '',
  college: '',
  department: '',
  academicYear: '',
  city: '',
  status: '',
  feeStatus: '',
  startFrom: '',
  startTo: '',
  endFrom: '',
  endTo: '',
  regFrom: '',
  regTo: '',
};

export function InternListPage() {
  const toast = useToast();
  const [interns, setInterns] = useState<InternRecord[]>([]);
  const [domains, setDomains] = useState<InternshipDomainItem[]>([]);
  const [filterOptions, setFilterOptions] = useState<InternFilterOptions | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [sortBy, setSortBy] = useState('registrationDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<InternFiltersState>(EMPTY_FILTERS);
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({});

  const [formOpen, setFormOpen] = useState(false);
  const [editingIntern, setEditingIntern] = useState<InternRecord | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<InternRecord | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<InternRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InternRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const activeFilterCount = useMemo(
    () => Object.values(filters).filter(Boolean).length + (debouncedSearch.trim() ? 1 : 0),
    [filters, debouncedSearch]
  );

  const buildQueryParams = useCallback(
    (includePagination = true) => ({
      ...(includePagination ? { page, limit } : {}),
      sortBy,
      sortOrder,
      search: debouncedSearch.trim() || undefined,
      domain: filters.domain || undefined,
      college: filters.college || undefined,
      department: filters.department || undefined,
      academicYear: filters.academicYear || undefined,
      city: filters.city || undefined,
      status: filters.status || undefined,
      feeStatus: filters.feeStatus || undefined,
      startFrom: filters.startFrom || undefined,
      startTo: filters.startTo || undefined,
      endFrom: filters.endFrom || undefined,
      endTo: filters.endTo || undefined,
      regFrom: filters.regFrom || undefined,
      regTo: filters.regTo || undefined,
    }),
    [page, limit, sortBy, sortOrder, debouncedSearch, filters]
  );

  const loadMetadata = useCallback(async () => {
    try {
      const [domainList, options] = await Promise.all([
        domainService.list(),
        internService.getFilterOptions(),
      ]);
      setDomains(domainList);
      setFilterOptions(options);
    } catch {
      // Handled silently; main list reports errors
    }
  }, []);

  const loadInterns = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await internService.list(buildQueryParams(true));
      setInterns(res.interns);
      setTotalPages(res.meta.totalPages);
      setTotal(res.meta.total);
    } catch (err) {
      toast.error('Failed to load interns', extractApiError(err));
    } finally {
      setIsLoading(false);
    }
  }, [buildQueryParams, toast]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    loadInterns();
  }, [loadInterns]);

  const handleSort = (field: string) => {
    setPage(1);
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const updateFilter = (key: keyof InternFiltersState, value: string) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const clearAllFilters = () => {
    setPage(1);
    setSearch('');
    setFilters(EMPTY_FILTERS);
  };

  const toggleColumn = (key: string) => {
    setVisibleColumns((prev) => ({
      ...prev,
      [key]: prev[key] === false,
    }));
  };

  const isColVisible = (key: string) => visibleColumns[key] !== false;

  const handleExport = async (format: 'csv' | 'excel') => {
    setIsExporting(true);
    try {
      await downloadAuthenticatedExport(
        '/interns/export',
        { ...buildQueryParams(false), format },
        `mwt-interns.${format === 'excel' ? 'xls' : 'csv'}`
      );
      toast.success('Export ready', `Downloaded intern records as ${format.toUpperCase()}.`);
    } catch (err) {
      toast.error('Export failed', extractApiError(err));
    } finally {
      setIsExporting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await internService.remove(deleteTarget.id);
      toast.success('Intern deleted', `${deleteTarget.studentName} has been removed.`);
      setDeleteTarget(null);
      await Promise.all([loadInterns(), loadMetadata()]);
    } catch (err) {
      toast.error('Delete failed', extractApiError(err));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <DashboardLayout
      title="Intern Management"
      subtitle={`${total} matching intern record${total === 1 ? '' : 's'} tracked in Asia/Kolkata`}
      actions={
        <>
          <Link to="/domains">
            <Button variant="outline" size="sm">
              Domains
            </Button>
          </Link>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={() => handleExport('csv')}
            disabled={isExporting}
          >
            CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={() => handleExport('excel')}
            disabled={isExporting}
          >
            Excel
          </Button>
          <Button
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setEditingIntern(null);
              setFormOpen(true);
            }}
          >
            Register Intern
          </Button>
        </>
      }
    >
      {/* Search + Toolbar */}
      <Card className="p-4 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex-1 max-w-md">
            <Input
              placeholder="Search by student name, mobile, email, or code..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={filtersOpen ? 'secondary' : 'outline'}
              size="sm"
              leftIcon={<Filter className="h-3.5 w-3.5" />}
              onClick={() => setFiltersOpen((p) => !p)}
            >
              Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
            </Button>
            {activeFilterCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={clearAllFilters}
              >
                Clear All
              </Button>
            )}
            <ColumnVisibilityMenu
              columns={INTERN_COLUMNS}
              visibleColumns={visibleColumns}
              onToggle={toggleColumn}
            />
          </div>
        </div>

        {/* Advanced Filter Panel */}
        {filtersOpen && (
          <div className="border-t border-slate-100 pt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Select
                label="Domain"
                value={filters.domain}
                onChange={(e) => updateFilter('domain', e.target.value)}
              >
                <option value="">All Domains</option>
                {domains.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>

              <Select
                label="Status"
                value={filters.status}
                onChange={(e) => updateFilter('status', e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Active">Active</option>
                <option value="Expiring Soon">Expiring Soon</option>
                <option value="Completed">Completed</option>
              </Select>

              <Select
                label="College"
                value={filters.college}
                onChange={(e) => updateFilter('college', e.target.value)}
              >
                <option value="">All Colleges</option>
                {filterOptions?.colleges.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>

              <Select
                label="Department"
                value={filters.department}
                onChange={(e) => updateFilter('department', e.target.value)}
              >
                <option value="">All Departments</option>
                {filterOptions?.departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </Select>

              <Select
                label="Academic Year"
                value={filters.academicYear}
                onChange={(e) => updateFilter('academicYear', e.target.value)}
              >
                <option value="">All Academic Years</option>
                {filterOptions?.academicYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </Select>

              <Select
                label="City"
                value={filters.city}
                onChange={(e) => updateFilter('city', e.target.value)}
              >
                <option value="">All Cities</option>
                {filterOptions?.cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>

              <Select
                label="Fee Status"
                value={filters.feeStatus}
                onChange={(e) => updateFilter('feeStatus', e.target.value)}
              >
                <option value="">All Fee Statuses</option>
                {FEE_STATUSES.map((fs) => (
                  <option key={fs} value={fs}>
                    {fs}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <Input
                label="Start Date From"
                type="date"
                value={filters.startFrom}
                onChange={(e) => updateFilter('startFrom', e.target.value)}
              />
              <Input
                label="Start Date To"
                type="date"
                value={filters.startTo}
                onChange={(e) => updateFilter('startTo', e.target.value)}
              />
              <Input
                label="End Date From"
                type="date"
                value={filters.endFrom}
                onChange={(e) => updateFilter('endFrom', e.target.value)}
              />
              <Input
                label="End Date To"
                type="date"
                value={filters.endTo}
                onChange={(e) => updateFilter('endTo', e.target.value)}
              />
              <Input
                label="Registered From"
                type="date"
                value={filters.regFrom}
                onChange={(e) => updateFilter('regFrom', e.target.value)}
              />
              <Input
                label="Registered To"
                type="date"
                value={filters.regTo}
                onChange={(e) => updateFilter('regTo', e.target.value)}
              />
            </div>
          </div>
        )}
      </Card>

      {/* Data Table */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : interns.length === 0 ? (
          <EmptyState
            icon={<GraduationCap className="h-5 w-5" />}
            title="No intern records match your filters"
            description="Adjust or clear your active filters, or register a new intern."
            action={
              activeFilterCount > 0 ? (
                <Button variant="outline" size="sm" onClick={clearAllFilters}>
                  Clear All Filters
                </Button>
              ) : (
                <Button
                  size="sm"
                  leftIcon={<Plus className="h-4 w-4" />}
                  onClick={() => {
                    setEditingIntern(null);
                    setFormOpen(true);
                  }}
                >
                  Register Intern
                </Button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs">
                <tr>
                  <th className="px-4 py-3">
                    <SortableHeader
                      label="Student Name"
                      field="studentName"
                      sortBy={sortBy}
                      sortOrder={sortOrder}
                      onSort={handleSort}
                    />
                  </th>
                  {isColVisible('mobileNumber') && (
                    <th className="px-4 py-3">
                      <SortableHeader
                        label="Mobile"
                        field="mobileNumber"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSort={handleSort}
                      />
                    </th>
                  )}
                  {isColVisible('email') && (
                    <th className="px-4 py-3">
                      <SortableHeader
                        label="Email"
                        field="email"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSort={handleSort}
                      />
                    </th>
                  )}
                  {isColVisible('collegeName') && (
                    <th className="px-4 py-3">
                      <SortableHeader
                        label="College"
                        field="collegeName"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSort={handleSort}
                      />
                    </th>
                  )}
                  {isColVisible('domain') && (
                    <th className="px-4 py-3 font-semibold uppercase tracking-wider text-slate-500">
                      Domain
                    </th>
                  )}
                  {isColVisible('department') && (
                    <th className="px-4 py-3">
                      <SortableHeader
                        label="Department"
                        field="department"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSort={handleSort}
                      />
                    </th>
                  )}
                  {isColVisible('city') && (
                    <th className="px-4 py-3">
                      <SortableHeader
                        label="City"
                        field="city"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSort={handleSort}
                      />
                    </th>
                  )}
                  {isColVisible('totalFees') && (
                    <th className="px-4 py-3 text-right">
                      <SortableHeader
                        label="Full Fees"
                        field="totalFees"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSort={handleSort}
                        align="right"
                      />
                    </th>
                  )}
                  {isColVisible('feesPaid') && (
                    <th className="px-4 py-3 text-right">
                      <SortableHeader
                        label="Paid"
                        field="feesPaid"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSort={handleSort}
                        align="right"
                      />
                    </th>
                  )}
                  {isColVisible('pendingFees') && (
                    <th className="px-4 py-3 text-right">
                      <SortableHeader
                        label="Pending"
                        field="pendingFees"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSort={handleSort}
                        align="right"
                      />
                    </th>
                  )}
                  {isColVisible('feeStatus') && (
                    <th className="px-4 py-3 font-semibold uppercase tracking-wider text-slate-500">
                      Fee Status
                    </th>
                  )}
                  {isColVisible('startDate') && (
                    <th className="px-4 py-3">
                      <SortableHeader
                        label="Start Date"
                        field="startDate"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSort={handleSort}
                      />
                    </th>
                  )}
                  {isColVisible('endDate') && (
                    <th className="px-4 py-3">
                      <SortableHeader
                        label="End Date"
                        field="endDate"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSort={handleSort}
                      />
                    </th>
                  )}
                  {isColVisible('durationDays') && (
                    <th className="px-4 py-3">
                      <SortableHeader
                        label="Duration"
                        field="durationDays"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSort={handleSort}
                      />
                    </th>
                  )}
                  {isColVisible('status') && (
                    <th className="px-4 py-3">
                      <SortableHeader
                        label="Status"
                        field="status"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSort={handleSort}
                      />
                    </th>
                  )}
                  <th className="px-4 py-3 text-right font-semibold uppercase tracking-wider text-slate-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {interns.map((intern) => (
                  <tr key={intern.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3.5">
                      <Link
                        to={`/interns/${intern.id}`}
                        className="font-medium text-slate-900 hover:text-emerald-700"
                      >
                        {intern.studentName}
                      </Link>
                      <p className="text-[11px] text-slate-400">
                        {intern.internCode} • {intern.academicYear}
                      </p>
                    </td>
                    {isColVisible('mobileNumber') && (
                      <td className="px-4 py-3.5 text-xs text-slate-700">{intern.mobileNumber}</td>
                    )}
                    {isColVisible('email') && (
                      <td className="px-4 py-3.5 text-xs text-slate-600">{intern.email}</td>
                    )}
                    {isColVisible('collegeName') && (
                      <td className="px-4 py-3.5 text-xs text-slate-800">{intern.collegeName}</td>
                    )}
                    {isColVisible('domain') && (
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-700">
                        {intern.domain?.name || 'Unassigned'}
                      </td>
                    )}
                    {isColVisible('department') && (
                      <td className="px-4 py-3.5 text-xs text-slate-600">{intern.department}</td>
                    )}
                    {isColVisible('city') && (
                      <td className="px-4 py-3.5 text-xs text-slate-600">{intern.city}</td>
                    )}
                    {isColVisible('totalFees') && (
                      <td className="px-4 py-3.5 text-right text-xs font-medium text-slate-800 whitespace-nowrap">
                        {formatINR(intern.totalFees)}
                      </td>
                    )}
                    {isColVisible('feesPaid') && (
                      <td className="px-4 py-3.5 text-right text-xs font-medium text-emerald-700 whitespace-nowrap">
                        {formatINR(intern.feesPaid)}
                      </td>
                    )}
                    {isColVisible('pendingFees') && (
                      <td className="px-4 py-3.5 text-right text-xs font-semibold text-amber-700 whitespace-nowrap">
                        {formatINR(intern.pendingFees)}
                      </td>
                    )}
                    {isColVisible('feeStatus') && (
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <Badge variant={getStatusBadgeVariant(intern.feeStatus)}>{intern.feeStatus}</Badge>
                      </td>
                    )}
                    {isColVisible('startDate') && (
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateIST(intern.startDate)}
                      </td>
                    )}
                    {isColVisible('endDate') && (
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateIST(intern.endDate)}
                      </td>
                    )}
                    {isColVisible('durationDays') && (
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-700 whitespace-nowrap">
                        {intern.durationDays} days
                      </td>
                    )}
                    {isColVisible('status') && (
                      <td className="px-4 py-3.5">
                        <Badge variant={getStatusBadgeVariant(intern.status)}>{intern.status}</Badge>
                      </td>
                    )}
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setPaymentTarget(intern)}
                          aria-label="Record fee payment"
                          title="Record Fee Payment"
                          className="text-emerald-700 hover:bg-emerald-50"
                        >
                          <IndianRupee className="h-3.5 w-3.5" />
                        </Button>
                        <Link to={`/interns/${intern.id}`}>
                          <Button variant="ghost" size="sm" aria-label="View intern details" title="View">
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingIntern(intern);
                            setFormOpen(true);
                          }}
                          aria-label="Edit intern"
                          title="Edit"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(intern)}
                          aria-label="Delete intern"
                          title="Delete"
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <TablePagination
          page={page}
          limit={limit}
          total={total}
          totalPages={totalPages}
          onPageChange={setPage}
          onLimitChange={(newLimit) => {
            setLimit(newLimit);
            setPage(1);
          }}
        />
      </Card>

      <InternFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={async () => {
          await Promise.all([loadInterns(), loadMetadata()]);
        }}
        domains={domains}
        editingIntern={editingIntern}
      />

      <InternFeePaymentModal
        open={Boolean(paymentTarget)}
        onClose={() => setPaymentTarget(null)}
        onSaved={loadInterns}
        onOpenAdjustFees={() => {
          if (paymentTarget) setAdjustTarget(paymentTarget);
        }}
        intern={paymentTarget}
      />

      <InternFeeAdjustModal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        onSaved={loadInterns}
        intern={adjustTarget}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        isLoading={isDeleting}
        title="Delete Intern Record"
        description={`Are you sure you want to permanently remove ${deleteTarget?.studentName} (${deleteTarget?.internCode})? This action cannot be undone.`}
        confirmLabel="Delete Intern"
      />
    </DashboardLayout>
  );
}
