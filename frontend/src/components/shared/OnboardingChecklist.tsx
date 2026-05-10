'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getOnboardingStatus, completeOnboarding, type OnboardingStep } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Circle, Rocket, X, Loader2 } from 'lucide-react';

interface OnboardingChecklistProps {
  onboardingCompleted?: boolean;
}

export function OnboardingChecklist({ onboardingCompleted }: OnboardingChecklistProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [dismissed, setDismissed] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['onboarding-checklist'],
    queryFn: getOnboardingStatus,
    enabled: !onboardingCompleted && !dismissed,
  });

  const completeMutation = useMutation({
    mutationFn: completeOnboarding,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['onboarding-checklist'] });
      setDismissed(true);
    },
  });

  // Don't render if already completed or dismissed
  if (onboardingCompleted || dismissed || isLoading || !data) return null;

  const steps = data.steps;
  const allDone = steps.every((s) => s.completed);
  const completedCount = steps.filter((s) => s.completed).length;
  const progress = (completedCount / steps.length) * 100;

  return (
    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-200 shadow-sm p-5 relative">
      {/* Dismiss button */}
      <button
        onClick={() => {
          if (allDone) {
            completeMutation.mutate();
          } else {
            setDismissed(true);
          }
        }}
        className="absolute top-3 right-3 text-slate-400 hover:text-slate-600 p-1"
        aria-label="Dismiss"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="flex items-start gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center flex-shrink-0">
          <Rocket className="h-5 w-5 text-blue-600" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {allDone ? 'You\'re all set!' : 'Get Started with CommTrack Pro'}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {allDone
              ? 'Your agency is fully configured. Start tracking commissions!'
              : `Complete these ${steps.length} steps to unlock the full power of your commission tracker.`}
          </p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-full bg-blue-100 rounded-full h-1.5 mb-4 overflow-hidden">
        <div
          className="h-full bg-blue-500 rounded-full transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Steps */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {steps.map((step) => (
          <button
            key={step.id}
            onClick={() => !step.completed && router.push(step.href)}
            className={`flex items-center gap-3 p-3 rounded-lg text-left transition-all ${
              step.completed
                ? 'bg-white/60 border border-emerald-100'
                : 'bg-white border border-slate-200 hover:border-blue-300 hover:shadow-sm cursor-pointer'
            }`}
          >
            {step.completed ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-500 flex-shrink-0" />
            ) : (
              <Circle className="h-5 w-5 text-slate-300 flex-shrink-0" />
            )}
            <span
              className={`text-sm font-medium ${
                step.completed ? 'text-emerald-700 line-through' : 'text-slate-700'
              }`}
            >
              {step.label}
            </span>
          </button>
        ))}
      </div>

      {/* All done CTA */}
      {allDone && (
        <div className="mt-4 flex justify-end">
          <Button
            size="sm"
            onClick={() => completeMutation.mutate()}
            disabled={completeMutation.isPending}
          >
            {completeMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
            ) : null}
            Dismiss Checklist
          </Button>
        </div>
      )}
    </div>
  );
}
