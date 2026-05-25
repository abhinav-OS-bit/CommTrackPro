'use client';

import { useState } from 'react';
import { ReportView } from '@/components/reports/ReportView';
import { cn } from '@/lib/utils';
import {
  BarChart2,
  Users,
  Heart,
  AlertTriangle,
  Calendar,
  HelpCircle,
} from 'lucide-react';

interface ReportType {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
}

const REPORT_TYPES: ReportType[] = [
  {
    id: 'commission-by-carrier',
    label: 'Commission by Carrier',
    icon: BarChart2,
    description: 'Total commission grouped by carrier',
  },
  {
    id: 'commission-by-producer',
    label: 'Commission by Producer',
    icon: Users,
    description: 'Producer payouts and transaction counts',
  },
  {
    id: 'commission-by-policy-type',
    label: 'Commission by Policy Type',
    icon: Heart,
    description: 'Commission breakdown by product line',
  },
  {
    id: 'chargeback-summary',
    label: 'Chargeback Summary',
    icon: AlertTriangle,
    description: 'Chargeback transactions by carrier',
  },
  {
    id: 'year-over-year',
    label: 'Year over Year',
    icon: Calendar,
    description: 'Monthly totals: current vs previous year',
  },
  {
    id: 'missing-payments-summary',
    label: 'Missing Payments',
    icon: HelpCircle,
    description: 'Missing payments grouped by carrier',
  },
];

export default function ReportsPage() {
  const [selectedType, setSelectedType] = useState(REPORT_TYPES[0].id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Reports</h1>
        <p className="text-slate-500 mt-1">
          Commission analytics and reporting
        </p>
      </div>

      <div className="flex gap-6">
        {/* Left sidebar — report selector */}
        <div data-tour="reports-selector" className="w-[260px] flex-shrink-0 hidden md:block">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden sticky top-6">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Report Type
              </p>
            </div>
            <nav className="p-1.5 space-y-0.5">
              {REPORT_TYPES.map((report) => {
                const Icon = report.icon;
                const isActive = selectedType === report.id;
                return (
                  <button
                    key={report.id}
                    onClick={() => setSelectedType(report.id)}
                    className={cn(
                      'w-full flex items-start gap-3 px-3 py-2.5 rounded-lg text-left transition-all duration-150',
                      isActive
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4 mt-0.5 flex-shrink-0',
                        isActive ? 'text-blue-500' : 'text-slate-400'
                      )}
                    />
                    <div>
                      <p className="text-sm font-medium">{report.label}</p>
                      <p
                        className={cn(
                          'text-xs mt-0.5',
                          isActive ? 'text-blue-500' : 'text-slate-400'
                        )}
                      >
                        {report.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Mobile dropdown */}
        <div className="md:hidden w-full">
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white mb-4"
          >
            {REPORT_TYPES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        {/* Main panel */}
        <div data-tour="reports-view" className="flex-1 min-w-0">
          <ReportView key={selectedType} reportType={selectedType} />
        </div>
      </div>
    </div>
  );
}
