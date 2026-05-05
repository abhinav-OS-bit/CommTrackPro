'use client';

import { useEffect, useState } from 'react';
import { useStatement } from '@/hooks/useStatements';
import { CheckCircle2, Circle, Loader2, AlertCircle } from 'lucide-react';
import type { Statement } from '@/lib/api';

interface ParseProgressProps {
  statementId: string;
  onComplete: (statement: Statement) => void;
  onError: (message: string) => void;
}

const STEPS = [
  { key: 'uploaded', label: 'File uploaded securely' },
  { key: 'parsing', label: 'Parsing document with AI...' },
  { key: 'matching', label: 'Matching to your policies...' },
  { key: 'checking', label: 'Checking for missing payments...' },
];

export function ParseProgress({ statementId, onComplete, onError }: ParseProgressProps) {
  const [activeStep, setActiveStep] = useState(1);
  const { data: statement } = useStatement(statementId, { refetchInterval: 2000 });

  useEffect(() => {
    if (!statement) return;

    if (statement.parseStatus === 'PROCESSING') {
      setActiveStep(1);
      // Simulate stepping through stages for UX
      const t1 = setTimeout(() => setActiveStep(2), 5000);
      return () => clearTimeout(t1);
    }

    if (statement.parseStatus === 'NEEDS_REVIEW') {
      setActiveStep(4);
      // Small delay to let animation finish then call onComplete
      const t = setTimeout(() => onComplete(statement), 800);
      return () => clearTimeout(t);
    }

    if (statement.parseStatus === 'FAILED') {
      onError(statement.parseError ?? 'An unknown error occurred during parsing.');
    }
  }, [statement, onComplete, onError]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] gap-8 py-12">
      {/* Animated pulse ring */}
      <div className="relative">
        <div className="absolute inset-0 rounded-full bg-blue-400/20 animate-ping" />
        <div className="relative flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600">
          <Loader2 className="w-10 h-10 text-white animate-spin" />
        </div>
      </div>

      <div className="text-center">
        <h2 className="text-xl font-bold text-slate-800">AI is reading your statement...</h2>
        <p className="text-sm text-slate-500 mt-2">This usually takes 15–30 seconds</p>
      </div>

      {/* Step checklist */}
      <div className="flex flex-col gap-3 w-full max-w-sm">
        {STEPS.map((step, idx) => {
          const isComplete = idx < activeStep;
          const isActive = idx === activeStep;
          const isPending = idx > activeStep;

          return (
            <div key={step.key} className="flex items-center gap-3">
              {isComplete ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
              ) : isActive ? (
                <Loader2 className="w-5 h-5 text-blue-500 animate-spin shrink-0" />
              ) : (
                <Circle className="w-5 h-5 text-slate-300 shrink-0" />
              )}
              <span
                className={
                  isComplete
                    ? 'text-sm text-slate-600'
                    : isActive
                    ? 'text-sm text-slate-800 font-medium'
                    : 'text-sm text-slate-400'
                }
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
