'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { usePolicies } from '@/hooks/usePolicies';
import { useCarriers } from '@/hooks/useCarriers';
import { useDebounce } from '@/hooks/useDebounce';
import { DataTable, DataTableColumn } from '@/components/shared/DataTable';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { ExportButton } from '@/components/shared/ExportButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatCurrency } from '@/lib/utils/currency';
import { formatDate } from '@/lib/utils/dates';
import { Plus, Search, FileText } from 'lucide-react';
import type { Policy } from '@/lib/api';

const STATUS_OPTIONS = [
  { value: 'All', label: 'All Statuses' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'LAPSED', label: 'Lapsed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'PENDING_RENEWAL', label: 'Pending Renewal' },
  { value: 'TERMED', label: 'Termed' },
];

export default function PoliciesPage() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ACTIVE');
  const [carrierFilter, setCarrierFilter] = useState('');
  const [renewingIn30, setRenewingIn30] = useState(false);
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search, 300);

  const { data: carriers } = useCarriers();

  const { data, isLoading } = usePolicies({
    search: debouncedSearch || undefined,
    status: statusFilter !== 'All' ? statusFilter : undefined,
    carrierId: carrierFilter || undefined,
    renewingIn: renewingIn30 ? 30 : undefined,
    page,
    pageSize: 50,
  });

  const columns: DataTableColumn<Policy>[] = [
    {
      key: 'policyNumber',
      header: 'Policy Number',
      sortable: true,
      render: (row) => (
        <span className="font-medium text-slate-900">{row.policyNumber}</span>
      ),
    },
    {
      key: 'insuredName',
      header: 'Insured Name',
      sortable: true,
    },
    {
      key: 'carrier',
      header: 'Carrier',
      render: (row) => row.carrier?.name ?? '—',
    },
    {
      key: 'productType',
      header: 'Product Type',
    },
    {
      key: 'effectiveDate',
      header: 'Effective Date',
      sortable: true,
      render: (row) => formatDate(row.effectiveDate),
    },
    {
      key: 'renewalDate',
      header: 'Renewal Date',
      render: (row) => (row.renewalDate ? formatDate(row.renewalDate) : '—'),
    },
    {
      key: 'annualPremium',
      header: 'Annual Premium',
      sortable: true,
      render: (row) => formatCurrency(Number(row.annualPremium)),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <StatusBadge status={row.status} variant="policyStatus" />
      ),
    },
    {
      key: 'producer',
      header: 'Producer',
      render: (row) => row.producer?.name ?? '—',
    },
  ];

  const handleExportCSV = useCallback(() => {
    if (!data?.data) return;
    const headers = [
      'Policy Number', 'Insured Name', 'Carrier', 'Product Type',
      'Effective Date', 'Renewal Date', 'Annual Premium', 'Status', 'Producer',
    ];
    const rows = data.data.map((p) => [
      p.policyNumber,
      p.insuredName,
      p.carrier?.name ?? '',
      p.productType,
      p.effectiveDate,
      p.renewalDate ?? '',
      String(p.annualPremium),
      p.status,
      p.producer?.name ?? '',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'policies.csv';
    a.click();
    URL.revokeObjectURL(url);
  }, [data]);

  return (
    <div className="space-y-6">
      {/* Top bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Policies</h1>
        <div className="flex items-center gap-2">
          <div data-tour="policies-export-btn">
            <ExportButton onExportCSV={handleExportCSV} />
          </div>
          <Button data-tour="policies-add-btn" onClick={() => router.push('/policies/new')}>
            <Plus className="mr-2 h-4 w-4" /> Add Policy
          </Button>
        </div>
      </div>

      {/* Filter bar */}
      <div data-tour="policies-filters" className="flex flex-wrap items-center gap-3 bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search policies..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9"
          />
        </div>

        <Select
          value={carrierFilter || '__all'}
          onValueChange={(v) => {
            setCarrierFilter(v === '__all' ? '' : v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All Carriers" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">All Carriers</SelectItem>
            {(carriers ?? []).map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer whitespace-nowrap">
          <input
            type="checkbox"
            checked={renewingIn30}
            onChange={(e) => {
              setRenewingIn30(e.target.checked);
              setPage(1);
            }}
            className="rounded border-slate-300"
          />
          Renewing in 30 days
        </label>
      </div>

      {/* Data Table */}
      <div data-tour="policies-table">
        <DataTable<Policy>
          data={data?.data ?? []}
          columns={columns}
          loading={isLoading}
          emptyMessage="No policies found. Add your first policy or adjust your filters."
          onRowClick={(row) => router.push(`/policies/${row.id}`)}
          stickyHeader
          pagination={
            data
              ? {
                  page: data.page,
                  pageSize: data.pageSize,
                  total: data.total,
                  onChange: setPage,
                }
              : undefined
          }
        />
      </div>
    </div>
  );
}
