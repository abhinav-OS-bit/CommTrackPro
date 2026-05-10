'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getBilling,
  changePlan,
  cancelPlan,
  type BillingPlan,
} from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  CreditCard,
  Check,
  Crown,
  Zap,
  Building2,
  Rocket,
  Users,
  Shield,
  BarChart3,
  Loader2,
  AlertTriangle,
  ArrowLeft,
} from 'lucide-react';
import { toast } from 'sonner';
import Link from 'next/link';

/* ─── Plan visual config ───────────────────────────────────────────────────── */

const PLAN_META: Record<
  string,
  {
    icon: any;
    gradient: string;
    badge: string;
    tagline: string;
    features: string[];
    popular?: boolean;
  }
> = {
  TRIAL: {
    icon: Rocket,
    gradient: 'from-slate-500 to-slate-600',
    badge: 'bg-slate-100 text-slate-700',
    tagline: 'Try the platform for free',
    features: [
      'Up to 5 carriers',
      '1 user',
      'Basic dashboard',
      'Statement upload & parsing',
    ],
  },
  SOLO: {
    icon: Zap,
    gradient: 'from-blue-500 to-blue-600',
    badge: 'bg-blue-100 text-blue-700',
    tagline: 'Perfect for independent agents',
    features: [
      'Up to 20 carriers',
      '1 user',
      'Full commission tracking',
      'Missing payment alerts',
      'CSV & Excel exports',
      'Email notifications',
    ],
  },
  AGENCY: {
    icon: Building2,
    gradient: 'from-violet-500 to-purple-600',
    badge: 'bg-violet-100 text-violet-700',
    tagline: 'For growing agencies',
    features: [
      'Up to 50 carriers',
      'Up to 5 producers',
      'Up to 5 users',
      'Team management',
      'Producer statements',
      'Commission reconciliation',
      '90-day income forecast',
    ],
    popular: true,
  },
  AGENCY_PRO: {
    icon: Crown,
    gradient: 'from-amber-500 to-orange-600',
    badge: 'bg-amber-100 text-amber-700',
    tagline: 'Full-featured agency suite',
    features: [
      'Unlimited carriers',
      'Up to 15 producers',
      'Up to 15 users',
      'Everything in Agency',
      'Priority email support',
      'Advanced reporting',
      'Custom commission schedules',
    ],
  },
  ENTERPRISE: {
    icon: Shield,
    gradient: 'from-emerald-500 to-teal-600',
    badge: 'bg-emerald-100 text-emerald-700',
    tagline: 'For large operations',
    features: [
      'Unlimited everything',
      'Dedicated support',
      'Custom integrations',
      'SLA guarantee',
      'API access',
      'White-label options',
    ],
  },
};

/* ─── Usage bar ──────────────────────────────────────────────────────────────── */

function UsageBar({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number | null;
}) {
  const pct = limit ? Math.min((used / limit) * 100, 100) : 0;
  const color =
    pct > 90 ? 'bg-red-500' : pct > 70 ? 'bg-amber-500' : 'bg-blue-500';

  return (
    <div>
      <div className="flex items-center justify-between text-sm mb-1">
        <span className="text-slate-600 font-medium">{label}</span>
        <span className="text-slate-500">
          {used} / {limit ?? '∞'}
        </span>
      </div>
      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: limit ? `${pct}%` : '0%' }}
        />
      </div>
    </div>
  );
}

/* ─── Main Component ─────────────────────────────────────────────────────────── */

