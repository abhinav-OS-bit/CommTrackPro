'use client';

import React, { useState, useCallback } from 'react';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { ChevronLeft, ChevronRight, FileText, Loader2 } from 'lucide-react';
import { useUpdateMissingPayment } from '@/hooks/useMissingPayments';
import { getDisputeExport } from '@/lib/api';
import type { MissingPayment, DisputeExportData } from '@/lib/api';
import { DisputeExport } from './DisputeExport';

const STATUS_OPTIONS = [
  'OPEN',
  'INVESTIGATING',
  'DISPUTED_WITH_CARRIER',
  'RESOLVED_PAID',
  'RESOLVED_WAIVED',
  'FALSE_POSITIVE',
] as const;

function humanize(str: string): string {
  return str
    .split('_')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}

function formatCurrency(value: number): string {
  return '$' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function daysOpen(createdAt: string): number {
  return Math.floor(
    (Date.now() - new Date(createdAt).getTime()) / (1000 * 60 * 60 * 24)
  );
}

interface MissingTableProps {
  data: MissingPayment[];
  loading?: boolean;
  pagination?: {
    page: number;
    total: number;
    pageSize: number;
    onChange: (page: number) => void;
  };
}

export function MissingTable({ data, loading, pagination }: MissingTableProps) {
  const updateMutation = useUpdateMissingPayment();
  const [disputeData, setDisputeData] = useState<DisputeExportData | null>(null);
  const [loadingDisputeId, setLoadingDisputeId] = useState<string | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  const handleStatusChange = useCallback(
    async (id: string, newStatus: string) => {
      setUpdatingStatusId(id);
      try {
        await updateMutation.mutateAsync({ id, status: newStatus });
        toast.success(`Status updated to ${humanize(newStatus)}`);
      } catch {
        // Error toast is handled by the mutation hook
      } finally {
        setUpdatingStatusId(null);
      }
    },
    [updateMutation]
  );

  const handleDisputeExport = useCallback(async (id: string) => {
    setLoadingDisputeId(id);
    try {
      const exportData = await getDisputeExport(id);
      setDisputeData(exportData);
    } catch (err: any) {
      toast.error(err.message || 'Failed to generate dispute export');
    } finally {
      setLoadingDisputeId(null);
    }
  }, []);

  const totalPages = pagination
    ? Math.ceil(pagination.total / pagination.pageSize)
    : 1;

  return (
    <>
      <div className="w-full overflow-hidden border border-slate-200 rounded-xl bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80">
                <th className="px-4 py-3 text-left font-semibold text-slate-600 whitespace-nowrap">
                  Period
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600 whitespace-nowrap">
                  Carrier
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600 whitespace-nowrap">
                  Policy Number
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600 whitespace-nowrap">
                  Insured Name
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600 whitespace-nowrap">
                  Product Type
                </th>
                <th className="px-4 py-3 text-right font-semibold text-slate-600 whitespace-nowrap">
                  Expected
                </th>
                <th className="px-4 py-3 text-right font-semibold text-slate-600 whitespace-nowrap">
                  Received
                </th>
                <th className="px-4 py-3 text-right font-semibold text-slate-600 whitespace-nowrap">
                  Missing
                </th>
                <th className="px-4 py-3 text-center font-semibold text-slate-600 whitespace-nowrap">
                  Days Open
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600 whitespace-nowrap min-w-[180px]">
                  Status
                </th>
                <th className="px-4 py-3 text-center font-semibold text-slate-600 whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-slate-100">
                    {Array.from({ length: 11 }).map((__, j) => (
                      <td key={j} className="px-4 py-3">
                        <Skeleton className="h-4 w-full max-w-[100px]" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : data.length === 0 ? (
                <tr>
                  <td
                    colSpan={11}
                    className="px-4 py-12 text-center text-slate-400"
                  >
                    No missing payments found for the selected filters.
                  </td>
                </tr>
              ) : (
                data.map((mp) => (
                  <tr
                    key={mp.id}
                    className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors"
                  >
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {mp.statementPeriod}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {mp.carrier.name}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap font-medium">
                      {mp.policy.policyNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {mp.policy.insuredName}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {mp.policy.productType}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700 whitespace-nowrap">
                      {formatCurrency(Number(mp.expectedAmount))}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700 whitespace-nowrap">
                      {formatCurrency(Number(mp.actualAmount))}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap font-bold text-red-600">
                      {formatCurrency(Number(mp.variance))}
                    </td>
                    <td className="px-4 py-3 text-center text-slate-500 whitespace-nowrap">
                      {daysOpen(mp.createdAt)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {updatingStatusId === mp.id ? (
                        <div className="flex items-center gap-2 text-slate-400">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span className="text-xs">Updating…</span>
                        </div>
                      ) : (
                        <Select
                          value={mp.status}
                          onValueChange={(val) =>
                            handleStatusChange(mp.id, val)
                          }
                        >
                          <SelectTrigger className="h-8 text-xs w-[170px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STATUS_OPTIONS.map((s) => (
                              <SelectItem key={s} value={s}>
                                <StatusBadge
                                  status={s}
                                  variant="missingStatus"
                                />
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs"
                        disabled={loadingDisputeId === mp.id}
                        onClick={() => handleDisputeExport(mp.id)}
                      >
                        {loadingDisputeId === mp.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                        ) : (
                          <FileText className="h-3.5 w-3.5 mr-1" />
                        )}
                        Dispute
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination && totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50/50">
            <p className="text-sm text-slate-500">
              Showing {(pagination.page - 1) * pagination.pageSize + 1}–
              {Math.min(pagination.page * pagination.pageSize, pagination.total)}{' '}
              of {pagination.total}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => pagination.onChange(pagination.page - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-slate-600 font-medium">
                Page {pagination.page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= totalPages}
                onClick={() => pagination.onChange(pagination.page + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Dispute Export Modal */}
      {disputeData && (
        <DisputeExport
          data={disputeData}
          onClose={() => setDisputeData(null)}
        />
      )}
    </>
  );
}
