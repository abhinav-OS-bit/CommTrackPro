'use client';

import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useProducerStatement } from '@/hooks/useProducers';
import { createClient } from '@/lib/supabase/client';
import {
  Download,
  Mail,
  FileText,
  Calendar,
} from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

interface ProducerStatementProps {
  producerId: string;
}

function formatCurrency(value: number): string {
  return '$' + value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function ProducerStatement({ producerId }: ProducerStatementProps) {
  const now = new Date();
  const defaultPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [period, setPeriod] = useState(defaultPeriod);

  const { data, isLoading } = useProducerStatement(producerId, period);

  const [downloading, setDownloading] = useState(false);

  async function handleDownloadPdf() {
    setDownloading(true);
    try {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();

      const res = await fetch(
        `${API_URL}/api/producers/${producerId}/statement/send`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({ period }),
        }
      );

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to generate PDF');
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `producer-statement-${period}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Statement PDF downloaded');
    } catch (err: any) {
      toast.error(err.message || 'Failed to download PDF');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-slate-900">
          Commission Summary
        </h3>
      </div>

      {/* Period Selector */}
      <div className="flex items-end gap-3">
        <div className="space-y-1.5 flex-1">
          <Label className="text-xs text-slate-500 flex items-center gap-1">
            <Calendar className="h-3 w-3" />
            Period
          </Label>
          <Input
            type="month"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="w-full"
          />
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleDownloadPdf}
          disabled={downloading || isLoading}
          className="flex-shrink-0"
        >
          <Download className="h-4 w-4 mr-1" />
          {downloading ? 'Generating…' : 'PDF'}
        </Button>
      </div>

      {/* Transaction Table */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      ) : !data || data.transactions.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-slate-400">
          <FileText className="h-8 w-8" />
          <p className="text-sm">No transactions for this period.</p>
        </div>
      ) : (
        <>
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="px-3 py-2 text-left font-semibold text-slate-600 whitespace-nowrap">
                      Date
                    </th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600 whitespace-nowrap">
                      Policy #
                    </th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600 whitespace-nowrap">
                      Insured
                    </th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600 whitespace-nowrap">
                      Carrier
                    </th>
                    <th className="px-3 py-2 text-right font-semibold text-slate-600 whitespace-nowrap">
                      Agency Comm.
                    </th>
                    <th className="px-3 py-2 text-right font-semibold text-slate-600 whitespace-nowrap">
                      Your Share
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.transactions.map((tx, i) => (
                    <tr
                      key={i}
                      className="border-b border-slate-100 hover:bg-blue-50/30 transition-colors"
                    >
                      <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                        {tx.date}
                      </td>
                      <td className="px-3 py-2 text-slate-700 font-medium whitespace-nowrap">
                        {tx.policyNumber}
                      </td>
                      <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                        {tx.insuredName}
                      </td>
                      <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                        {tx.carrier}
                      </td>
                      <td className="px-3 py-2 text-right text-slate-700 whitespace-nowrap">
                        {formatCurrency(tx.agencyCommission)}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-emerald-700 whitespace-nowrap">
                        {formatCurrency(tx.producerAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-300 bg-slate-50 font-semibold">
                    <td colSpan={4} className="px-3 py-2.5 text-right text-slate-600">
                      Period Total:
                    </td>
                    <td className="px-3 py-2.5 text-right text-blue-700">
                      {formatCurrency(data.totals.agencyCommission)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-emerald-700">
                      {formatCurrency(data.totals.producerAmount)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
