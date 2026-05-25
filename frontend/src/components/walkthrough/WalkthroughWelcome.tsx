'use client';

import React, { useEffect, useState } from 'react';
import { useUIStore } from '@/store/ui';
import { DollarSign, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function WalkthroughWelcome() {
  const { walkthroughShowWelcome, startWalkthrough, dismissWelcome, checkFirstVisit } = useUIStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    checkFirstVisit();
  }, [checkFirstVisit]);

  if (!mounted || !walkthroughShowWelcome) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
        onClick={dismissWelcome}
      />
      
      {/* Modal */}
      <div 
        className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden animate-tooltip-enter"
      >
        {/* Top gradient border */}
        <div className="h-2 w-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500" />
        
        <div className="p-8 text-center space-y-6">
          {/* Icon */}
          <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
            <div className="absolute inset-0 bg-blue-100 rounded-full animate-pulse-glow opacity-50" />
            <div className="relative z-10 w-16 h-16 bg-blue-600 rounded-full flex items-center justify-center shadow-lg text-white">
              <DollarSign className="w-8 h-8" />
            </div>
            <Sparkles className="absolute -top-1 -right-1 w-6 h-6 text-amber-400 animate-bounce" />
          </div>

          {/* Content */}
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-slate-900">
              Welcome to CommTrack Pro! 👋
            </h2>
            <p className="text-slate-500 text-sm leading-relaxed">
              We've prepared a quick interactive tour to show you how to upload statements, track policies, and find missing commissions.
            </p>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-3 pt-2">
            <Button 
              size="lg" 
              onClick={startWalkthrough}
              className="w-full relative overflow-hidden group bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md border-0"
            >
              <div className="absolute inset-0 bg-white/20 translate-x-[-100%] group-hover:animate-shimmer skew-x-[-20deg]" />
              <span className="relative z-10 font-semibold text-base">Start the Tour</span>
            </Button>
            <Button 
              variant="ghost" 
              size="lg"
              onClick={dismissWelcome}
              className="w-full text-slate-500 hover:text-slate-700 hover:bg-slate-50 font-medium"
            >
              Maybe Later
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
