'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useUIStore } from '@/store/ui';
import { WALKTHROUGH_STEPS } from './walkthrough-steps';
import { Button } from '@/components/ui/button';
import { ChevronRight, ChevronLeft, X } from 'lucide-react';

export function WalkthroughOverlay() {
  const router = useRouter();
  const pathname = usePathname();
  const { walkthroughActive, walkthroughStep, nextStep, prevStep, endWalkthrough, setTransitioning } = useUIStore();
  
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [mounted, setMounted] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);

  const currentStepData = WALKTHROUGH_STEPS[walkthroughStep];

  useEffect(() => {
    setMounted(true);
  }, []);

  const updateTargetRect = useCallback(() => {
    if (!walkthroughActive || !currentStepData) return;
    
    const el = document.querySelector(`[data-tour="${currentStepData.target}"]`);
    if (el) {
      const rect = el.getBoundingClientRect();
      setTargetRect(rect);
      
      // Auto-scroll if not in view
      const isInViewport = 
        rect.top >= 0 &&
        rect.left >= 0 &&
        rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
        rect.right <= (window.innerWidth || document.documentElement.clientWidth);
        
      if (!isInViewport) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } else {
      setTargetRect(null);
    }
  }, [currentStepData, walkthroughActive]);

  useEffect(() => {
    if (!walkthroughActive || !currentStepData) return;

    // Check if we need to navigate
    if (pathname !== currentStepData.page) {
      setIsNavigating(true);
      setTransitioning(true);
      setTargetRect(null); // Hide tooltip during nav
      router.push(currentStepData.page);
      return;
    }

    // On same page, or just arrived on the correct page
    setIsNavigating(false);
    
    // Give it a small delay for components to mount/render
    const timer = setTimeout(() => {
      setTransitioning(false);
      updateTargetRect();
    }, 500);

    // Retry finding the target element a few times in case it renders late
    const retryTimers: NodeJS.Timeout[] = [];
    for (let i = 1; i <= 3; i++) {
      retryTimers.push(setTimeout(() => {
        updateTargetRect();
      }, 500 + i * 500));
    }
    
    return () => {
      clearTimeout(timer);
      retryTimers.forEach(clearTimeout);
    };
  }, [currentStepData, pathname, walkthroughActive, router, setTransitioning, updateTargetRect]);

  // Update position on window resize
  useEffect(() => {
    window.addEventListener('resize', updateTargetRect);
    window.addEventListener('scroll', updateTargetRect, true);
    return () => {
      window.removeEventListener('resize', updateTargetRect);
      window.removeEventListener('scroll', updateTargetRect, true);
    };
  }, [updateTargetRect]);

  // Keyboard navigation
  useEffect(() => {
    if (!walkthroughActive || isNavigating) return;
    
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        if (walkthroughStep < WALKTHROUGH_STEPS.length - 1) nextStep();
        else endWalkthrough();
      } else if (e.key === 'ArrowLeft') {
        if (walkthroughStep > 0) prevStep();
      } else if (e.key === 'Escape') {
        endWalkthrough();
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [walkthroughActive, isNavigating, walkthroughStep, nextStep, prevStep, endWalkthrough]);

  if (!mounted || !walkthroughActive || !currentStepData) return null;

  // Calculate Tooltip Position
  const getTooltipStyle = (): React.CSSProperties => {
    const tooltipWidth = 320;
    const tooltipHeight = 200; // estimated max height

    // If no target found, center the tooltip on screen so the user can still navigate
    if (!targetRect) {
      return {
        top: `${(window.innerHeight - tooltipHeight) / 2}px`,
        left: `${(window.innerWidth - tooltipWidth) / 2}px`,
        width: `${tooltipWidth}px`,
      };
    }
    
    const padding = 16;
    
    let top = 0;
    let left = 0;
    
    const spaceRight = window.innerWidth - targetRect.right;
    const spaceLeft = targetRect.left;
    const spaceBottom = window.innerHeight - targetRect.bottom;
    const spaceTop = targetRect.top;
    
    const pref = currentStepData.placement || 'auto';
    
    if (pref === 'right' || (pref === 'auto' && spaceRight > tooltipWidth + padding)) {
      left = targetRect.right + padding;
      top = targetRect.top + (targetRect.height / 2) - (tooltipHeight / 2);
    } else if (pref === 'left' || (pref === 'auto' && spaceLeft > tooltipWidth + padding)) {
      left = targetRect.left - tooltipWidth - padding;
      top = targetRect.top + (targetRect.height / 2) - (tooltipHeight / 2);
    } else if (pref === 'bottom' || (pref === 'auto' && spaceBottom > tooltipHeight + padding)) {
      left = targetRect.left + (targetRect.width / 2) - (tooltipWidth / 2);
      top = targetRect.bottom + padding;
    } else {
      // top
      left = targetRect.left + (targetRect.width / 2) - (tooltipWidth / 2);
      top = targetRect.top - tooltipHeight - padding;
    }
    
    // Bounds checking
    left = Math.max(16, Math.min(left, window.innerWidth - tooltipWidth - 16));
    top = Math.max(16, Math.min(top, window.innerHeight - tooltipHeight - 16));

    return {
      top: `${top}px`,
      left: `${left}px`,
      width: `${tooltipWidth}px`,
    };
  };

  const pad = 10; // Spotlight padding

  return (
    <>
      {/* SVG Mask Overlay */}
      <svg 
        className="fixed inset-0 w-full h-full z-[100] pointer-events-auto" 
        style={{ opacity: isNavigating ? 1 : 1, transition: 'opacity 0.3s' }}
        onClick={(e) => {
          e.stopPropagation();
          // endWalkthrough(); // Optional: close on click outside
        }}
      >
        <defs>
          <mask id="spotlight-mask">
            <rect width="100%" height="100%" fill="white" />
            {targetRect && !isNavigating && (
              <rect 
                x={targetRect.left - pad} 
                y={targetRect.top - pad} 
                width={targetRect.width + pad * 2} 
                height={targetRect.height + pad * 2} 
                rx="8" 
                fill="black"
                style={{ transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)' }}
              />
            )}
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="rgba(15, 23, 42, 0.65)" mask="url(#spotlight-mask)" />
      </svg>

      {/* Spotlight Ring */}
      {targetRect && !isNavigating && (
        <div 
          className="fixed z-[101] rounded-xl pointer-events-none animate-spotlight-pulse"
          style={{
             top: targetRect.top - pad,
             left: targetRect.left - pad,
             width: targetRect.width + pad * 2,
             height: targetRect.height + pad * 2,
             border: '2px solid rgba(59, 130, 246, 0.8)',
             transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)'
          }}
        />
      )}

      {/* Tooltip Card */}
      {!isNavigating && (
        <div 
          className="fixed z-[102] bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-blue-500/20 overflow-hidden animate-tooltip-enter"
          style={getTooltipStyle()}
        >
          {/* Progress bar */}
          <div className="h-1.5 w-full bg-slate-100">
            <div 
              className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500"
              style={{ width: `${((walkthroughStep + 1) / WALKTHROUGH_STEPS.length) * 100}%` }}
            />
          </div>
          
          <div className="p-5">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600">
                  <currentStepData.icon className="w-4 h-4" />
                </div>
                <h3 className="font-semibold text-slate-900">{currentStepData.title}</h3>
              </div>
              <button 
                onClick={endWalkthrough}
                className="text-slate-400 hover:text-slate-600 p-1"
                aria-label="Close tour"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              {currentStepData.description}
            </p>
            
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">
                Step {walkthroughStep + 1} of {WALKTHROUGH_STEPS.length}
              </span>
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={prevStep}
                  disabled={walkthroughStep === 0}
                  className="px-2"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button 
                  size="sm"
                  onClick={() => {
                    if (walkthroughStep < WALKTHROUGH_STEPS.length - 1) nextStep();
                    else endWalkthrough();
                  }}
                  className="px-3"
                >
                  {walkthroughStep < WALKTHROUGH_STEPS.length - 1 ? (
                    <>Next <ChevronRight className="w-4 h-4 ml-1" /></>
                  ) : (
                    'Finish'
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
