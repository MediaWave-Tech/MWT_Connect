import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Download,
  Edit2,
  Eye,
  Filter,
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
import { clientService, type ClientListItem } from '../../services/client.service';
import { downloadAuthenticatedExport } from '../../utils/exportUtils';
import { formatDateIST, formatINR } from '../../utils/formatters';
import { PROJECT_STATUSES } from '../../validations/client.schema';
import { ClientFormModal } from './ClientFormModal';

const CLIENT_COLUMNS: ColumnDef[] = [
  { key: 'clientName', label: 'Client Name', alwaysVisible: true },
  { key: 'contactNumber', label: 'Contact Number' },
  { key: 'projectTitle', label: 'Project Title' },
  { key: 'projectCost', label: 'Project Cost' },
  { key: 'amountPaid', label: 'Amount Paid' },
  { key: 'pendingAmount', label: 'Pending Amount' },
  { key: 'startDate', label: 'Start Date' },
  { key: 'expectedCompletionDate', label: 'Expected End Date' },
  { key: 'projectStatus', label: 'Project Status' },
  { key: 'actions', label: 'Actions', alwaysVisible: true },
];

interface ClientFiltersState {
  projectStatus: string;
  minCost: string;
  maxCost: string;
  regFrom: string;
  regTo: string;
  startFrom: string;
  startTo: string;
  endFrom: string;
  endTo: string;
}

const EMPTY_FILTERS: ClientFiltersState = {
  projectStatus: '',
  minCost: '',
  maxCost: '',
  regFrom: '',
  regTo: '',
  startFrom: '',
  startTo: '',
  endFrom: '',
  endTo: '',
};

