'use client';

import { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { useDashboard } from '@/hooks/useDashboard';
import { useForecast } from '@/hooks/useForecast';
import { OnboardingChecklist } from '@/components/shared/OnboardingChecklist';
import { formatCurrency, formatCurrencyCompact } from '@/lib/utils/currency';
import { formatDate } from '@/lib/utils/dates';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useRouter } from 'next/navigation';
import {
  DollarSign,
  TrendingUp,
  AlertTriangle,
  FileText,
  Upload,
  ArrowUpRight,
  ArrowDownRight,
  ShieldCheck,
  TrendingUp as TrendingUpIcon,
  Calendar,
} from 'lucide-react';

// Lazy-load Recharts (~200KB) — only loaded when the chart section renders
const CommissionChart = dynamic(() => import('./CommissionChart'), {
  ssr: false,
  loading: () => (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
      <Skeleton className="h-6 w-48 mb-4" />
      <Skeleton className="h-72 w-full" />
    </div>
  ),
});

export default function DashboardClient() {
  const router = useRouter();
  const { data, isLoading } = useDashboard();
  const { data: forecastData } = useForecast();

  // Chart data — format month labels (memoized to avoid recomputing on every render)
  const chartData = useMemo(() => {
    if (!data?.commissionsByMonth) return [];
    return data.commissionsByMonth.map((m) => {
      const [, month] = m.month.split('-');
      const monthNames = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
      ];
      return {
        name: monthNames[parseInt(month) - 1] ?? m.month,
        amount: m.amount,
      };
    });
  }, [data?.commissionsByMonth]);

  // Loading state
  if (isLoading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-32" />
            </div>
          ))}
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <Skeleton className="h-6 w-48 mb-4" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  // Empty state — no data yet
  if (
    data &&
    data.commissionsYTD === 0 &&
    data.totalActivePolicies === 0 &&
    data.recentTransactions.length === 0
  ) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6">
        <div className="flex items-center justify-center w-20 h-20 bg-blue-100 rounded-3xl">
          <Upload className="w-10 h-10 text-blue-600" />
        </div>
        <div className="text-center max-w-md">
          <h2 className="text-2xl font-bold text-slate-900 mb-2">
            Welcome to CommiFlow
          </h2>
          <p className="text-slate-500 mb-6">
            Upload your first carrier statement to start tracking commissions.
            Your dashboard will come alive with charts, trends, and insights once data flows in.
          </p>
          <Button size="lg" onClick={() => router.push('/statements/upload')}>
            <Upload className="mr-2 h-5 w-5" /> Upload Statement
          </Button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  // % change vs last month
  const pctChange =
    data.commissionsLastMonth > 0
      ? ((data.commissionsThisMonth - data.commissionsLastMonth) /
          data.commissionsLastMonth) *
        100
      : 0;
  const pctUp = pctChange >= 0;

  return (
    <div className="space-y-6">
      {/* Onboarding Checklist — shown until completed */}
      <OnboardingChecklist />

      {/* Row 1 — Stat Cards */}
      <div data-tour="dashboard-stat-cards" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* This Month */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-500">
              Commissions This Month
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
              <DollarSign className="h-4 w-4 text-blue-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {formatCurrency(data.commissionsThisMonth)}
          </p>
          {data.commissionsLastMonth > 0 && (
            <div className="flex items-center gap-1 mt-1">
              {pctUp ? (
                <ArrowUpRight className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <ArrowDownRight className="h-3.5 w-3.5 text-red-500" />
              )}
              <span
                className={`text-xs font-medium ${
                  pctUp ? 'text-emerald-600' : 'text-red-600'
                }`}
              >
                {Math.abs(pctChange).toFixed(1)}% vs last month
              </span>
            </div>
          )}
        </div>

        {/* YTD */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-500">
              Commissions YTD
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {formatCurrency(data.commissionsYTD)}
          </p>
        </div>

        {/* Missing Commissions */}
        <div
          className={`rounded-xl border shadow-sm p-5 ${
            data.missingCommissionsCount > 0
              ? 'bg-red-50 border-red-200'
              : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span
              className={`text-sm font-medium ${
                data.missingCommissionsCount > 0
                  ? 'text-red-600'
                  : 'text-slate-500'
              }`}
            >
              Missing Commissions
            </span>
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                data.missingCommissionsCount > 0
                  ? 'bg-red-100'
                  : 'bg-slate-100'
              }`}
            >
              <AlertTriangle
                className={`h-4 w-4 ${
                  data.missingCommissionsCount > 0
                    ? 'text-red-600'
                    : 'text-slate-400'
                }`}
              />
            </div>
          </div>
          <p
            className={`text-2xl font-bold ${
              data.missingCommissionsCount > 0
                ? 'text-red-700'
                : 'text-slate-900'
            }`}
          >
            {formatCurrency(data.missingCommissionsTotal)}
          </p>
          {data.missingCommissionsCount > 0 && (
            <Button
              variant="link"
              className="p-0 h-auto text-xs text-red-600 mt-1"
              onClick={() => router.push('/missing')}
            >
              View {data.missingCommissionsCount} missing →
            </Button>
          )}
        </div>

        {/* Active Policies */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-500">
              Active Policies
            </span>
            <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center">
              <FileText className="h-4 w-4 text-purple-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {data.totalActivePolicies.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Row 2 — Chart (lazy-loaded) */}
      {chartData.length > 0 && (
        <div data-tour="dashboard-chart">
          <CommissionChart data={chartData} />
        </div>
      )}

      {/* Row 2.5 — Statement Coverage Widget */}
      {data.coverage && data.coverage.totalCarriers > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Statement Coverage
                </h2>
                <p className="text-xs text-slate-400">
                  {data.coverage.period}
                </p>
              </div>
            </div>
            <span className="text-lg font-bold text-slate-900">
              {data.coverage.carriersWithStatements}/{data.coverage.totalCarriers}
            </span>
          </div>
          {/* Progress bar */}
          <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                data.coverage.carriersWithStatements >= data.coverage.totalCarriers
                  ? 'bg-emerald-500'
                  : data.coverage.carriersWithStatements / data.coverage.totalCarriers >= 0.5
                  ? 'bg-amber-400'
                  : 'bg-red-400'
              }`}
              style={{
                width: `${Math.min(
                  100,
                  (data.coverage.carriersWithStatements / data.coverage.totalCarriers) * 100
                )}%`,
              }}
            />
          </div>
          <div className="flex items-center justify-between mt-2">
            <p className="text-xs text-slate-500">
              {data.coverage.carriersWithStatements >= data.coverage.totalCarriers
                ? 'All carriers have confirmed statements this month ✓'
                : `${data.coverage.totalCarriers - data.coverage.carriersWithStatements} carrier(s) still missing a statement`}
            </p>
            {data.coverage.carriersWithStatements < data.coverage.totalCarriers && (
              <Button
                variant="link"
                className="p-0 h-auto text-xs text-amber-600"
                onClick={() => router.push('/statements/upload')}
              >
                Upload missing →
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Row 2.75 — 90-Day Forecast */}
      {forecastData && forecastData.total90Day > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                <Calendar className="h-4 w-4 text-blue-600" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  90-Day Income Forecast
                </h2>
                <p className="text-xs text-slate-400">
                  Based on {forecastData.activePolicyCount} active policies across {forecastData.carrierCount} carriers
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold text-blue-700">
                {formatCurrency(forecastData.total90Day)}
              </p>
              <p className="text-xs text-slate-400">projected</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {forecastData.months.map((m) => {
              const monthLabel = new Date(m.period + '-01').toLocaleDateString('en-US', {
                month: 'short',
                year: 'numeric',
              });
              const maxProjected = Math.max(...forecastData.months.map((x) => x.projected), 1);
              const barWidth = (m.projected / maxProjected) * 100;
              return (
                <div key={m.period} className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                  <p className="text-xs font-medium text-slate-500 mb-1">{monthLabel}</p>
                  <p className="text-lg font-bold text-slate-900">
                    {formatCurrencyCompact(m.projected)}
                  </p>
                  <div className="w-full bg-slate-200 rounded-full h-1.5 mt-2 overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full transition-all duration-500"
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                  <div className="flex items-center gap-2 mt-1.5">
                    {m.scheduleBased > 0 && (
                      <span className="text-[10px] text-emerald-600">
                        {formatCurrencyCompact(m.scheduleBased)} schedule
                      </span>
                    )}
                    {m.historicalBased > 0 && (
                      <span className="text-[10px] text-amber-600">
                        {formatCurrencyCompact(m.historicalBased)} historical
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Row 3 — Two columns */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Recent Transactions (60%) */}
        <div data-tour="dashboard-recent-transactions" className="lg:col-span-3 bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Recent Transactions
            </h2>
            <Button
              variant="link"
              className="text-xs p-0 h-auto"
              onClick={() => router.push('/ledger')}
            >
              View All →
            </Button>
          </div>

          {data.recentTransactions.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">
              No transactions yet
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left">
                    <th className="pb-2 font-medium text-slate-500">Date</th>
                    <th className="pb-2 font-medium text-slate-500">Carrier</th>
                    <th className="pb-2 font-medium text-slate-500">Policy #</th>
                    <th className="pb-2 font-medium text-slate-500">Insured</th>
                    <th className="pb-2 font-medium text-slate-500">Type</th>
                    <th className="pb-2 font-medium text-slate-500 text-right">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentTransactions.map((t) => (
                    <tr
                      key={t.id}
                      className="border-b border-slate-100 hover:bg-slate-50/50"
                    >
                      <td className="py-2.5 text-slate-700 whitespace-nowrap">
                        {formatDate(t.transactionDate)}
                      </td>
                      <td className="py-2.5 text-slate-700">{t.carrier.name}</td>
                      <td className="py-2.5 text-slate-700 font-medium">
                        {t.policyNumber}
                      </td>
                      <td className="py-2.5 text-slate-700">{t.insuredName}</td>
                      <td className="py-2.5">
                        <StatusBadge
                          status={t.paymentType}
                          variant="paymentType"
                        />
                      </td>
                      <td className="py-2.5 text-right font-semibold text-slate-900">
                        {formatCurrency(Number(t.agencyCommission))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Upcoming Renewals (40%) */}
        <div data-tour="dashboard-upcoming-renewals" className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Upcoming Renewals
            </h2>
            <Button
              variant="link"
              className="text-xs p-0 h-auto"
              onClick={() => router.push('/policies?renewingIn=30')}
            >
              View All →
            </Button>
          </div>

          {data.upcomingRenewals.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">
              No renewals in the next 30 days
            </p>
          ) : (
            <div className="space-y-3">
              {data.upcomingRenewals.map((p) => (
                <div
                  key={p.id}
                  className="flex items-start justify-between p-3 bg-slate-50 rounded-lg border border-slate-100 cursor-pointer hover:bg-blue-50/50 transition-colors"
                  onClick={() => router.push(`/policies/${p.id}`)}
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {p.insuredName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {p.carrier.name} • Renews{' '}
                      {formatDate(p.renewalDate)}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-slate-700 whitespace-nowrap">
                    {formatCurrency(Number(p.annualPremium))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
