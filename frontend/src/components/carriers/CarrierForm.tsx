'use client';

import React, { useState } from 'react';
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { ScheduleBuilder, ScheduleRow } from './ScheduleBuilder';
import { Loader2, HelpCircle } from 'lucide-react';

const LOB_OPTIONS = [
  'HEALTH', 'LIFE', 'PROPERTY', 'CASUALTY', 'ANNUITY',
  'DISABILITY', 'DENTAL', 'VISION', 'MEDICARE_ADVANTAGE',
  'MEDICARE_SUPPLEMENT', 'PART_D', 'SMALL_GROUP', 'LARGE_GROUP', 'OTHER',
];

const FREQ_OPTIONS = [
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'QUARTERLY', label: 'Quarterly' },
  { value: 'ANNUALLY', label: 'Annually' },
  { value: 'AS_EARNED', label: 'As Earned' },
];

function humanizeLob(lob: string) {
  return lob
    .split('_')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}

export interface CarrierFormData {
  name: string;
  naic: string;
  lineOfBusiness: string[];
  paymentFrequency: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  portalUrl: string;
  notes: string;
  schedules: ScheduleRow[];
}

interface CarrierFormProps {
  initialData?: Partial<CarrierFormData>;
  onSubmit: (data: CarrierFormData) => Promise<void>;
  isSubmitting: boolean;
  submitLabel?: string;
}

export function CarrierForm({
  initialData,
  onSubmit,
  isSubmitting,
  submitLabel = 'Save Carrier',
}: CarrierFormProps) {
  const [name, setName] = useState(initialData?.name ?? '');
  const [naic, setNaic] = useState(initialData?.naic ?? '');
  const [lineOfBusiness, setLineOfBusiness] = useState<string[]>(
    initialData?.lineOfBusiness ?? []
  );
  const [paymentFrequency, setPaymentFrequency] = useState(
    initialData?.paymentFrequency ?? 'MONTHLY'
  );
  const [contactName, setContactName] = useState(initialData?.contactName ?? '');
  const [contactEmail, setContactEmail] = useState(initialData?.contactEmail ?? '');
  const [contactPhone, setContactPhone] = useState(initialData?.contactPhone ?? '');
  const [portalUrl, setPortalUrl] = useState(initialData?.portalUrl ?? '');
  const [notes, setNotes] = useState(initialData?.notes ?? '');
  const [schedules, setSchedules] = useState<ScheduleRow[]>(
    initialData?.schedules ?? []
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  const toggleLob = (lob: string) => {
    setLineOfBusiness((prev) =>
      prev.includes(lob) ? prev.filter((l) => l !== lob) : [...prev, lob]
    );
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Carrier name is required';
    if (lineOfBusiness.length === 0)
      errs.lineOfBusiness = 'Select at least one line of business';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    await onSubmit({
      name,
      naic,
      lineOfBusiness,
      paymentFrequency,
      contactName,
      contactEmail,
      contactPhone,
      portalUrl,
      notes,
      schedules,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* Section 1 — Carrier Info */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6">
        <h2 className="text-lg font-semibold text-slate-900">Carrier Information</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="carrier-name">
              Name <span className="text-red-500">*</span>
            </Label>
            <Input
              id="carrier-name"
              placeholder="e.g. Aetna, Blue Cross Blue Shield"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            {errors.name && (
              <p className="text-sm text-red-500">{errors.name}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="carrier-naic">NAIC Code</Label>
            <Input
              id="carrier-naic"
              placeholder="Optional"
              value={naic}
              onChange={(e) => setNaic(e.target.value)}
            />
          </div>
        </div>

        {/* Line of Business */}
        <div className="space-y-2">
          <Label>
            Lines of Business <span className="text-red-500">*</span>
          </Label>
          <div className="flex flex-wrap gap-2">
            {LOB_OPTIONS.map((lob) => (
              <button
                key={lob}
                type="button"
                onClick={() => toggleLob(lob)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                  lineOfBusiness.includes(lob)
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-600 border-slate-300 hover:border-blue-400'
                }`}
              >
                {humanizeLob(lob)}
              </button>
            ))}
          </div>
          {errors.lineOfBusiness && (
            <p className="text-sm text-red-500">{errors.lineOfBusiness}</p>
          )}
        </div>

        {/* Payment Frequency */}
        <div className="space-y-2 max-w-xs">
          <Label>Payment Frequency</Label>
          <Select value={paymentFrequency} onValueChange={setPaymentFrequency}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FREQ_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Contact info */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label>Contact Name</Label>
            <Input
              placeholder="Optional"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Contact Email</Label>
            <Input
              type="email"
              placeholder="Optional"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Contact Phone</Label>
            <Input
              placeholder="Optional"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Portal URL</Label>
          <Input
            placeholder="https://..."
            value={portalUrl}
            onChange={(e) => setPortalUrl(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label>Notes</Label>
          <Textarea
            placeholder="Any additional notes about this carrier..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
          />
        </div>
      </div>

      {/* Section 2 — Commission Schedule */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold text-slate-900">
            Commission Schedule
          </h2>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <HelpCircle className="h-4 w-4 text-slate-400" />
              </TooltipTrigger>
              <TooltipContent>
                <p className="max-w-xs text-sm">
                  Define how much this carrier pays per policy type and year.
                  This is used to calculate expected commissions during
                  reconciliation.
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        <ScheduleBuilder schedules={schedules} onChange={setSchedules} />
      </div>

      {/* Submit */}
      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting} size="lg">
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
