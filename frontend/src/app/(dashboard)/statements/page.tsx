'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Upload, FileText, Eye, ChevronRight, Calendar, Building2 } from 'lucide-react';
import { useStatements } from '@/hooks/useStatements';
import { useCarriers } from '@/hooks/useCarriers';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { format } from 'date-fns';

const PARSE_STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'NEEDS_REVIEW', label: 'Needs Review' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'FAILED', label: 'Failed' },
];

export default function StatementsPage() {
  const [carrierId, setCarrierId] = useState('');
  const [status, setStatus] = useState('');
  const [period, setPeriod] = useState('');
  const [page, setPage] = useState(1);

  const { data: carriers } = useCarriers();
  const { data, isLoading } = useStatements({
    carrierId: carrierId || undefined,
    status: status || undefined,
    period: period || undefined,
    page,
    pageSize: 20,
  });

  const statements = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  // Generate month options
  const monthOptions: { label: string; value: string }[] = [];
  const now = new Date();
  for (let i = 0; i < 24; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    monthOptions.push({ value, label });
  }

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Statements</h1>
          <p className="text-sm text-slate-500 mt-1">
            Upload and review carrier commission statements
          </p>
        </div>
        <Link
          href="/statements/upload"
          data-tour="statements-upload-btn"
          className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-sm font-semibold rounded-xl hover:from-blue-700 hover:to-indigo-700 shadow-lg hover:shadow-blue-200 transition-all duration-200"
        >
          <Upload className="w-4 h-4" />
          Upload New Statement
        </Link>
      </div>

      {/* Filters */}
      <div data-tour="statements-filters" className="flex flex-wrap gap-3">
        <select
          value={carrierId}
          onChange={(e) => { setCarrierId(e.target.value); setPage(1); }}
          className="border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none min-w-[160px]"
        >
          <option value="">All carriers</option>
          {(carriers ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none min-w-[160px]"
        >
          {PARSE_STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        <select
          value={period}
          onChange={(e) => { setPeriod(e.target.value); setPage(1); }}
          className="border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none min-w-[160px]"
        >
          <option value="">All periods</option>
          {monthOptions.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      {isLoading && !data ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : statements.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[400px] gap-4 text-center">
          <div className="flex items-center justify-center w-16 h-16 bg-blue-50 rounded-2xl">
            <FileText className="w-8 h-8 text-blue-400" />
          </div>
          <h3 className="text-lg font-semibold text-slate-700">No statements yet</h3>
          <p className="text-sm text-slate-500 max-w-sm">
            Upload your first carrier commission statement and let AI parse it for you.
          </p>
          <Link
            href="/statements/upload"
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 transition-colors"
          >
            <Upload className="w-4 h-4" />
            Upload Statement
          </Link>
        </div>
      ) : (
        <div data-tour="statements-table">
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="text-left px-4 py-3 font-medium text-slate-600">Upload Date</th>
                    <th className="text-left px-4 py-3 font-medium text-slate-600">File Name</th>
                    <th className="text-left px-4 py-3 font-medium text-slate-600">Carrier</th>
                    <th className="text-left px-4 py-3 font-medium text-slate-600">Period</th>
                    <th className="text-center px-4 py-3 font-medium text-slate-600">Status</th>
                    <th className="text-right px-4 py-3 font-medium text-slate-600">Rows</th>
                    <th className="text-right px-4 py-3 font-medium text-slate-600">Total</th>
                    <th className="text-right px-4 py-3 font-medium text-slate-600 w-28">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {statements.map((stmt) => (
                    <tr
                      key={stmt.id}
                      className="border-b border-slate-100 last:border-b-0 hover:bg-blue-50/30 transition-colors"
                    >
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {format(new Date(stmt.createdAt), 'MMM d, yyyy h:mm a')}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                          <span className="font-medium text-slate-800 truncate max-w-[200px]">
                            {stmt.fileName}
                          </span>
                          <span className="text-xs text-slate-400">
                            {formatFileSize(stmt.fileSize)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {stmt.carrier?.name ?? (
                          <span className="text-slate-400 italic">Not set</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {stmt.statementPeriod ?? (
                          <span className="text-slate-400 italic">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge status={stmt.parseStatus} variant="parseStatus" />
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600 tabular-nums">
                        {stmt.totalRows}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-800 font-medium tabular-nums">
                        {stmt.totalAmount != null
                          ? `$${Number(stmt.totalAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {stmt.parseStatus === 'NEEDS_REVIEW' && (
                          <Link
                            href={`/statements/upload?review=${stmt.id}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors"
                          >
                            Review
                            <ChevronRight className="w-3 h-3" />
                          </Link>
                        )}
                        {stmt.parseStatus === 'CONFIRMED' && (
                          <span className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg">
                            <Eye className="w-3 h-3" />
                            Confirmed
                          </span>
                        )}
                        {stmt.parseStatus === 'PROCESSING' && (
                          <span className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg animate-pulse">
                            Processing...
                          </span>
                        )}
                        {stmt.parseStatus === 'FAILED' && (
                          <span className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg">
                            Failed
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">
                Showing {(page - 1) * 20 + 1}–{Math.min(page * 20, total)} of {total}
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Previous
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
