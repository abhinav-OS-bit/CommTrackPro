'use client';

import { useState, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { useUpdateStatementRow, useBatchUpdateStatementRows, useStatementRows } from '@/hooks/useStatements';
import type { StatementRow, StatementRowsResponse } from '@/lib/api';
import { AlertTriangle, Link2, Search, ChevronLeft, ChevronRight, XCircle } from 'lucide-react';
import { useCarriers } from '@/hooks/useCarriers';

interface ReviewTableProps {
  statementId: string;
  onConfirm: () => void;
  isConfirming: boolean;
}

const PAYMENT_TYPES = [
  'NEW_BUSINESS',
  'RENEWAL',
  'BONUS',
  'OVERRIDE',
  'CHARGEBACK',
  'ADJUSTMENT',
] as const;

type FilterStatus = '' | 'MATCHED' | 'NEEDS_REVIEW' | 'NO_MATCH' | 'SKIPPED';

function ConfidencePill({ score }: { score: number }) {
  const pct = Math.round(score * 100);
  const color =
    pct >= 85
      ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
      : pct >= 60
      ? 'bg-amber-100 text-amber-700 border-amber-200'
      : 'bg-red-100 text-red-700 border-red-200';

  return (
    <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border', color)}>
      {pct}%
    </span>
  );
}

function humanize(str: string): string {
  return str
    .split('_')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}

export function ReviewTable({ statementId, onConfirm, isConfirming }: ReviewTableProps) {
  const updateRow = useUpdateStatementRow(statementId);
  const { data: carriers } = useCarriers();

  // ─── Filter / Pagination State ──────────────────────────────────────────
  const [page, setPage] = useState(1);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const LIMIT = 50;

  // ─── Fetch paginated rows ───────────────────────────────────────────────
  const { data: response, isLoading, isFetching } = useStatementRows(statementId, {
    page,
    limit: LIMIT,
    status: filterStatus || undefined,
    search: searchQuery || undefined,
  });

  const rows = response?.data ?? [];
  const pagination = response?.pagination;
  const counts = response?.counts;

  // ─── Handlers ──────────────────────────────────────────────────────────
  const handleFilterChange = (status: FilterStatus) => {
    setFilterStatus(status);
    setPage(1); // reset to page 1 on filter change
  };

  const handleSearch = () => {
    setSearchQuery(searchInput.trim());
    setPage(1);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setSearchQuery('');
    setPage(1);
  };

  const handleCellBlur = useCallback(
    (rowId: string, field: string, value: any) => {
      updateRow.mutate({ rowId, data: { [field]: value } as any });
    },
    [updateRow]
  );

  const handleSkipToggle = useCallback(
    (row: StatementRow) => {
      const newStatus = row.reviewStatus === 'SKIPPED' ? 'PENDING' : 'SKIPPED';
      updateRow.mutate({ rowId: row.id, data: { reviewStatus: newStatus } });
    },
    [updateRow]
  );

  const batchUpdate = useBatchUpdateStatementRows(statementId);

  const allVisibleSkipped = rows.length > 0 && rows.every((r) => r.reviewStatus === 'SKIPPED');
  const isSomeSkipped = rows.some((r) => r.reviewStatus === 'SKIPPED');

  const handleToggleSelectAll = useCallback(() => {
    if (rows.length === 0) return;
    const targetStatus = allVisibleSkipped ? 'PENDING' : 'SKIPPED';
    const targetRowIds = rows
      .filter((r) => (allVisibleSkipped ? r.reviewStatus === 'SKIPPED' : r.reviewStatus !== 'SKIPPED'))
      .map((r) => r.id);

    if (targetRowIds.length === 0) return;

    batchUpdate.mutate({
      rowIds: targetRowIds,
      data: { reviewStatus: targetStatus },
    });
  }, [rows, allVisibleSkipped, batchUpdate]);

  const totalCommission = rows.reduce((sum, r) => sum + Number(r.parsedCommission || 0), 0);

  return (
    <div className="w-full">
      {/* ─── Summary Counts ──────────────────────────────────────────── */}
      <div className="flex flex-wrap gap-2 mb-4">
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
          {counts?.all ?? 0} rows parsed · Total: ${totalCommission.toLocaleString('en-US', { minimumFractionDigits: 2 })}
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
          <Link2 className="w-3 h-3" /> {counts?.matched ?? 0} matched
        </span>
        {(counts?.needsReview ?? 0) > 0 && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
            <AlertTriangle className="w-3 h-3" /> {counts?.needsReview ?? 0} need review
          </span>
        )}
        {(counts?.noMatch ?? 0) > 0 && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-red-50 text-red-700 border border-red-200">
            <XCircle className="w-3 h-3" /> {counts?.noMatch ?? 0} no match
          </span>
        )}
        {(counts?.skipped ?? 0) > 0 && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-slate-50 text-slate-500 border border-slate-200">
            {counts?.skipped ?? 0} skipped
          </span>
        )}
      </div>

      {/* ─── Filters & Search Bar ────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-4">
        {/* Filter Tabs */}
        <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
          {([
            { key: '' as FilterStatus, label: 'All', count: counts?.all },
            { key: 'MATCHED' as FilterStatus, label: 'Matched', count: counts?.matched },
            { key: 'NEEDS_REVIEW' as FilterStatus, label: 'Review', count: counts?.needsReview },
            { key: 'NO_MATCH' as FilterStatus, label: 'No Match', count: counts?.noMatch },
            { key: 'SKIPPED' as FilterStatus, label: 'Skipped', count: counts?.skipped },
          ]).map((tab) => (
            <button
              key={tab.key}
              onClick={() => handleFilterChange(tab.key)}
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-150',
                filterStatus === tab.key
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              )}
            >
              {tab.label}
              {tab.count != null && tab.count > 0 && (
                <span className={cn(
                  'ml-1.5 px-1.5 py-0.5 rounded-full text-[10px]',
                  filterStatus === tab.key ? 'bg-blue-100 text-blue-700' : 'bg-slate-200 text-slate-500'
                )}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="flex items-center gap-2 flex-1 sm:max-w-xs">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search policy # or name..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="w-full pl-8 pr-8 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:border-blue-400 focus:ring-1 focus:ring-blue-200 outline-none"
            />
            {searchQuery && (
              <button
                onClick={handleClearSearch}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <XCircle className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            onClick={handleSearch}
            className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
          >
            Search
          </button>
        </div>

        {/* Skip All Action Button */}
        {rows.length > 0 && (
          <button
            onClick={handleToggleSelectAll}
            className={cn(
              "px-3 py-1.5 text-xs font-medium rounded-lg transition-colors border flex items-center gap-1.5 whitespace-nowrap",
              allVisibleSkipped
                ? "bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200"
                : "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
            )}
          >
            <input
              type="checkbox"
              checked={allVisibleSkipped}
              readOnly
              className="w-3.5 h-3.5 rounded border-amber-400 text-amber-600 focus:ring-amber-500 pointer-events-none"
            />
            {allVisibleSkipped ? "Unskip All Visible" : `Skip All Visible (${rows.length})`}
          </button>
        )}
      </div>

      {/* ─── Table ───────────────────────────────────────────────────── */}
      <div className={cn(
        "border border-slate-200 rounded-xl overflow-hidden transition-opacity duration-200 relative min-h-[300px]",
        isFetching ? "opacity-50 pointer-events-none" : "opacity-100"
      )}>
        {isFetching && rows.length > 0 && (
          <div className="absolute inset-0 flex items-center justify-center z-10 bg-slate-50/20 backdrop-blur-[1px]">
            <div className="bg-white border border-slate-200 shadow-lg rounded-xl px-4 py-2 flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-sm font-medium text-slate-700">Updating...</span>
            </div>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-3 py-2.5 font-medium text-slate-600 w-10">#</th>
                <th className="text-left px-3 py-2.5 font-medium text-slate-600 min-w-[140px]">
                  Policy Number
                </th>
                <th className="text-left px-3 py-2.5 font-medium text-slate-600 min-w-[140px]">
                  Insured Name
                </th>
                <th className="text-left px-3 py-2.5 font-medium text-slate-600 min-w-[120px]">
                  Product Type
                </th>
                <th className="text-right px-3 py-2.5 font-medium text-slate-600 min-w-[100px]">
                  Premium
                </th>
                <th className="text-right px-3 py-2.5 font-medium text-slate-600 min-w-[110px]">
                  Commission
                </th>
                <th className="text-left px-3 py-2.5 font-medium text-slate-600 min-w-[130px]">
                  Payment Type
                </th>
                <th className="text-center px-3 py-2.5 font-medium text-slate-600 w-20">
                  Confidence
                </th>
                <th className="text-left px-3 py-2.5 font-medium text-slate-600 min-w-[120px]">
                  Match
                </th>
                <th 
                  className="text-center px-3 py-2.5 font-medium text-slate-600 w-20 cursor-pointer hover:bg-slate-100/70"
                  onClick={handleToggleSelectAll}
                  title={allVisibleSkipped ? "Unskip all visible rows" : "Skip all visible rows"}
                >
                  <div className="flex items-center justify-center gap-1.5 select-none">
                    <input
                      type="checkbox"
                      checked={allVisibleSkipped}
                      onChange={handleToggleSelectAll}
                      className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <span>Skip</span>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              {isLoading && rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center py-12 text-slate-400 text-sm">
                    <span className="inline-flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-slate-300 border-t-blue-500 rounded-full animate-spin" />
                      Loading rows...
                    </span>
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center py-12 text-slate-400 text-sm">
                    No rows found for this filter.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const isSkipped = row.reviewStatus === 'SKIPPED';
                  return (
                    <tr
                      key={row.id}
                      className={cn(
                        'border-b border-slate-100 last:border-b-0 transition-colors',
                        isSkipped
                          ? 'bg-slate-50/50 opacity-50'
                          : 'hover:bg-blue-50/30'
                      )}
                    >
                      <td className="px-3 py-2 text-slate-400 font-mono text-xs">
                        {row.rowIndex + 1}
                      </td>
                      <td className="px-3 py-2">
                        <EditableCell
                          value={row.parsedPolicyNumber ?? ''}
                          onSave={(v) => handleCellBlur(row.id, 'parsedPolicyNumber', v)}
                          disabled={isSkipped}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <EditableCell
                          value={row.parsedInsuredName ?? ''}
                          onSave={(v) => handleCellBlur(row.id, 'parsedInsuredName', v)}
                          disabled={isSkipped}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <EditableCell
                          value={row.parsedProductType ?? ''}
                          onSave={(v) => handleCellBlur(row.id, 'parsedProductType', v)}
                          disabled={isSkipped}
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <EditableCell
                          value={row.parsedPremium != null ? String(row.parsedPremium) : ''}
                          onSave={(v) => handleCellBlur(row.id, 'parsedPremium', v ? Number(v) : null)}
                          disabled={isSkipped}
                          prefix="$"
                          type="number"
                          align="right"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <EditableCell
                          value={row.parsedCommission != null ? String(row.parsedCommission) : ''}
                          onSave={(v) => handleCellBlur(row.id, 'parsedCommission', v ? Number(v) : null)}
                          disabled={isSkipped}
                          prefix="$"
                          type="number"
                          align="right"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <select
                          className="w-full border border-slate-200 rounded-md px-2 py-1 text-xs bg-white focus:border-blue-400 focus:ring-1 focus:ring-blue-200 outline-none disabled:bg-slate-100 disabled:text-slate-400"
                          value={row.parsedPaymentType ?? ''}
                          disabled={isSkipped}
                          onChange={(e) =>
                            handleCellBlur(row.id, 'parsedPaymentType', e.target.value || null)
                          }
                        >
                          <option value="">—</option>
                          {PAYMENT_TYPES.map((pt) => (
                            <option key={pt} value={pt}>
                              {humanize(pt)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2 text-center">
                        <ConfidencePill score={Number(row.confidenceScore)} />
                      </td>
                      <td className="px-3 py-2">
                        {row.matchedPolicy ? (
                          <span className="text-xs text-blue-600 font-medium flex items-center gap-1">
                            <Link2 className="w-3 h-3" />
                            {row.matchedPolicy.insuredName}
                          </span>
                        ) : (
                          <select
                            className={cn(
                              "w-full border rounded-md px-2 py-1 text-xs bg-white focus:ring-1 outline-none disabled:bg-slate-100 disabled:text-slate-400",
                              row.carrierId ? "border-blue-200 text-blue-700 focus:border-blue-400 focus:ring-blue-200" : "border-amber-200 text-amber-700 focus:border-amber-400 focus:ring-amber-200"
                            )}
                            value={row.carrierId ?? ''}
                            disabled={isSkipped}
                            onChange={(e) =>
                              updateRow.mutate({ rowId: row.id, data: { carrierId: e.target.value || null } })
                            }
                          >
                            <option value="">No Match (Select Carrier...)</option>
                            {(carriers ?? []).filter(c => !c.isArchived).map(c => (
                              <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td 
                        className="px-3 py-2 text-center cursor-pointer hover:bg-slate-100/50"
                        onClick={() => handleSkipToggle(row)}
                      >
                        <input
                          type="checkbox"
                          checked={isSkipped}
                          readOnly
                          className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 pointer-events-none"
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ─── Pagination Controls ──────────────────────────────────────── */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 px-1">
          <p className="text-xs text-slate-500">
            Showing {(pagination.page - 1) * pagination.limit + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total.toLocaleString()} rows
          </p>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className={cn(
                'p-1.5 rounded-lg transition-colors',
                page <= 1 ? 'text-slate-300 cursor-not-allowed' : 'text-slate-600 hover:bg-slate-100'
              )}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            
            {/* Page number buttons */}
            {generatePageNumbers(pagination.page, pagination.totalPages).map((p, i) =>
              p === '...' ? (
                <span key={`dots-${i}`} className="px-1 text-xs text-slate-400">…</span>
              ) : (
                <button
                  key={p}
                  onClick={() => setPage(p as number)}
                  className={cn(
                    'min-w-[28px] h-7 rounded-md text-xs font-medium transition-colors',
                    page === p
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100'
                  )}
                >
                  {p}
                </button>
              )
            )}
            
            <button
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              disabled={page >= pagination.totalPages}
              className={cn(
                'p-1.5 rounded-lg transition-colors',
                page >= pagination.totalPages ? 'text-slate-300 cursor-not-allowed' : 'text-slate-600 hover:bg-slate-100'
              )}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ─── Confirm Button ───────────────────────────────────────────── */}
      <div className="flex items-center justify-end mt-6">
        <button
          onClick={onConfirm}
          disabled={isConfirming || (counts?.all ?? 0) === 0}
          className={cn(
            'px-8 py-3 text-sm font-bold rounded-xl transition-all duration-200 shadow-lg',
            isConfirming || (counts?.all ?? 0) === 0
              ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
              : 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white hover:from-emerald-600 hover:to-emerald-700 hover:shadow-emerald-200'
          )}
        >
          {isConfirming ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Confirming...
            </span>
          ) : (
            `Confirm Statement (${counts?.all ?? 0} rows)`
          )}
        </button>
      </div>

      {/* Loading overlay for page transitions */}
      {isFetching && rows.length > 0 && (
        <div className="fixed bottom-6 right-6 bg-white border border-slate-200 shadow-lg rounded-xl px-4 py-2 flex items-center gap-2 z-50">
          <span className="w-3 h-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-slate-600">Updating...</span>
        </div>
      )}
    </div>
  );
}

// ─── Page number generator ─────────────────────────────────────────────────

function generatePageNumbers(current: number, total: number): (number | string)[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  
  const pages: (number | string)[] = [];
  pages.push(1);
  
  if (current > 3) pages.push('...');
  
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  
  for (let i = start; i <= end; i++) pages.push(i);
  
  if (current < total - 2) pages.push('...');
  
  pages.push(total);
  return pages;
}

// ─── Inline editable cell ────────────────────────────────────────────────────

function EditableCell({
  value,
  onSave,
  disabled,
  prefix,
  type = 'text',
  align = 'left',
}: {
  value: string;
  onSave: (value: string) => void;
  disabled?: boolean;
  prefix?: string;
  type?: 'text' | 'number';
  align?: 'left' | 'right';
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const handleBlur = () => {
    setIsEditing(false);
    if (draft !== value) {
      onSave(draft);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      (e.target as HTMLInputElement).blur();
    }
    if (e.key === 'Escape') {
      setDraft(value);
      setIsEditing(false);
    }
  };

  if (disabled) {
    return (
      <span className={cn('text-xs text-slate-400', align === 'right' && 'block text-right')}>
        {prefix}
        {value || '—'}
      </span>
    );
  }

  if (isEditing) {
    return (
      <div className={cn('flex items-center gap-1', align === 'right' && 'justify-end')}>
        {prefix && <span className="text-xs text-slate-400">{prefix}</span>}
        <input
          type={type}
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          className={cn(
            'w-full border border-blue-300 rounded px-1.5 py-0.5 text-xs bg-white focus:ring-1 focus:ring-blue-200 outline-none',
            align === 'right' && 'text-right'
          )}
        />
      </div>
    );
  }

  return (
    <button
      onClick={() => {
        setDraft(value);
        setIsEditing(true);
      }}
      className={cn(
        'w-full text-xs hover:bg-blue-50 hover:text-blue-700 rounded px-1.5 py-0.5 transition-colors cursor-text',
        align === 'right' ? 'text-right block' : 'text-left',
        !value && 'text-slate-300 italic'
      )}
    >
      {prefix && value ? prefix : ''}
      {value || 'Click to edit'}
    </button>
  );
}
