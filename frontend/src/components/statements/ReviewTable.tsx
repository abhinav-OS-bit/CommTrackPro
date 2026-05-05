'use client';

import { useState, useCallback, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { useUpdateStatementRow } from '@/hooks/useStatements';
import type { StatementRow } from '@/lib/api';
import { Check, X, AlertTriangle, Link2, Building2 } from 'lucide-react';
import { useCarriers } from '@/hooks/useCarriers';

interface ReviewTableProps {
  statementId: string;
  rows: StatementRow[];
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

export function ReviewTable({ statementId, rows, onConfirm, isConfirming }: ReviewTableProps) {
  const updateRow = useUpdateStatementRow(statementId);
  const { data: carriers } = useCarriers();
  const [editingCell, setEditingCell] = useState<{ rowId: string; field: string } | null>(null);

  const { matched, needsReview, lowConfidence, skipped, totalCommission, hasEmptyRequired, nonSkippedCount } = useMemo(() => {
    const m = rows.filter((r) => r.matchedPolicyId && r.reviewStatus !== 'SKIPPED').length;
    const n = rows.filter((r) => !r.matchedPolicyId && r.reviewStatus !== 'SKIPPED').length;
    const l = rows.filter((r) => Number(r.confidenceScore) < 0.6 && r.reviewStatus !== 'SKIPPED').length;
    const s = rows.filter((r) => r.reviewStatus === 'SKIPPED').length;
    const nonSkipped = rows.filter((r) => r.reviewStatus !== 'SKIPPED');
    const tc = nonSkipped.reduce((sum, r) => sum + Number(r.parsedCommission || 0), 0);
    const empty = nonSkipped.some(
      (r) => !r.parsedPolicyNumber || r.parsedCommission == null || (!r.matchedPolicyId && !r.carrierId)
    );

    return {
      matched: m,
      needsReview: n,
      lowConfidence: l,
      skipped: s,
      totalCommission: tc,
      hasEmptyRequired: empty,
      nonSkippedCount: nonSkipped.length,
    };
  }, [rows]);

  const handleCellBlur = useCallback(
    (rowId: string, field: string, value: any) => {
      setEditingCell(null);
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

  const handleSkipAllLowConfidence = useCallback(() => {
    rows
      .filter((r) => Number(r.confidenceScore) < 0.6 && r.reviewStatus !== 'SKIPPED')
      .forEach((r) => {
        updateRow.mutate({ rowId: r.id, data: { reviewStatus: 'SKIPPED' } });
      });
  }, [rows, updateRow]);

  return (
    <div className="w-full">
      {/* Summary badges */}
      <div className="flex flex-wrap gap-2 mb-4">
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
          {rows.length} rows parsed · Total: ${totalCommission.toLocaleString('en-US', { minimumFractionDigits: 2 })}
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
          <Link2 className="w-3 h-3" /> {matched} matched
        </span>
        {needsReview > 0 && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
            <AlertTriangle className="w-3 h-3" /> {needsReview} need review
          </span>
        )}
        {lowConfidence > 0 && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-red-50 text-red-700 border border-red-200">
            {lowConfidence} low confidence
          </span>
        )}
        {skipped > 0 && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-slate-50 text-slate-500 border border-slate-200">
            {skipped} skipped
          </span>
        )}
      </div>

      {/* Table */}
      <div className="border border-slate-200 rounded-xl overflow-hidden">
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
                <th className="text-center px-3 py-2.5 font-medium text-slate-600 w-14">
                  Skip
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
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
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Actions below table */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6">
        <div className="flex gap-2">
          {lowConfidence > 0 && (
            <button
              onClick={handleSkipAllLowConfidence}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Skip All Low Confidence
            </button>
          )}
        </div>

        <button
          onClick={onConfirm}
          disabled={isConfirming || hasEmptyRequired || nonSkippedCount === 0}
          className={cn(
            'px-8 py-3 text-sm font-bold rounded-xl transition-all duration-200 shadow-lg',
            isConfirming || hasEmptyRequired || nonSkippedCount === 0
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
            `Confirm Statement (${nonSkippedCount} rows)`
          )}
        </button>
      </div>
    </div>
  );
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
