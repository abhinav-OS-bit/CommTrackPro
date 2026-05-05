'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { ProducerForm } from '@/components/producers/ProducerForm';
import { SplitRuleBuilder } from '@/components/producers/SplitRuleBuilder';
import { ProducerStatement } from '@/components/producers/ProducerStatement';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  useProducer,
  useUpdateProducer,
  useDeleteProducer,
} from '@/hooks/useProducers';
import type { ProducerCreateData } from '@/lib/api';
import {
  ArrowLeft,
  UserCheck,
  UserX,
  Trash2,
  DollarSign,
  TrendingUp,
  FileText,
  Briefcase,
} from 'lucide-react';
import { toast } from 'sonner';

function formatCurrency(value: number): string {
  return '$' + value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function ProducerDetailPage({
  params,
}: {
  params: Promise<{ producerId: string }>;
}) {
  const { producerId } = use(params);
  const router = useRouter();

  const { data: producer, isLoading } = useProducer(producerId);
  const updateMutation = useUpdateProducer();
  const deleteMutation = useDeleteProducer();

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  function handleUpdate(data: ProducerCreateData) {
    updateMutation.mutate(
      { id: producerId, data },
      {
        onSuccess: () => toast.success('Producer updated'),
        onError: (err: any) => toast.error(err.message),
      }
    );
  }

  function handleToggleActive() {
    if (!producer) return;
    updateMutation.mutate(
      { id: producerId, data: { isActive: !producer.isActive } },
      {
        onSuccess: () =>
          toast.success(
            producer.isActive ? 'Producer deactivated' : 'Producer reactivated'
          ),
        onError: (err: any) => toast.error(err.message),
      }
    );
  }

  function handleDelete() {
    deleteMutation.mutate(producerId, {
      onSuccess: () => {
        toast.success('Producer deleted');
        router.push('/producers');
      },
      onError: (err: any) => toast.error(err.message),
    });
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-[400px] rounded-xl" />
          <Skeleton className="h-[400px] rounded-xl" />
        </div>
      </div>
    );
  }

  if (!producer) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center">
        <p className="text-slate-500">Producer not found.</p>
        <Link href="/producers">
          <Button variant="outline">Back to Producers</Button>
        </Link>
      </div>
    );
  }

  const summary = producer.commissionSummary;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/producers">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">
                {producer.name}
              </h1>
              {producer.isActive ? (
                <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
                  Active
                </Badge>
              ) : (
                <Badge className="bg-slate-100 text-slate-500 hover:bg-slate-100">
                  Inactive
                </Badge>
              )}
            </div>
            {producer.npn && (
              <p className="text-sm text-slate-500 mt-0.5">
                NPN: {producer.npn}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleToggleActive}>
            {producer.isActive ? (
              <>
                <UserX className="h-4 w-4 mr-1" />
                Deactivate
              </>
            ) : (
              <>
                <UserCheck className="h-4 w-4 mr-1" />
                Reactivate
              </>
            )}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="text-red-600 hover:text-red-700 hover:bg-red-50"
            onClick={() => setShowDeleteDialog(true)}
          >
            <Trash2 className="h-4 w-4 mr-1" />
            Delete
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-center gap-2 text-slate-500 text-xs mb-1">
              <DollarSign className="h-3.5 w-3.5" />
              This Month
            </div>
            <p className="text-xl font-bold text-slate-900">
              {formatCurrency(summary.thisMonth)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-center gap-2 text-slate-500 text-xs mb-1">
              <DollarSign className="h-3.5 w-3.5" />
              Last Month
            </div>
            <p className="text-xl font-bold text-slate-900">
              {formatCurrency(summary.lastMonth)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-center gap-2 text-slate-500 text-xs mb-1">
              <TrendingUp className="h-3.5 w-3.5" />
              Year to Date
            </div>
            <p className="text-xl font-bold text-emerald-700">
              {formatCurrency(summary.ytd)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-center gap-2 text-slate-500 text-xs mb-1">
              <Briefcase className="h-3.5 w-3.5" />
              Active Policies
            </div>
            <p className="text-xl font-bold text-slate-900">
              {summary.totalPolicies}
            </p>
          </div>
        </div>
      )}

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Info + Split Rules */}
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">
              Producer Info
            </h3>
            <ProducerForm
              producer={producer}
              onSubmit={handleUpdate}
              isSubmitting={updateMutation.isPending}
              submitLabel="Update Producer"
            />
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
            <SplitRuleBuilder
              producerId={producerId}
              rules={producer.splitRules ?? []}
            />
          </div>
        </div>

        {/* Right: Commission Summary */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
          <ProducerStatement producerId={producerId} />
        </div>
      </div>

      {/* Delete dialog */}
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        onConfirm={handleDelete}
        title="Delete Producer"
        description={`Are you sure you want to deactivate "${producer.name}"? This will set them as inactive. Their historical data will be preserved.`}
        confirmLabel="Delete"
        confirmVariant="destructive"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
