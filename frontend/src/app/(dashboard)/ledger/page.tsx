'use client';

import React, { useState, useCallback } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { useTransactions } from '@/hooks/useTransactions';
import { useCarriers } from '@/hooks/useCarriers';
import { useDebounce } from '@/hooks/useDebounce';
import { getTransactionExportUrl } from '@/lib/api';
import type { TransactionFilters, Transaction } from '@/lib/api';
import {
  Search,
  Download,
  FileSpreadsheet,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  List,
} from 'lucide-react';

const PAGE_SIZE = 50;

const PAYMENT_TYPES = [
  { value: 'ALL', label: 'All Types' },
  { value: 'NEW_BUSINESS', label: 'New Business' },
  { value: 'RENEWAL', label: 'Renewal' },
  { value: 'BONUS', label: 'Bonus' },
  { value: 'OVERRIDE', label: 'Override' },
  { value: 'CHARGEBACK', label: 'Chargeback' },
  { value: 'ADJUSTMENT', label: 'Adjustment' },
];

function formatCurrency(value: number): string {
  return '$' + Number(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function LedgerPage() {
  const [filters, setFilters] = useState<TransactionFilters>({
    page: 1,
    pageSize: PAGE_SIZE,
    sortBy: 'transactionDate',
    sortOrder: 'desc',
  });
  const [carrierFilter, setCarrierFilter] = useState('ALL');
  const [paymentTypeFilter, setPaymentTypeFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  const { data: carriersData } = useCarriers();
  const carriers = carriersData ?? [];

  const activeFilters: TransactionFilters = {
    ...filters,
    ...(carrierFilter !== 'ALL' ? { carrierId: carrierFilter } : {}),
    ...(paymentTypeFilter !== 'ALL' ? { paymentType: paymentTypeFilter } : {}),
    ...(debouncedSearchTerm ? { search: debouncedSearchTerm } : {}),
    ...(startDate ? { startDate } : {}),
    ...(endDate ? { endDate } : {}),
  };

  const { data: response, isLoading } = useTransactions(activeFilters);

  const handleSort = useCallback(
    (field: string) => {
      setFilters((prev) => ({
        ...prev,
        sortBy: field,
        sortOrder:
          prev.sortBy === field && prev.sortOrder === 'asc' ? 'desc' : 'asc',
        page: 1,
      }));
    },
    []
  );

  const handleExport = useCallback(
    (format: 'csv' | 'excel') => {
      const url = getTransactionExportUrl(format, activeFilters);
      window.open(url, '_blank');
    },
    [activeFilters]
  );

  const totalPages = response
    ? Math.ceil(response.total / response.pageSize)
    : 1;

  const SortHeader = ({
    field,
    children,
  }: {
    field: string;
    children: React.ReactNode;
  }) => (
    <button
      className="inline-flex items-center gap-1 hover:text-slate-900 transition-colors"
      onClick={() => handleSort(field)}
    >
      {children}
      <ArrowUpDown
        className={`h-3.5 w-3.5 ${
          filters.sortBy === field ? 'text-blue-500' : 'text-slate-400'
        }`}
      />
    </button>
  );

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Commission Ledger
          </h1>
          <p className="text-slate-500 mt-1">
            Immutable record of all confirmed commission transactions
          </p>
        </div>
        <div data-tour="ledger-export-btns" className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExport('csv')}
          >
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExport('excel')}
          >
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            Export Excel
          </Button>
        </div>
      </div>

      {/* Filter bar */}
      <div data-tour="ledger-filters" className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search policy or insured…"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setFilters((prev) => ({ ...prev, page: 1 }));
            }}
            className="pl-9 w-[220px]"
          />
        </div>

        <Select value={carrierFilter} onValueChange={(v) => {
          setCarrierFilter(v);
          setFilters((prev) => ({ ...prev, page: 1 }));
        }}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="All Carriers" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Carriers</SelectItem>
            {carriers.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={paymentTypeFilter} onValueChange={(v) => {
          setPaymentTypeFilter(v);
          setFilters((prev) => ({ ...prev, page: 1 }));
        }}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All Types" />
          </SelectTrigger>
          <SelectContent>
            {PAYMENT_TYPES.map((pt) => (
              <SelectItem key={pt.value} value={pt.value}>
                {pt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Input
          type="date"
          value={startDate}
          onChange={(e) => {
            setStartDate(e.target.value);
            setFilters((prev) => ({ ...prev, page: 1 }));
          }}
          className="w-[150px]"
          placeholder="Start date"
        />
        <span className="text-slate-400 text-sm">to</span>
        <Input
          type="date"
          value={endDate}
          onChange={(e) => {
            setEndDate(e.target.value);
            setFilters((prev) => ({ ...prev, page: 1 }));
          }}
          className="w-[150px]"
          placeholder="End date"
        />
      </div>

      {/* Table */}
      <div data-tour="ledger-table" className="w-full overflow-hidden border border-slate-200 rounded-xl bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 sticky top-0 z-10">
                <th className="px-4 py-3 text-left font-semibold text-slate-600 whitespace-nowrap">
                  <SortHeader field="transactionDate">Date</SortHeader>
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600 whitespace-nowrap">
                  Carrier
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600 whitespace-nowrap">
                  <SortHeader field="policyNumber">Policy Number</SortHeader>
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600 whitespace-nowrap">
                  <SortHeader field="insuredName">Insured Name</SortHeader>
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600 whitespace-nowrap">
                  Product Type
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600 whitespace-nowrap">
                  Payment Type
                </th>
                <th className="px-4 py-3 text-right font-semibold text-slate-600 whitespace-nowrap">
                  <SortHeader field="premium">Premium</SortHeader>
                </th>
                <th className="px-4 py-3 text-right font-semibold text-slate-600 whitespace-nowrap">
                  Rate
                </th>
                <th className="px-4 py-3 text-right font-semibold text-slate-600 whitespace-nowrap">
                  <SortHeader field="agencyCommission">
                    Agency Commission
                  </SortHeader>
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600 whitespace-nowrap">
                  Producer
                </th>
                <th className="px-4 py-3 text-right font-semibold text-slate-600 whitespace-nowrap">
                  <SortHeader field="producerAmount">Producer Amt</SortHeader>
                </th>
                <th className="px-4 py-3 text-right font-semibold text-slate-600 whitespace-nowrap">
                  <SortHeader field="agencyNet">Agency Net</SortHeader>
                </th>
                <th className="px-3 py-3 w-8" />
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-b border-slate-100">
                    {Array.from({ length: 13 }).map((__, j) => (
                      <td key={j} className="px-4 py-3">
                        <Skeleton className="h-4 w-full max-w-[90px]" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : !response || response.data.length === 0 ? (
                <tr>
                  <td
                    colSpan={13}
                    className="px-4 py-16 text-center"
                  >
                    <div className="flex flex-col items-center gap-3 text-slate-400">
                      <div className="flex items-center justify-center w-12 h-12 bg-slate-100 rounded-xl">
                        <List className="w-6 h-6 text-slate-400" />
                      </div>
                      <p>No transactions found for the selected filters.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                response.data.map((tx: Transaction) => (
                  <React.Fragment key={tx.id}>
                    <tr
                      className="border-b border-slate-100 hover:bg-blue-50/30 transition-colors cursor-pointer"
                      onClick={() =>
                        setExpandedRowId(
                          expandedRowId === tx.id ? null : tx.id
                        )
                      }
                    >
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {formatDate(tx.transactionDate)}
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {tx.carrier.name}
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap font-medium">
                        {tx.policyNumber}
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {tx.insuredName}
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {tx.productType}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge
                          status={tx.paymentType}
                          variant="paymentType"
                        />
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700 whitespace-nowrap">
                        {formatCurrency(Number(tx.premium))}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-500 whitespace-nowrap">
                        {tx.commissionRate
                          ? `${(Number(tx.commissionRate) * 100).toFixed(1)}%`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-blue-700 whitespace-nowrap">
                        {formatCurrency(Number(tx.agencyCommission))}
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {tx.producer?.name ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700 whitespace-nowrap">
                        {formatCurrency(Number(tx.producerAmount))}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-emerald-700 whitespace-nowrap">
                        {formatCurrency(Number(tx.agencyNet))}
                      </td>
                      <td className="px-3 py-3 text-slate-400">
                        {expandedRowId === tx.id ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </td>
                    </tr>
                    {/* Expanded detail row */}
                    {expandedRowId === tx.id && (
                      <tr className="bg-blue-50/40">
                        <td colSpan={13} className="px-6 py-4">
                          <div className="flex flex-wrap gap-6 text-sm text-slate-600">
                            <div>
                              <span className="font-medium text-slate-500">
                                Period:
                              </span>{' '}
                              {tx.statementPeriod}
                            </div>
                            {tx.policy && (
                              <div>
                                <span className="font-medium text-slate-500">
                                  Policy:
                                </span>{' '}
                                <a
                                  href={`/policies/${tx.policy.id}`}
                                  className="text-blue-600 hover:underline"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {tx.policy.policyNumber}
                                </a>
                              </div>
                            )}
                            <div>
                              <span className="font-medium text-slate-500">
                                Notes:
                              </span>{' '}
                              {tx.notes || '—'}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))
              )}
            </tbody>

            {/* Totals row */}
            {response && response.data.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-slate-300 bg-slate-50 font-semibold text-sm">
                  <td
                    colSpan={8}
                    className="px-4 py-3 text-right text-slate-600"
                  >
                    Filtered Totals:
                  </td>
                  <td className="px-4 py-3 text-right text-blue-700 whitespace-nowrap">
                    {formatCurrency(response.totals.agencyCommission)}
                  </td>
                  <td />
                  <td className="px-4 py-3 text-right text-slate-700 whitespace-nowrap">
                    {formatCurrency(response.totals.producerAmount)}
                  </td>
                  <td className="px-4 py-3 text-right text-emerald-700 whitespace-nowrap">
                    {formatCurrency(response.totals.agencyNet)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Pagination */}
        {response && totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50/50">
            <p className="text-sm text-slate-500">
              Showing{' '}
              {(response.page - 1) * response.pageSize + 1}–
              {Math.min(response.page * response.pageSize, response.total)} of{' '}
              {response.total}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={response.page <= 1}
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    page: (prev.page ?? 1) - 1,
                  }))
                }
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-slate-600 font-medium">
                Page {response.page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={response.page >= totalPages}
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    page: (prev.page ?? 1) + 1,
                  }))
                }
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
