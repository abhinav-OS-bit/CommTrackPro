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
import { useDashboard } from '@/hooks/useDashboard';
import { MissingTable } from '@/components/missing/MissingTable';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Search,
  Eye,
  MessageSquare,
  Shield,
  ShieldCheck,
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
  const { data: dashboardData } = useDashboard();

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

      {/* Overview Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Summary bar */}
        {summary && (
          <div
            data-tour="missing-summary"
            className={`lg:col-span-2 rounded-xl p-5 ${
              hasOpenVariance
                ? 'bg-gradient-to-r from-red-500 to-red-600 text-white'
                : 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white'
            }`}
          >
            {hasOpenVariance ? (
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 h-full justify-between">
                <div className="flex items-center gap-4">
                  <AlertCircle className="h-8 w-8 flex-shrink-0 opacity-90" />
                  <div>
                    <p className="text-xl font-bold">
                      You may be missing{' '}
                      {formatCurrency(summary.totalOpenVariance)} in commissions
                    </p>
                    <p className="text-sm opacity-90 mt-0.5">
                      Across {summary.openCount} {summary.openCount === 1 ? 'policy' : 'policies'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 rounded-full text-xs font-medium backdrop-blur-sm">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-200" />
                    {summary.openCount} Open
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 rounded-full text-xs font-medium backdrop-blur-sm">
                    <Eye className="h-3 w-3 opacity-80" />
                    {summary.investigatingCount} Investigating
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 rounded-full text-xs font-medium backdrop-blur-sm">
                    <MessageSquare className="h-3 w-3 opacity-80" />
                    {summary.disputedCount} Disputed
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 rounded-full text-xs font-medium backdrop-blur-sm">
                    <Shield className="h-3 w-3 opacity-80" />
                    {summary.resolvedCount} Resolved
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-4 h-full">
                <CheckCircle2 className="h-8 w-8 flex-shrink-0 opacity-90" />
                <p className="text-xl font-bold">
                  All commissions are reconciled. Great job!
                </p>
              </div>
            )}
          </div>
        )}

        {/* Statement Coverage Widget */}
        {dashboardData?.coverage && dashboardData.coverage.totalCarriers > 0 && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Statement Coverage
                    </h2>
                    <p className="text-xs text-slate-400">
                      {dashboardData.coverage.period}
                    </p>
                  </div>
                </div>
                <span className="text-lg font-bold text-slate-900">
                  {dashboardData.coverage.carriersWithStatements}/{dashboardData.coverage.totalCarriers}
                </span>
              </div>
              {/* Progress bar */}
              <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    dashboardData.coverage.carriersWithStatements >= dashboardData.coverage.totalCarriers
                      ? 'bg-emerald-500'
                      : dashboardData.coverage.carriersWithStatements / dashboardData.coverage.totalCarriers >= 0.5
                      ? 'bg-amber-400'
                      : 'bg-red-400'
                  }`}
                  style={{
                    width: `${Math.min(
                      100,
                      (dashboardData.coverage.carriersWithStatements / dashboardData.coverage.totalCarriers) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>
            <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100">
              <p className="text-xs text-slate-500 leading-tight">
                {dashboardData.coverage.carriersWithStatements >= dashboardData.coverage.totalCarriers
                  ? 'All carriers reconciled ✓'
                  : `${dashboardData.coverage.totalCarriers - dashboardData.coverage.carriersWithStatements} missing statement(s)`}
              </p>
              {dashboardData.coverage.carriersWithStatements < dashboardData.coverage.totalCarriers && (
                <Button
                  variant="link"
                  asChild
                  className="p-0 h-auto text-xs text-amber-600 hover:text-amber-700"
                >
                  <Link href="/statements/upload">
                    Upload missing →
                  </Link>
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Filter bar */}
      <div data-tour="missing-filters" className="flex flex-wrap items-center gap-3">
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
      <div data-tour="missing-table">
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
    </div>
  );
}
