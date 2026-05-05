'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Trash2, Plus } from 'lucide-react';

export interface ScheduleRow {
  id?: string;
  productType: string;
  policyYear: number;
  rateType: 'PERCENTAGE' | 'FLAT';
  rateValue: string;
  notes: string;
}

interface ScheduleBuilderProps {
  schedules: ScheduleRow[];
  onChange: (schedules: ScheduleRow[]) => void;
}

const EMPTY_ROW: ScheduleRow = {
  productType: '',
  policyYear: 1,
  rateType: 'PERCENTAGE',
  rateValue: '',
  notes: '',
};

export function ScheduleBuilder({ schedules, onChange }: ScheduleBuilderProps) {
  const addRow = () => onChange([...schedules, { ...EMPTY_ROW }]);

  const removeRow = (index: number) => {
    onChange(schedules.filter((_, i) => i !== index));
  };

  const updateRow = (index: number, field: keyof ScheduleRow, value: string | number) => {
    const updated = [...schedules];
    updated[index] = { ...updated[index], [field]: value };
    onChange(updated);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">
          {schedules.length} schedule {schedules.length === 1 ? 'entry' : 'entries'}
        </p>
      </div>

      {schedules.length > 0 && (
        <div className="space-y-3">
          {/* Header row for desktop */}
          <div className="hidden md:grid md:grid-cols-[1.5fr_1fr_1fr_1fr_1fr_auto] gap-2 px-1 text-xs font-medium text-slate-500 uppercase tracking-wide">
            <span>Product Type</span>
            <span>Policy Year</span>
            <span>Rate Type</span>
            <span>Rate Value</span>
            <span>Notes</span>
            <span />
          </div>

          {schedules.map((row, index) => (
            <div
              key={index}
              className="grid grid-cols-1 md:grid-cols-[1.5fr_1fr_1fr_1fr_1fr_auto] gap-2 p-3 bg-slate-50 rounded-lg border border-slate-200"
            >
              <Input
                placeholder="e.g. HMO, PPO, Term Life"
                value={row.productType}
                onChange={(e) => updateRow(index, 'productType', e.target.value)}
              />
              <Select
                value={String(row.policyYear)}
                onValueChange={(v) => updateRow(index, 'policyYear', Number(v))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Year 1 (New)</SelectItem>
                  <SelectItem value="2">Year 2+ (Renewal)</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={row.rateType}
                onValueChange={(v) => updateRow(index, 'rateType', v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PERCENTAGE">Percentage</SelectItem>
                  <SelectItem value="FLAT">Flat Amount</SelectItem>
                </SelectContent>
              </Select>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                  {row.rateType === 'FLAT' ? '$' : ''}
                </span>
                <Input
                  type="number"
                  step="0.01"
                  placeholder={row.rateType === 'PERCENTAGE' ? '10' : '50.00'}
                  value={row.rateValue}
                  onChange={(e) => updateRow(index, 'rateValue', e.target.value)}
                  className={row.rateType === 'FLAT' ? 'pl-7' : ''}
                />
                {row.rateType === 'PERCENTAGE' && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                    %
                  </span>
                )}
              </div>
              <Input
                placeholder="Optional notes"
                value={row.notes}
                onChange={(e) => updateRow(index, 'notes', e.target.value)}
              />
              <Button
                variant="ghost"
                size="icon"
                className="text-slate-400 hover:text-red-500 shrink-0"
                onClick={() => removeRow(index)}
                type="button"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}

      <Button
        variant="outline"
        size="sm"
        onClick={addRow}
        type="button"
        className="w-full border-dashed"
      >
        <Plus className="mr-2 h-4 w-4" /> Add Schedule Row
      </Button>
    </div>
  );
}
