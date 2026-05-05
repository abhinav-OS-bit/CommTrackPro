'use client';

import React, { useState } from 'react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useMissingPayments } from '@/hooks/useMissingPayments';
import { useCarriers } from '@/hooks/useCarriers';
import { MissingTable } from '@/components/missing/MissingTable';
import {
  AlertCircle,
  CheckCircle2,
  Search,
  Eye,
  MessageSquare,
  Shield,
} from 'lucide-react';
import type { MissingPaymentFilters } from '@/lib/api';

const PAGE_SIZE = 50;

const STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'OPEN', label: 'Open' },
  { value: 'INVESTIGATING', label: 'Investigating' },
  { value: 'DISPUTED_WITH_CARRIER', label: 'Disputed' },
  { value: 'RESOLVED_PAID', label: 'Resolved (Paid)' },
  { value: 'RESOLVED_WAIVED', label: 'Resolved (Waived)' },
  { value: 'FALSE_POSITIVE', label: 'False Positive' },
];

function formatCurrency(value: number): string {
  return '$' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function MissingPaymentsPage() {
  const [filters, setFilters] = useState<MissingPaymentFilters>({
    page: 1,
    pageSize: PAGE_SIZE,
  });
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [carrierFilter, setCarrierFilter] = useState('ALL');
  const [periodFilter, setPeriodFilter] = useState('');

  const { data: carriersData } = useCarriers();
  const carriers = carriersData ?? [];

  const activeFilters: MissingPaymentFilters = {
    ...filters,
    ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
    ...(carrierFilter !== 'ALL' ? { carrierId: carrierFilter } : {}),
    ...(periodFilter ? { startPeriod: periodFilter, endPeriod: periodFilter } : {}),
  };

  const { data: response, isLoading } = useMissingPayments(activeFilters);

  const summary = response?.summary;
  const hasOpenVariance = summary && summary.totalOpenVariance > 0;

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Missing Payments</h1>
        <p className="text-slate-500 mt-1">
          Track, investigate, and dispute missing or underpaid commissions
        </p>
      </div>

      {/* Summary bar */}
      {summary && (
        <div
          className={`rounded-xl p-5 ${
            hasOpenVariance
              ? 'bg-gradient-to-r from-red-500 to-red-600 text-white'
              : 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white'
          }`}
        >
          {hasOpenVariance ? (
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <AlertCircle className="h-8 w-8 flex-shrink-0 opacity-90" />
              <div className="flex-1">
                <p className="text-xl font-bold">
                  You may be missing{' '}
                  {formatCurrency(summary.totalOpenVariance)} in commissions
                  across {summary.openCount}{' '}
                  {summary.openCount === 1 ? 'policy' : 'policies'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 rounded-full text-sm font-medium backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-red-200" />
                  {summary.openCount} Open
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 rounded-full text-sm font-medium backdrop-blur-sm">
                  <Eye className="h-3.5 w-3.5 opacity-80" />
                  {summary.investigatingCount} Investigating
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 rounded-full text-sm font-medium backdrop-blur-sm">
                  <MessageSquare className="h-3.5 w-3.5 opacity-80" />
                  {summary.disputedCount} Disputed
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 rounded-full text-sm font-medium backdrop-blur-sm">
                  <Shield className="h-3.5 w-3.5 opacity-80" />
                  {summary.resolvedCount} Resolved
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <CheckCircle2 className="h-8 w-8 flex-shrink-0 opacity-90" />
              <p className="text-xl font-bold">
                All commissions are reconciled. Great job!
              </p>
            </div>
          )}
        </div>
      )}

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <Select value={carrierFilter} onValueChange={setCarrierFilter}>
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

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            {STATUS_FILTER_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Period (YYYY-MM)"
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="pl-9 w-[160px]"
          />
        </div>
      </div>

      {/* Table */}
      <MissingTable
        data={response?.data ?? []}
        loading={isLoading}
        pagination={
          response
            ? {
                page: response.page,
                total: response.total,
                pageSize: PAGE_SIZE,
                onChange: (p) =>
                  setFilters((prev) => ({ ...prev, page: p })),
              }
            : undefined
        }
      />
    </div>
  );
}