export function ClientListPage() {
  const toast = useToast();
  const [clients, setClients] = useState<ClientListItem[]>([]);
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
  const [filters, setFilters] = useState<ClientFiltersState>(EMPTY_FILTERS);
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({});

  const [formOpen, setFormOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientListItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClientListItem | null>(null);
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
      projectStatus: filters.projectStatus || undefined,
      minCost: filters.minCost || undefined,
      maxCost: filters.maxCost || undefined,
      regFrom: filters.regFrom || undefined,
      regTo: filters.regTo || undefined,
      startFrom: filters.startFrom || undefined,
      startTo: filters.startTo || undefined,
      endFrom: filters.endFrom || undefined,
      endTo: filters.endTo || undefined,
    }),
    [page, limit, sortBy, sortOrder, debouncedSearch, filters]
  );

  const loadClients = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await clientService.list(buildQueryParams(true));
      setClients(res.clients);
      setTotalPages(res.meta.totalPages);
      setTotal(res.meta.total);
    } catch (err) {
      toast.error('Failed to load clients', extractApiError(err));
    } finally {
      setIsLoading(false);
    }
  }, [buildQueryParams, toast]);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  const handleSort = (field: string) => {
    setPage(1);
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const updateFilter = (key: keyof ClientFiltersState, value: string) => {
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
        '/clients/export',
        { ...buildQueryParams(false), format },
        `mwt-clients.${format === 'excel' ? 'xls' : 'csv'}`
      );
      toast.success('Export ready', `Downloaded client records as ${format.toUpperCase()}.`);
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
      await clientService.remove(deleteTarget.id, deleteTarget.projectCount > 0);
      toast.success('Client deleted', `${deleteTarget.clientName} has been removed.`);
      setDeleteTarget(null);
      await loadClients();
    } catch (err) {
      toast.error('Delete failed', extractApiError(err));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <DashboardLayout
      title="Client Management"
      subtitle={`${total} matching client record${total === 1 ? '' : 's'} and project portfolios`}
      actions={
        <>
          <Link to="/projects">
            <Button variant="outline" size="sm">
              All Projects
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
              setEditingClient(null);
              setFormOpen(true);
            }}
          >
            Add Client
          </Button>
        </>
      }
    >
      <Card className="p-4 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex-1 max-w-md">
            <Input
              placeholder="Search by client name, contact number, or project title..."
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
              columns={CLIENT_COLUMNS}
              visibleColumns={visibleColumns}
              onToggle={toggleColumn}
            />
          </div>
        </div>

        {filtersOpen && (
          <div className="border-t border-slate-100 pt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Select
                label="Project Status"
                value={filters.projectStatus}
                onChange={(e) => updateFilter('projectStatus', e.target.value)}
              >
                <option value="">All Project Statuses</option>
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
              <Input
                label="Min Total Cost (INR)"
                type="number"
                min={0}
                placeholder="e.g. 25000"
                value={filters.minCost}
                onChange={(e) => updateFilter('minCost', e.target.value)}
              />
              <Input
                label="Max Total Cost (INR)"
                type="number"
                min={0}
                placeholder="e.g. 500000"
                value={filters.maxCost}
                onChange={(e) => updateFilter('maxCost', e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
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
              <Input
                label="Project Start From"
                type="date"
                value={filters.startFrom}
                onChange={(e) => updateFilter('startFrom', e.target.value)}
              />
              <Input
                label="Project Start To"
                type="date"
                value={filters.startTo}
                onChange={(e) => updateFilter('startTo', e.target.value)}
              />
              <Input
                label="Completion From"
                type="date"
                value={filters.endFrom}
                onChange={(e) => updateFilter('endFrom', e.target.value)}
              />
              <Input
                label="Completion To"
                type="date"
                value={filters.endTo}
                onChange={(e) => updateFilter('endTo', e.target.value)}
              />
            </div>
          </div>
        )}
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : clients.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-5 w-5" />}
            title="No clients match your filters"
            description="Adjust or clear active filters, or add a new client record."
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
                    setEditingClient(null);
                    setFormOpen(true);
                  }}
                >
                  Add Client
                </Button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs">
                <tr>
                  <th className="px-4 py-3">
                    <SortableHeader
                      label="Client Name"
                      field="clientName"
                      sortBy={sortBy}
                      sortOrder={sortOrder}
                      onSort={handleSort}
                    />
                  </th>
                  {isColVisible('contactNumber') && (
                    <th className="px-4 py-3">
                      <SortableHeader
                        label="Contact Number"
                        field="contactNumber"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSort={handleSort}
                      />
                    </th>
                  )}
                  {isColVisible('projectTitle') && (
                    <th className="px-4 py-3">
                      <SortableHeader
                        label="Project Title"
                        field="projectTitle"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSort={handleSort}
                      />
                    </th>
                  )}
                  {isColVisible('projectCost') && (
                    <th className="px-4 py-3 text-right">
                      <SortableHeader
                        label="Project Cost"
                        field="projectCost"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSort={handleSort}
                        align="right"
                      />
                    </th>
                  )}
                  {isColVisible('amountPaid') && (
                    <th className="px-4 py-3 text-right">
                      <SortableHeader
                        label="Amount Paid"
                        field="amountPaid"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSort={handleSort}
                        align="right"
                      />
                    </th>
                  )}
                  {isColVisible('pendingAmount') && (
                    <th className="px-4 py-3 text-right">
                      <SortableHeader
                        label="Pending"
                        field="pendingAmount"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSort={handleSort}
                        align="right"
                      />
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
                  {isColVisible('expectedCompletionDate') && (
                    <th className="px-4 py-3">
                      <SortableHeader
                        label="Expected End"
                        field="expectedCompletionDate"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSort={handleSort}
                      />
                    </th>
                  )}
                  {isColVisible('projectStatus') && (
                    <th className="px-4 py-3">
                      <SortableHeader
                        label="Project Status"
                        field="projectStatus"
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
                {clients.map((client) => (
                  <tr key={client.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3.5">
                      <Link
                        to={`/clients/${client.id}`}
                        className="font-medium text-slate-900 hover:text-emerald-700"
                      >
                        {client.clientName}
                      </Link>
                      <p className="text-[11px] text-slate-400">
                        {client.clientCode} • {client.email}
                      </p>
                    </td>
                    {isColVisible('contactNumber') && (
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-700">
                        {client.contactNumber}
                      </td>
                    )}
                    {isColVisible('projectTitle') && (
                      <td className="px-4 py-3.5">
                        {client.primaryProject ? (
                          <div>
                            <p className="text-xs font-medium text-slate-800">
                              {client.primaryProject.projectTitle}
                            </p>
                            {client.projectCount > 1 && (
                              <span className="text-[11px] font-medium text-emerald-700">
                                +{client.projectCount - 1} more
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">No projects</span>
                        )}
                      </td>
                    )}
                    {isColVisible('projectCost') && (
                      <td className="px-4 py-3.5 text-right text-xs font-medium text-slate-800">
                        {formatINR(client.totalProjectCost)}
                      </td>
                    )}
                    {isColVisible('amountPaid') && (
                      <td className="px-4 py-3.5 text-right text-xs font-medium text-emerald-700">
                        {formatINR(client.totalAmountPaid)}
                      </td>
                    )}
                    {isColVisible('pendingAmount') && (
                      <td className="px-4 py-3.5 text-right text-xs font-semibold text-amber-700">
                        {formatINR(client.totalPendingAmount)}
                      </td>
                    )}
                    {isColVisible('startDate') && (
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {client.primaryProject ? formatDateIST(client.primaryProject.startDate) : '—'}
                      </td>
                    )}
                    {isColVisible('expectedCompletionDate') && (
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {client.primaryProject
                          ? formatDateIST(client.primaryProject.expectedCompletionDate)
                          : '—'}
                      </td>
                    )}
                    {isColVisible('projectStatus') && (
                      <td className="px-4 py-3.5">
                        {client.primaryProject ? (
                          <Badge variant={getStatusBadgeVariant(client.primaryProject.status)}>
                            {client.primaryProject.status}
                          </Badge>
                        ) : (
                          <Badge variant="neutral">Onboarded</Badge>
                        )}
                      </td>
                    )}
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Link to={`/clients/${client.id}`}>
                          <Button variant="ghost" size="sm" aria-label="View client profile" title="View">
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingClient(client);
                            setFormOpen(true);
                          }}
                          aria-label="Edit client"
                          title="Edit"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(client)}
                          aria-label="Delete client"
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

      <ClientFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={loadClients}
        editingClient={editingClient}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        isLoading={isDeleting}
        title="Delete Client Record"
        description={
          deleteTarget && deleteTarget.projectCount > 0
            ? `"${deleteTarget.clientName}" has ${deleteTarget.projectCount} associated project(s). Confirming will permanently delete the client and all linked projects.`
            : `Are you sure you want to permanently delete "${deleteTarget?.clientName}"?`
        }
        confirmLabel="Delete Client"
      />
    </DashboardLayout>
  );
}
