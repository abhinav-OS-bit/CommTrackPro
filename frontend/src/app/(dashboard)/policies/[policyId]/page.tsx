'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { usePolicy, useUpdatePolicy, useDeletePolicy } from '@/hooks/usePolicies';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatCurrency } from '@/lib/utils/currency';
import { formatDate } from '@/lib/utils/dates';
import { toast } from 'sonner';
import { ArrowLeft, Loader2, XCircle, ExternalLink } from 'lucide-react';

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PENDING_RENEWAL', label: 'Pending Renewal' },
  { value: 'LAPSED', label: 'Lapsed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export default function PolicyDetailPage() {
  const params = useParams();
  const policyId = params.policyId as string;
  const router = useRouter();

  const { data: policy, isLoading } = usePolicy(policyId);
  const updatePolicy = useUpdatePolicy();
  const deletePolicy = useDeletePolicy();

  const [termOpen, setTermOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 bg-white rounded-xl border p-6 space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-6 w-full" />
            ))}
          </div>
          <div className="lg:col-span-2 bg-white rounded-xl border p-6 space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-6 w-full" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!policy) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <p className="text-slate-500">Policy not found.</p>
      </div>
    );
  }

  const startEdit = () => {
    setForm({
      insuredName: policy.insuredName,
      productType: policy.productType,
      effectiveDate: policy.effectiveDate.split('T')[0],
      renewalDate: policy.renewalDate ? policy.renewalDate.split('T')[0] : '',
      annualPremium: String(policy.annualPremium),
      status: policy.status,
      notes: policy.notes ?? '',
    });
    setEditing(true);
  };

  const handleSave = async () => {
    try {
      await updatePolicy.mutateAsync({
        id: policyId,
        data: {
          insuredName: form.insuredName,
          productType: form.productType,
          effectiveDate: form.effectiveDate,
          renewalDate: form.renewalDate || undefined,
          annualPremium: Number(form.annualPremium),
          status: form.status,
          notes: form.notes || undefined,
        },
      });
      toast.success('Policy updated');
      setEditing(false);
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to update');
    }
  };

  const handleTerm = async () => {
    try {
      await deletePolicy.mutateAsync(policyId);
      toast.success('Policy termed');
      setTermOpen(false);
      router.push('/policies');
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to term policy');
    }
  };

  const transactions = (policy.transactions ?? []) as Array<{
    id: string;
    transactionDate: string;
    paymentType: string;
    agencyCommission: number;
  }>;

  const missingPayments = (policy.missingPayments ?? []) as Array<{
    id: string;
    statementPeriod: string;
    variance: number;
    status: string;
  }>;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.push('/policies')}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {policy.policyNumber}
            </h1>
            <p className="text-sm text-slate-500">{policy.insuredName}</p>
          </div>
          <StatusBadge status={policy.status} variant="policyStatus" />
        </div>
        <div className="flex gap-2">
          {!editing && policy.status !== 'TERMED' && (
            <>
              <Button variant="outline" onClick={startEdit}>
                Edit
              </Button>
              <Button
                variant="destructive"
                onClick={() => setTermOpen(true)}
              >
                <XCircle className="mr-2 h-4 w-4" /> Term Policy
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left — Details */}
        <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900">
            Policy Details
          </h2>

          {editing ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>Insured Name</Label>
                  <Input
                    value={form.insuredName}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, insuredName: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Product Type</Label>
                  <Input
                    value={form.productType}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, productType: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>Effective Date</Label>
                  <Input
                    type="date"
                    value={form.effectiveDate}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, effectiveDate: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Renewal Date</Label>
                  <Input
                    type="date"
                    value={form.renewalDate}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, renewalDate: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>Annual Premium</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                      $
                    </span>
                    <Input
                      type="number"
                      step="0.01"
                      value={form.annualPremium}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, annualPremium: e.target.value }))
                      }
                      className="pl-7"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Status</Label>
                  <Select
                    value={form.status}
                    onValueChange={(v) =>
                      setForm((p) => ({ ...p, status: v }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1">
                <Label>Notes</Label>
                <Textarea
                  value={form.notes}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, notes: e.target.value }))
                  }
                  rows={2}
                />
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSave} disabled={updatePolicy.isPending}>
                  {updatePolicy.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Save
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div>
                <p className="text-slate-400 text-xs font-medium uppercase tracking-wide mb-0.5">
                  Carrier
                </p>
                <p className="text-slate-800 font-medium">
                  {policy.carrier?.name ?? '—'}
                </p>
              </div>
              <div>
                <p className="text-slate-400 text-xs font-medium uppercase tracking-wide mb-0.5">
                  Product Type
                </p>
                <p className="text-slate-800">{policy.productType}</p>
              </div>
              <div>
                <p className="text-slate-400 text-xs font-medium uppercase tracking-wide mb-0.5">
                  Effective Date
                </p>
                <p className="text-slate-800">{formatDate(policy.effectiveDate)}</p>
              </div>
              <div>
                <p className="text-slate-400 text-xs font-medium uppercase tracking-wide mb-0.5">
                  Renewal Date
                </p>
                <p className="text-slate-800">
                  {policy.renewalDate ? formatDate(policy.renewalDate) : '—'}
                </p>
              </div>
              <div>
                <p className="text-slate-400 text-xs font-medium uppercase tracking-wide mb-0.5">
                  Annual Premium
                </p>
                <p className="text-slate-800 font-semibold">
                  {formatCurrency(Number(policy.annualPremium))}
                </p>
              </div>
              <div>
                <p className="text-slate-400 text-xs font-medium uppercase tracking-wide mb-0.5">
                  Producer
                </p>
                <p className="text-slate-800">
                  {policy.producer?.name ?? '—'}
                </p>
              </div>
              {policy.notes && (
                <div className="col-span-2">
                  <p className="text-slate-400 text-xs font-medium uppercase tracking-wide mb-0.5">
                    Notes
                  </p>
                  <p className="text-slate-600">{policy.notes}</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right — Activity */}
        <div className="lg:col-span-2 space-y-4">
          {/* Commission History */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Commission History
              </h3>
              <Button
                variant="link"
                size="sm"
                className="text-xs p-0 h-auto"
                onClick={() => router.push('/ledger')}
              >
                View in Ledger <ExternalLink className="ml-1 h-3 w-3" />
              </Button>
            </div>

            {transactions.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-4">
                No transactions yet
              </p>
            ) : (
              <div className="space-y-2">
                {transactions.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between text-sm border-b border-slate-100 pb-2"
                  >
                    <div>
                      <p className="text-slate-700 font-medium">
                        {formatDate(t.transactionDate)}
                      </p>
                      <StatusBadge
                        status={t.paymentType}
                        variant="paymentType"
                      />
                    </div>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(Number(t.agencyCommission))}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Missing Payments */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Missing Payments
            </h3>

            {missingPayments.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-4">
                No missing payments
              </p>
            ) : (
              <div className="space-y-2">
                {missingPayments.map((mp) => (
                  <div
                    key={mp.id}
                    className="flex items-center justify-between text-sm border-b border-slate-100 pb-2"
                  >
                    <div>
                      <p className="text-slate-700">{mp.statementPeriod}</p>
                      <StatusBadge
                        status={mp.status}
                        variant="missingStatus"
                      />
                    </div>
                    <span className="font-semibold text-red-600">
                      {formatCurrency(Number(mp.variance))}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Term confirmation dialog */}
      <ConfirmDialog
        open={termOpen}
        onOpenChange={setTermOpen}
        title="Term Policy"
        description={`This will mark policy "${policy.policyNumber}" as TERMED. This action can be reversed by editing the policy status later.`}
        confirmLabel="Term Policy"
        confirmVariant="destructive"
        onConfirm={handleTerm}
        isLoading={deletePolicy.isPending}
      />
    </div>
  );
}
