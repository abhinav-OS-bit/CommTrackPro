'use client';

import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useReport } from '@/hooks/useReports';
import { useCarriers } from '@/hooks/useCarriers';
import { useProducers } from '@/hooks/useProducers';
import type { ReportFilters } from '@/lib/api';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  Play,
  Download,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Hash,
} from 'lucide-react';

interface ReportViewProps {
  reportType: string;
}

function formatCurrency(value: number): string {
  return '$' + value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Column configs for each report type
const REPORT_COLUMNS: Record<string, { key: string; label: string; align?: string; format?: (v: any) => string }[]> = {
  'commission-by-carrier': [
    { key: 'carrierName', label: 'Carrier' },
    { key: 'transactionCount', label: 'Transactions', align: 'right' },
    { key: 'totalCommission', label: 'Total Commission', align: 'right', format: (v) => formatCurrency(v) },
  ],
  'commission-by-producer': [
    { key: 'producerName', label: 'Producer' },
    { key: 'policyCount', label: 'Transactions', align: 'right' },
    { key: 'totalProducerAmount', label: 'Total Producer Amount', align: 'right', format: (v) => formatCurrency(v) },
  ],
  'commission-by-policy-type': [
    { key: 'productType', label: 'Product Type' },
    { key: 'policyCount', label: 'Transactions', align: 'right' },
    { key: 'totalCommission', label: 'Total Commission', align: 'right', format: (v) => formatCurrency(v) },
    { key: 'avgCommission', label: 'Avg Commission', align: 'right', format: (v) => formatCurrency(v) },
  ],
  'chargeback-summary': [
    { key: 'carrierName', label: 'Carrier' },
    { key: 'chargebackCount', label: 'Chargebacks', align: 'right' },
    { key: 'totalChargebackAmount', label: 'Total Amount', align: 'right', format: (v) => formatCurrency(v) },
  ],
  'year-over-year': [
    { key: 'month', label: 'Month' },
    { key: 'currentYear', label: 'Current Year', align: 'right', format: (v) => formatCurrency(v) },
    { key: 'previousYear', label: 'Previous Year', align: 'right', format: (v) => formatCurrency(v) },
  ],
  'missing-payments-summary': [
    { key: 'carrierName', label: 'Carrier' },
    { key: 'openCount', label: 'Open', align: 'right' },
    { key: 'openVariance', label: 'Open Variance', align: 'right', format: (v) => formatCurrency(v) },
    { key: 'investigatingCount', label: 'Investigating', align: 'right' },
    { key: 'resolvedCount', label: 'Resolved', align: 'right' },
  ],
};

export function ReportView({ reportType }: ReportViewProps) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [carrierId, setCarrierId] = useState('');
  const [producerId, setProducerId] = useState('');
  const [activeFilters, setActiveFilters] = useState<ReportFilters | null>(null);

  const { data: carriers } = useCarriers();
  const { data: producers } = useProducers();

  const { data: report, isLoading, isError } = useReport(activeFilters);

  function handleRunReport() {
    setActiveFilters({
      type: reportType,
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
      ...(carrierId ? { carrierId } : {}),
      ...(producerId ? { producerId } : {}),
    });
  }

  function handleExportCsv() {
    if (!report?.data?.length) return;
    const columns = REPORT_COLUMNS[reportType] ?? [];
    const header = columns.map((c) => c.label).join(',');
    const rows = report.data.map((row) =>
      columns.map((c) => {
        const val = (row as any)[c.key];
        return typeof val === 'number' ? val : `"${val ?? ''}"`;
      }).join(',')
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${reportType}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const showCarrierFilter = reportType !== 'commission-by-producer';
  const showProducerFilter = reportType === 'commission-by-producer';
  const showDateFilter = reportType !== 'year-over-year';

  const columns = REPORT_COLUMNS[reportType] ?? [];

  // Build stat cards from totals
  const statCards = useMemo(() => {
    if (!report?.totals) return [];
    const cards: { label: string; value: string; icon: any }[] = [];
    const t = report.totals;

    if (t.totalCommission !== undefined) {
      cards.push({ label: 'Total Commission', value: formatCurrency(t.totalCommission), icon: DollarSign });
    }
    if (t.totalTransactions !== undefined) {
      cards.push({ label: 'Total Transactions', value: String(t.totalTransactions), icon: Hash });
    }
    if (t.totalProducerAmount !== undefined) {
      cards.push({ label: 'Total Producer Amount', value: formatCurrency(t.totalProducerAmount), icon: DollarSign });
    }
    if (t.totalChargebackAmount !== undefined) {
      cards.push({ label: 'Total Chargebacks', value: formatCurrency(t.totalChargebackAmount), icon: TrendingDown });
    }
    if (t.currentYearTotal !== undefined) {
      cards.push({ label: 'Current Year', value: formatCurrency(t.currentYearTotal), icon: TrendingUp });
    }
    if (t.previousYearTotal !== undefined) {
      cards.push({ label: 'Previous Year', value: formatCurrency(t.previousYearTotal), icon: TrendingDown });
    }
    if (t.percentChange !== undefined) {
      cards.push({ label: 'YoY Change', value: `${t.percentChange > 0 ? '+' : ''}${t.percentChange}%`, icon: TrendingUp });
    }
    if (t.totalOpenVariance !== undefined) {
      cards.push({ label: 'Open Variance', value: formatCurrency(t.totalOpenVariance), icon: DollarSign });
    }
    if (t.totalOpenCount !== undefined) {
      cards.push({ label: 'Open Count', value: String(t.totalOpenCount), icon: Hash });
    }

    return cards;
  }, [report]);

  // Chart rendering
  function renderChart() {
    if (!report?.data?.length) return null;

    if (reportType === 'year-over-year') {
      return (
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={report.data as any}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(value: any) => formatCurrency(Number(value))} />
              <Legend />
              <Line type="monotone" dataKey="currentYear" name="Current Year" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="previousYear" name="Previous Year" stroke="#94a3b8" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      );
    }

    // Bar chart for everything else
    let dataKey = 'totalCommission';
    let nameKey = 'carrierName';
    let barColor = '#3b82f6';

    if (reportType === 'commission-by-producer') {
      dataKey = 'totalProducerAmount';
      nameKey = 'producerName';
      barColor = '#8b5cf6';
    } else if (reportType === 'commission-by-policy-type') {
      nameKey = 'productType';
      barColor = '#10b981';
    } else if (reportType === 'chargeback-summary') {
      dataKey = 'totalChargebackAmount';
      barColor = '#ef4444';
    } else if (reportType === 'missing-payments-summary') {
      dataKey = 'openVariance';
      barColor = '#f59e0b';
    }

    return (
      <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={report.data as any} layout={reportType === 'missing-payments-summary' ? 'vertical' : 'horizontal'}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            {reportType === 'missing-payments-summary' ? (
              <>
                <YAxis dataKey={nameKey} type="category" tick={{ fontSize: 11 }} width={120} />
                <XAxis type="number" tick={{ fontSize: 12 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
              </>
            ) : (
              <>
                <XAxis dataKey={nameKey} tick={{ fontSize: 11 }} angle={-20} textAnchor="end" height={60} />
                <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
              </>
            )}
            <Tooltip formatter={(value: any) => formatCurrency(Number(value))} />
            <Bar dataKey={dataKey} fill={barColor} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Configuration */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h3 className="font-semibold text-slate-900">Report Configuration</h3>
        <div className="flex flex-wrap items-end gap-4">
          {showDateFilter && (
            <>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">Start Date</Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-[160px]"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">End Date</Label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-[160px]"
                />
              </div>
            </>
          )}

          {showCarrierFilter && (
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-500">Carrier</Label>
              <Select
                value={carrierId || 'ALL'}
                onValueChange={(v) => setCarrierId(v === 'ALL' ? '' : v)}
              >
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="All Carriers" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Carriers</SelectItem>
                  {(carriers ?? []).map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {showProducerFilter && (
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-500">Producer</Label>
              <Select
                value={producerId || 'ALL'}
                onValueChange={(v) => setProducerId(v === 'ALL' ? '' : v)}
              >
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="All Producers" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Producers</SelectItem>
                  {(producers ?? []).map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <Button onClick={handleRunReport} disabled={isLoading}>
            <Play className="h-4 w-4 mr-1" />
            Run Report
          </Button>
        </div>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-[300px] rounded-xl" />
          <Skeleton className="h-[200px] rounded-xl" />
        </div>
      )}

      {/* Results */}
      {report && !isLoading && (
        <>
          {/* Stat Cards */}
          {statCards.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {statCards.map((card, i) => (
                <div
                  key={i}
                  className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3"
                >
                  <div className="flex items-center justify-center w-10 h-10 bg-blue-50 rounded-lg">
                    <card.icon className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">{card.label}</p>
                    <p className="text-lg font-bold text-slate-900">
                      {card.value}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Chart */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            {renderChart()}
          </div>

          {/* Data Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    {columns.map((col) => (
                      <th
                        key={col.key}
                        className={`px-4 py-3 font-semibold text-slate-600 whitespace-nowrap ${
                          col.align === 'right' ? 'text-right' : 'text-left'
                        }`}
                      >
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.data.map((row, i) => (
                    <tr
                      key={i}
                      className="border-b border-slate-100 hover:bg-blue-50/30 transition-colors"
                    >
                      {columns.map((col) => {
                        const val = (row as any)[col.key];
                        return (
                          <td
                            key={col.key}
                            className={`px-4 py-2.5 text-slate-700 whitespace-nowrap ${
                              col.align === 'right'
                                ? 'text-right font-medium'
                                : 'text-left'
                            }`}
                          >
                            {col.format ? col.format(val) : val}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Export bar */}
            <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-slate-200 bg-slate-50/50">
              <Button variant="outline" size="sm" onClick={handleExportCsv}>
                <Download className="h-4 w-4 mr-1" />
                Export CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.print()}
              >
                <Download className="h-4 w-4 mr-1" />
                Print / PDF
              </Button>
            </div>
          </div>
        </>
      )}

      {/* Empty state */}
      {!activeFilters && !isLoading && (
        <div className="flex flex-col items-center justify-center py-16 text-slate-400">
          <Play className="h-12 w-12 mb-3" />
          <p className="text-lg font-medium">Configure and run a report</p>
          <p className="text-sm mt-1">
            Set your filters above and click &quot;Run Report&quot; to view results.
          </p>
        </div>
      )}
    </div>
  );
}
