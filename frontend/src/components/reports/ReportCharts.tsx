'use client';

import { formatCurrency } from '@/lib/utils/currency';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

interface ReportChartsProps {
  reportType: string;
  data: any[];
}

export default function ReportCharts({ reportType, data }: ReportChartsProps) {
  if (!data?.length) return null;

  if (reportType === 'year-over-year') {
    return (
      <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="month" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
            <Tooltip formatter={(value: any) => formatCurrency(Number(value))} />
            <Legend />
            <Line type="monotone" dataKey="currentYear" name="Current Year" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
            <Line type="monotone" dataKey="previousYear" name="Previous Year" stroke="#94a3b8" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  }

  // Bar chart for everything else
  let dataKey = 'totalCommission';
  let nameKey = 'carrierName';
  let barColor = '#3b82f6';

  if (reportType === 'commission-by-producer') {
    dataKey = 'totalProducerAmount';
    nameKey = 'producerName';
    barColor = '#8b5cf6';
  } else if (reportType === 'commission-by-policy-type') {
    nameKey = 'productType';
    barColor = '#10b981';
  } else if (reportType === 'chargeback-summary') {
    dataKey = 'totalChargebackAmount';
    barColor = '#ef4444';
  } else if (reportType === 'missing-payments-summary') {
    dataKey = 'openVariance';
    barColor = '#f59e0b';
  }

  return (
    <div className="h-[300px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout={reportType === 'missing-payments-summary' ? 'vertical' : 'horizontal'}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          {reportType === 'missing-payments-summary' ? (
            <>
              <YAxis dataKey={nameKey} type="category" tick={{ fontSize: 11 }} width={120} />
              <XAxis type="number" tick={{ fontSize: 12 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
            </>
          ) : (
            <>
              <XAxis dataKey={nameKey} tick={{ fontSize: 11 }} angle={-20} textAnchor="end" height={60} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
            </>
          )}
          <Tooltip formatter={(value: any) => formatCurrency(Number(value))} />
          <Bar dataKey={dataKey} fill={barColor} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
