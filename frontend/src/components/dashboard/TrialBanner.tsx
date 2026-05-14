'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useUser } from '@/hooks/useUser';

export function TrialBanner() {
  const { data: user } = useUser();
  const trialEndsAt = user?.trialEndsAt;
  const planTier = user?.planTier;
  const [trialDaysLeft, setTrialDaysLeft] = useState<number | null>(null);

  useEffect(() => {
    if (planTier === 'TRIAL' && trialEndsAt) {
      const diff = new Date(trialEndsAt).getTime() - Date.now();
      const days = Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
      setTrialDaysLeft(days);
    }
  }, [trialEndsAt]);

  if (trialDaysLeft === null || trialDaysLeft > 5) {
    return null;
  }

  return (
    <div className="bg-gradient-to-r from-amber-500 to-orange-500 text-white text-sm text-center py-2 px-4 flex items-center justify-center gap-2">
      <span>
        {trialDaysLeft === 0
          ? '⚠️ Your trial has expired.'
          : `⏳ ${trialDaysLeft} day${trialDaysLeft !== 1 ? 's' : ''} left in your trial.`}
      </span>
      <Link
        href="/settings"
        className="underline font-semibold hover:text-white/90"
      >
        Upgrade →
      </Link>
    </div>
  );
}
