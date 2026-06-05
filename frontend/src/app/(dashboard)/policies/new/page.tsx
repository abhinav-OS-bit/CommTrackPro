'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCarriers } from '@/hooks/useCarriers';
import { useCreatePolicy } from '@/hooks/usePolicies';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { ArrowLeft, Loader2 } from 'lucide-react';

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PENDING_RENEWAL', label: 'Pending Renewal' },
  { value: 'LAPSED', label: 'Lapsed' },
];

export default function NewPolicyPage() {
  const router = useRouter();
  const { data: carriers } = useCarriers();
  const createPolicy = useCreatePolicy();

  const [form, setForm] = useState({
    carrierId: '',
    policyNumber: '',
    insuredName: '',
    insuredDob: '',
    productType: '',
    effectiveDate: '',
    renewalDate: '',
    annualPremium: '',
    status: 'ACTIVE',
    producerId: '',
    notes: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const updateField = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.carrierId) errs.carrierId = 'Select a carrier';
    if (!form.policyNumber.trim()) errs.policyNumber = 'Policy number is required';
    if (!form.insuredName.trim()) errs.insuredName = 'Insured name is required';
    if (!form.productType.trim()) errs.productType = 'Product type is required';
    if (!form.effectiveDate) errs.effectiveDate = 'Effective date is required';
    if (!form.annualPremium || Number(form.annualPremium) <= 0)
      errs.annualPremium = 'Must be greater than $0';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    try {
      await createPolicy.mutateAsync({
        carrierId: form.carrierId,
        policyNumber: form.policyNumber.trim(),
        insuredName: form.insuredName.trim(),
        insuredDob: form.insuredDob || undefined,
        productType: form.productType.trim(),
        effectiveDate: form.effectiveDate,
        renewalDate: form.renewalDate || undefined,
        annualPremium: Number(form.annualPremium),
        status: form.status,
        producerId: form.producerId || undefined,
        notes: form.notes || undefined,
      });
      toast.success('Policy created successfully');
      router.push('/policies');
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to create policy');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push('/policies')}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-2xl font-bold text-slate-900">Add New Policy</h1>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6">
          {/* Carrier */}
          <div className="space-y-2">
            <Label>
              Carrier <span className="text-red-500">*</span>
            </Label>
            <Select value={form.carrierId} onValueChange={(v) => updateField('carrierId', v)}>
              <SelectTrigger>
                <SelectValue placeholder="Select a carrier" />
              </SelectTrigger>
              <SelectContent>
                {(carriers ?? [])
                  .filter((c) => !c.isArchived)
                  .map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            {errors.carrierId && <p className="text-sm text-red-500">{errors.carrierId}</p>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="policyNumber">
                Policy Number <span className="text-red-500">*</span>
              </Label>
              <Input
                id="policyNumber"
                placeholder="e.g. POL-2024-001"
                value={form.policyNumber}
                onChange={(e) => updateField('policyNumber', e.target.value)}
              />
              {errors.policyNumber && <p className="text-sm text-red-500">{errors.policyNumber}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="insuredName">
                Insured Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="insuredName"
                placeholder="Full name"
                value={form.insuredName}
                onChange={(e) => updateField('insuredName', e.target.value)}
              />
              {errors.insuredName && <p className="text-sm text-red-500">{errors.insuredName}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="insuredDob">Insured Date of Birth</Label>
              <Input
                id="insuredDob"
                type="date"
                value={form.insuredDob}
                onChange={(e) => updateField('insuredDob', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="productType">
                Product Type <span className="text-red-500">*</span>
              </Label>
              <Input
                id="productType"
                placeholder="e.g. HMO, PPO, Term Life"
                value={form.productType}
                onChange={(e) => updateField('productType', e.target.value)}
              />
              {errors.productType && <p className="text-sm text-red-500">{errors.productType}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="effectiveDate">
                Effective Date <span className="text-red-500">*</span>
              </Label>
              <Input
                id="effectiveDate"
                type="date"
                value={form.effectiveDate}
                onChange={(e) => updateField('effectiveDate', e.target.value)}
              />
              {errors.effectiveDate && <p className="text-sm text-red-500">{errors.effectiveDate}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="renewalDate">Renewal Date</Label>
              <Input
                id="renewalDate"
                type="date"
                value={form.renewalDate}
                onChange={(e) => updateField('renewalDate', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="annualPremium">
                Annual Premium <span className="text-red-500">*</span>
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                  $
                </span>
                <Input
                  id="annualPremium"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={form.annualPremium}
                  onChange={(e) => updateField('annualPremium', e.target.value)}
                  className="pl-7"
                />
              </div>
              {errors.annualPremium && <p className="text-sm text-red-500">{errors.annualPremium}</p>}
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => updateField('status', v)}>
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

          <div className="space-y-2">
            <Label>Notes</Label>
            <Textarea
              placeholder="Any additional notes..."
              value={form.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <div className="flex justify-end mt-6">
          <Button type="submit" size="lg" disabled={createPolicy.isPending}>
            {createPolicy.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Create Policy
          </Button>
        </div>
      </form>
    </div>
  );
}
