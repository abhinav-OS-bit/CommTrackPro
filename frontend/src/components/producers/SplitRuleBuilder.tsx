'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCarriers } from '@/hooks/useCarriers';
import { usePolicies } from '@/hooks/usePolicies';
import { useCreateSplitRule, useDeleteSplitRule } from '@/hooks/useProducers';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import type { SplitRule } from '@/lib/api';
import {
  Plus,
  Trash2,
  Loader2,
  Info,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';

interface SplitRuleBuilderProps {
  producerId: string;
  rules: SplitRule[];
}

export function SplitRuleBuilder({ producerId, rules }: SplitRuleBuilderProps) {
  const [showForm, setShowForm] = useState(false);
  const [carrierId, setCarrierId] = useState('');
  const [policyId, setPolicyId] = useState('');
  const [splitType, setSplitType] = useState<'PERCENTAGE' | 'FLAT'>('PERCENTAGE');
  const [splitValue, setSplitValue] = useState('');
  const [priority, setPriority] = useState('0');
  const [deleteRuleId, setDeleteRuleId] = useState<string | null>(null);

  const { data: carriers } = useCarriers();
  const { data: policiesResp } = usePolicies(
    carrierId ? { carrierId, pageSize: 200 } : undefined
  );
  const policies = policiesResp?.data ?? [];

  const createMutation = useCreateSplitRule();
  const deleteMutation = useDeleteSplitRule();

  const carrierMap = new Map(
    (carriers ?? []).map((c) => [c.id, c.name])
  );

  function resetForm() {
    setCarrierId('');
    setPolicyId('');
    setSplitType('PERCENTAGE');
    setSplitValue('');
    setPriority('0');
    setShowForm(false);
  }

  function handleAdd() {
    const val = Number(splitValue);
    if (isNaN(val) || val <= 0) {
      toast.error('Split value must be a positive number');
      return;
    }
    if (splitType === 'PERCENTAGE' && val > 100) {
      toast.error('Percentage must be between 0 and 100');
      return;
    }

    createMutation.mutate(
      {
        producerId,
        data: {
          carrierId: carrierId || undefined,
          policyId: policyId || undefined,
          splitType,
          splitValue: val,
          priority: Number(priority) || 0,
        },
      },
      {
        onSuccess: () => {
          toast.success('Split rule added');
          resetForm();
        },
        onError: (err: any) => toast.error(err.message),
      }
    );
  }

  function handleDelete() {
    if (!deleteRuleId) return;
    deleteMutation.mutate(
      { producerId, ruleId: deleteRuleId },
      {
        onSuccess: () => {
          toast.success('Split rule deleted');
          setDeleteRuleId(null);
        },
        onError: (err: any) => toast.error(err.message),
      }
    );
  }

  function formatRuleScope(rule: SplitRule): string {
    if (rule.policyId) return 'Policy-level';
    if (rule.carrierId) return 'Carrier-level';
    return 'Global';
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-slate-900">Split Rules</h3>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowForm(!showForm)}
        >
          <Plus className="h-4 w-4 mr-1" />
          Add Rule
        </Button>
      </div>

      {/* Specificity help text */}
      <div className="flex items-start gap-2 bg-blue-50 rounded-lg p-3 text-sm text-blue-700">
        <Info className="h-4 w-4 mt-0.5 flex-shrink-0" />
        <span>
          More specific rules take priority:{' '}
          <strong>Policy-level</strong> &gt; <strong>Carrier-level</strong> &gt;{' '}
          <strong>Global</strong>. Higher priority number wins ties.
        </span>
      </div>

      {/* Rules Table */}
      {rules.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-8 text-slate-400">
          <ShieldCheck className="h-8 w-8" />
          <p className="text-sm">No split rules configured yet.</p>
        </div>
      ) : (
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-4 py-2.5 text-left font-semibold text-slate-600">
                  Scope
                </th>
                <th className="px-4 py-2.5 text-left font-semibold text-slate-600">
                  Carrier
                </th>
                <th className="px-4 py-2.5 text-left font-semibold text-slate-600">
                  Split Type
                </th>
                <th className="px-4 py-2.5 text-right font-semibold text-slate-600">
                  Value
                </th>
                <th className="px-4 py-2.5 text-right font-semibold text-slate-600">
                  Priority
                </th>
                <th className="px-4 py-2.5 w-10" />
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr
                  key={rule.id}
                  className="border-b border-slate-100 hover:bg-slate-50/50"
                >
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                        rule.policyId
                          ? 'bg-purple-100 text-purple-700'
                          : rule.carrierId
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {formatRuleScope(rule)}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">
                    {rule.carrierId
                      ? carrierMap.get(rule.carrierId) ?? 'Unknown'
                      : 'All Carriers'}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">
                    {rule.splitType === 'PERCENTAGE' ? 'Percentage' : 'Flat'}
                  </td>
                  <td className="px-4 py-2.5 text-right font-medium text-slate-900">
                    {rule.splitType === 'PERCENTAGE'
                      ? `${Number(rule.splitValue)}%`
                      : `$${Number(rule.splitValue).toFixed(2)}`}
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-500">
                    {rule.priority}
                  </td>
                  <td className="px-4 py-2.5">
                    <button
                      onClick={() => setDeleteRuleId(rule.id)}
                      className="text-slate-400 hover:text-red-500 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Rule Form */}
      {showForm && (
        <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Carrier (optional)</Label>
              <Select
                value={carrierId || 'ALL'}
                onValueChange={(v) => {
                  setCarrierId(v === 'ALL' ? '' : v);
                  setPolicyId('');
                }}
              >
                <SelectTrigger>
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

            <div className="space-y-1.5">
              <Label className="text-xs">Policy (optional)</Label>
              <Select
                value={policyId || 'ALL'}
                onValueChange={(v) => setPolicyId(v === 'ALL' ? '' : v)}
                disabled={!carrierId}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      carrierId ? 'All Policies' : 'Select carrier first'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Policies</SelectItem>
                  {policies.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.policyNumber} — {p.insuredName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Split Type</Label>
              <Select
                value={splitType}
                onValueChange={(v) =>
                  setSplitType(v as 'PERCENTAGE' | 'FLAT')
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PERCENTAGE">Percentage</SelectItem>
                  <SelectItem value="FLAT">Flat Amount</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">
                {splitType === 'PERCENTAGE' ? 'Percentage (0-100)' : 'Flat Amount ($)'}
              </Label>
              <Input
                type="number"
                value={splitValue}
                onChange={(e) => setSplitValue(e.target.value)}
                placeholder={splitType === 'PERCENTAGE' ? '50' : '100.00'}
                min={0}
                max={splitType === 'PERCENTAGE' ? 100 : undefined}
                step={splitType === 'PERCENTAGE' ? 1 : 0.01}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Priority</Label>
              <Input
                type="number"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                placeholder="0"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={resetForm}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleAdd}
              disabled={!splitValue || createMutation.isPending}
            >
              {createMutation.isPending && (
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
              )}
              Add Rule
            </Button>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      <ConfirmDialog
        open={!!deleteRuleId}
        onOpenChange={(open) => !open && setDeleteRuleId(null)}
        onConfirm={handleDelete}
        title="Delete Split Rule"
        description="Are you sure you want to delete this split rule? This action cannot be undone."
        confirmLabel="Delete"
        confirmVariant="destructive"
      />
    </div>
  );
}
