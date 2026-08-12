'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCarriers } from '@/hooks/useCarriers';
import { useDebounce } from '@/hooks/useDebounce';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Plus,
  Search,
  Building2,
  CalendarClock,
  FileText,
  Pencil,
} from 'lucide-react';

function humanizeLob(lob: string) {
  return lob
    .split('_')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}

function humanizeFreq(freq: string) {
  return freq.charAt(0) + freq.slice(1).toLowerCase().replace(/_/g, ' ');
}

const LOB_COLORS: Record<string, string> = {
  HEALTH: 'bg-emerald-100 text-emerald-700',
  LIFE: 'bg-blue-100 text-blue-700',
  PROPERTY: 'bg-amber-100 text-amber-700',
  CASUALTY: 'bg-orange-100 text-orange-700',
  ANNUITY: 'bg-purple-100 text-purple-700',
  DISABILITY: 'bg-pink-100 text-pink-700',
  DENTAL: 'bg-cyan-100 text-cyan-700',
  VISION: 'bg-teal-100 text-teal-700',
  MEDICARE_ADVANTAGE: 'bg-indigo-100 text-indigo-700',
  MEDICARE_SUPPLEMENT: 'bg-violet-100 text-violet-700',
  PART_D: 'bg-rose-100 text-rose-700',
  SMALL_GROUP: 'bg-lime-100 text-lime-700',
  LARGE_GROUP: 'bg-sky-100 text-sky-700',
  OTHER: 'bg-slate-100 text-slate-600',
};

export default function CarriersClient() {
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const debouncedSearch = useDebounce(search, 300);
  const router = useRouter();
  const { data: carriers, isLoading } = useCarriers(showArchived);

  const filtered = (carriers ?? []).filter((c) =>
    c.name.toLowerCase().includes(debouncedSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Top bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Carriers</h1>
        <Button data-tour="carriers-add-btn" onClick={() => router.push('/carriers/new')}>
          <Plus className="mr-2 h-4 w-4" /> Add Carrier
        </Button>
      </div>

      {/* Filters */}
      <div data-tour="carriers-search" className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search carriers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
            className="rounded border-slate-300"
          />
          Show Archived
        </label>
      </div>

      {/* Loading state */}
      {isLoading && !carriers && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <Skeleton className="h-6 w-48" />
              <div className="flex gap-2">
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
              <div className="flex justify-between">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-16" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-center w-16 h-16 bg-blue-100 rounded-2xl mb-4">
            <Building2 className="w-8 h-8 text-blue-600" />
          </div>
          <h3 className="text-lg font-semibold text-slate-900 mb-1">
            No carriers yet
          </h3>
          <p className="text-slate-500 mb-4 max-w-sm text-center">
            Add your first carrier to start tracking commission schedules and payments.
          </p>
          <Button onClick={() => router.push('/carriers/new')}>
            <Plus className="mr-2 h-4 w-4" /> Add Your First Carrier
          </Button>
        </div>
      )}

      {/* Cards grid */}
      {!isLoading && filtered.length > 0 && (
        <div data-tour="carriers-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((carrier) => (
            <div
              key={carrier.id}
              className="bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow p-5 space-y-3"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {carrier.name}
                  </h3>
                  {carrier.isArchived && (
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-500 border border-slate-200">
                      Archived
                    </span>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="shrink-0"
                  onClick={() => router.push(`/carriers/${carrier.id}`)}
                >
                  <Pencil className="h-4 w-4 text-slate-400" />
                </Button>
              </div>

              {/* LOB tags */}
              <div className="flex flex-wrap gap-1.5">
                {carrier.lineOfBusiness.map((lob) => (
                  <span
                    key={lob}
                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      LOB_COLORS[lob] ?? LOB_COLORS.OTHER
                    }`}
                  >
                    {humanizeLob(lob)}
                  </span>
                ))}
              </div>

              {/* Stats */}
              <div className="flex items-center justify-between text-sm text-slate-500 pt-1 border-t border-slate-100">
                <div className="flex items-center gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5" />
                  {humanizeFreq(carrier.paymentFrequency)}
                </div>
                <div className="flex items-center gap-3">
                  <span>{carrier._count?.policies ?? 0} policies</span>
                  <span>{carrier.schedules.length} schedules</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