export default function BillingPage() {
  const queryClient = useQueryClient();
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [confirmPlan, setConfirmPlan] = useState<BillingPlan | null>(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['billing'],
    queryFn: getBilling,
  });

  const upgradeMutation = useMutation({
    mutationFn: (tier: string) => changePlan(tier),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['billing'] });
      setConfirmPlan(null);
      toast.success(result.message);
    },
    onError: (err: any) => toast.error(err.message),
  });

  const cancelMutation = useMutation({
    mutationFn: cancelPlan,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['billing'] });
      setCancelDialogOpen(false);
      toast.success(result.message);
    },
    onError: (err: any) => toast.error(err.message),
  });

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-72 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) return null;

  const sellablePlans = data.plans.filter((p) => p.tier !== 'TRIAL');
  const currentMeta = PLAN_META[data.currentPlan] || PLAN_META.TRIAL;
  const CurrentIcon = currentMeta.icon;

  const trialDaysLeft =
    data.currentPlan === 'TRIAL' && data.trialEndsAt
      ? Math.max(0, Math.ceil((new Date(data.trialEndsAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
      : null;

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Page Header */}
      <div className="flex items-center gap-3">
        <Link
          href="/settings"
          className="p-2 rounded-lg hover:bg-slate-100 transition-colors"
        >
          <ArrowLeft className="h-5 w-5 text-slate-400" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <CreditCard className="h-6 w-6 text-slate-400" />
            Membership & Billing
          </h1>
          <p className="text-slate-500 mt-0.5">
            Manage your subscription and view plan usage.
          </p>
        </div>
      </div>

      {/* Current Plan Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Plan card */}
        <div className="lg:col-span-2">
          <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${currentMeta.gradient} p-6 text-white`}>
            {/* Decorative circles */}
            <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2" />

            <div className="relative">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                  <CurrentIcon className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm text-white/70">Current Plan</p>
                  <h2 className="text-2xl font-bold">
                    {data.currentPlan === 'AGENCY_PRO' ? 'Agency Pro' : data.currentPlan.charAt(0) + data.currentPlan.slice(1).toLowerCase()}
                  </h2>
                </div>
              </div>

              {trialDaysLeft !== null && (
                <div className="mt-4 bg-white/15 backdrop-blur-sm rounded-xl px-4 py-3 flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-yellow-200 flex-shrink-0" />
                  <span className="text-sm">
                    {trialDaysLeft === 0
                      ? 'Your trial has expired. Upgrade to keep using CommTrack Pro.'
                      : `${trialDaysLeft} day${trialDaysLeft !== 1 ? 's' : ''} remaining in your trial.`}
                  </span>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-white/70">
                <span>
                  Member since{' '}
                  {new Date(data.memberSince).toLocaleDateString('en-US', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
                {data.hasPaymentMethod && (
                  <span className="flex items-center gap-1">
                    <CreditCard className="h-3.5 w-3.5" /> Payment method on file
                  </span>
                )}
              </div>

              {data.currentPlan !== 'TRIAL' && (
                <button
                  onClick={() => setCancelDialogOpen(true)}
                  className="mt-4 text-sm text-white/50 hover:text-white/80 underline transition-colors"
                >
                  Cancel subscription
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Usage card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <div className="flex items-center gap-2 mb-5">
            <BarChart3 className="h-5 w-5 text-slate-400" />
            <h3 className="text-base font-semibold text-slate-900">Usage</h3>
          </div>
          <div className="space-y-5">
            <UsageBar
              label="Carriers"
              used={data.usage.carriers.used}
              limit={data.usage.carriers.limit}
            />
            <UsageBar
              label="Producers"
              used={data.usage.producers.used}
              limit={data.usage.producers.limit}
            />
            <UsageBar
              label="Team Members"
              used={data.usage.users.used}
              limit={data.usage.users.limit}
            />
          </div>
        </div>
      </div>

      {/* Billing Cycle Toggle */}
      <div className="flex items-center justify-center gap-1">
        <div className="bg-slate-100 rounded-xl p-1 flex">
          <button
            onClick={() => setBillingCycle('monthly')}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
              billingCycle === 'monthly'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Monthly
          </button>
          <button
            onClick={() => setBillingCycle('annual')}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${
              billingCycle === 'annual'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Annual
            <span className="text-[10px] font-bold bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full">
              Save 20%
            </span>
          </button>
        </div>
      </div>

      {/* Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {sellablePlans.map((plan) => {
          const meta = PLAN_META[plan.tier] || PLAN_META.SOLO;
          const PlanIcon = meta.icon;
          const price =
            billingCycle === 'monthly'
              ? plan.pricing.monthly
              : Math.round(plan.pricing.annual / 12);
          const isCurrent = plan.isCurrent;
          const isDowngrade =
            !isCurrent &&
            sellablePlans.findIndex((p) => p.tier === plan.tier) <
              sellablePlans.findIndex((p) => p.isCurrent);

          return (
            <div
              key={plan.tier}
              className={`relative bg-white rounded-2xl border-2 transition-all ${
                meta.popular
                  ? 'border-violet-400 shadow-lg shadow-violet-100/50'
                  : isCurrent
                  ? 'border-blue-300 shadow-md'
                  : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
              }`}
            >
              {/* Popular badge */}
              {meta.popular && !isCurrent && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-violet-600 text-white text-[11px] font-bold px-3 py-1 rounded-full">
                  MOST POPULAR
                </div>
              )}
              {isCurrent && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-blue-600 text-white text-[11px] font-bold px-3 py-1 rounded-full">
                  CURRENT PLAN
                </div>
              )}

              <div className="p-6">
                {/* Icon + Name */}
                <div className="flex items-center gap-2.5 mb-1">
                  <div
                    className={`w-9 h-9 rounded-lg bg-gradient-to-br ${meta.gradient} flex items-center justify-center`}
                  >
                    <PlanIcon className="h-4 w-4 text-white" />
                  </div>
                  <h3 className="font-semibold text-slate-900">{plan.name}</h3>
                </div>
                <p className="text-xs text-slate-500 mb-4">{meta.tagline}</p>

                {/* Price */}
                <div className="flex items-baseline gap-1 mb-5">
                  <span className="text-3xl font-bold text-slate-900">
                    ${price}
                  </span>
                  <span className="text-sm text-slate-500">
                    /mo
                    {billingCycle === 'annual' && (
                      <span className="text-xs text-slate-400 ml-1">
                        (billed annually)
                      </span>
                    )}
                  </span>
                </div>

                {/* Features */}
                <ul className="space-y-2 mb-6">
                  {meta.features.map((f, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-sm text-slate-600"
                    >
                      <Check className="h-4 w-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>

                {/* CTA */}
                {isCurrent ? (
                  <div className="w-full py-2.5 rounded-lg bg-slate-100 text-center text-sm font-medium text-slate-500">
                    Active Plan
                  </div>
                ) : (
                  <Button
                    className={`w-full ${
                      meta.popular
                        ? 'bg-violet-600 hover:bg-violet-700'
                        : isDowngrade
                        ? 'bg-slate-600 hover:bg-slate-700'
                        : ''
                    }`}
                    onClick={() => setConfirmPlan(plan)}
                  >
                    {isDowngrade ? 'Downgrade' : 'Upgrade'} to {plan.name}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Payment Gateway Placeholder */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
        <div>
          <h4 className="text-sm font-semibold text-amber-800">
            Payment Gateway — Placeholder Mode
          </h4>
          <p className="text-sm text-amber-700 mt-1">
            Plan changes are applied instantly without payment processing. In
            production, this page will integrate with Stripe (or another gateway)
            to handle secure checkout, subscription management, and invoicing.
          </p>
        </div>
      </div>

      {/* ─── Confirm Upgrade Dialog ──────────────────────────────────────────── */}
      <Dialog open={!!confirmPlan} onOpenChange={() => setConfirmPlan(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmPlan ? `Switch to ${confirmPlan.name}?` : ''}
            </DialogTitle>
            <DialogDescription>
              {confirmPlan && (
                <>
                  Your plan will be updated to{' '}
                  <strong>{confirmPlan.name}</strong> at{' '}
                  <strong>
                    ${billingCycle === 'monthly'
                      ? confirmPlan.pricing.monthly
                      : confirmPlan.pricing.annual}
                    /{billingCycle === 'monthly' ? 'mo' : 'yr'}
                  </strong>
                  .
                  <br />
                  <br />
                  <span className="text-amber-600 text-xs font-medium">
                    ⚠️ Payment placeholder — no actual charge will be applied.
                  </span>
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmPlan(null)}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                confirmPlan && upgradeMutation.mutate(confirmPlan.tier)
              }
              disabled={upgradeMutation.isPending}
            >
              {upgradeMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
              ) : (
                <Check className="h-4 w-4 mr-1" />
              )}
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Cancel Dialog ───────────────────────────────────────────────────── */}
      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel your subscription?</DialogTitle>
            <DialogDescription>
              Your account will revert to a trial with a 7-day grace period.
              After that, write operations (uploading statements, creating
              carriers/policies) will be restricted.
              <br />
              <br />
              Your data will remain safe — you can re-subscribe at any time.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCancelDialogOpen(false)}
            >
              Keep My Plan
            </Button>
            <Button
              variant="destructive"
              onClick={() => cancelMutation.mutate()}
              disabled={cancelMutation.isPending}
            >
              {cancelMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
              ) : (
                <AlertTriangle className="h-4 w-4 mr-1" />
              )}
              Cancel Subscription
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
