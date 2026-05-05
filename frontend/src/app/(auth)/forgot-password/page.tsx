'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CheckCircle2, Loader2 } from 'lucide-react';

const forgotSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
});

type ForgotForm = z.infer<typeof forgotSchema>;

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotForm>({ resolver: zodResolver(forgotSchema) });

  const onSubmit = async (data: ForgotForm) => {
    const supabase = createClient();
    await supabase.auth.resetPasswordForEmail(data.email, {
      redirectTo: `${window.location.origin}/api/auth/callback`,
    });
    setSent(true);
  };

  if (sent) {
    return (
      <div className="flex flex-col items-center text-center gap-3 py-4">
        <div className="flex items-center justify-center w-12 h-12 bg-green-500/20 rounded-full">
          <CheckCircle2 className="w-6 h-6 text-green-400" />
        </div>
        <h2 className="text-lg font-semibold text-white">Check your email</h2>
        <p className="text-slate-400 text-sm">
          We sent a password reset link to your email address. It may take a
          minute to arrive.
        </p>
        <Link
          href="/login"
          className="text-blue-400 hover:text-blue-300 text-sm mt-2 transition-colors"
        >
          ← Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <>
      <h2 className="text-xl font-semibold text-white mb-1">Reset password</h2>
      <p className="text-slate-400 text-sm mb-6">
        Enter your email and we&apos;ll send you a reset link.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="reset-email" className="text-slate-300 text-sm">
            Email address
          </Label>
          <Input
            id="reset-email"
            type="email"
            autoComplete="email"
            placeholder="you@agency.com"
            className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-blue-500"
            {...register('email')}
          />
          {errors.email && (
            <p className="text-red-400 text-xs">{errors.email.message}</p>
          )}
        </div>

        <Button
          type="submit"
          id="reset-submit-btn"
          disabled={isSubmitting}
          className="w-full bg-blue-600 hover:bg-blue-500 text-white font-medium h-10"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Sending…
            </>
          ) : (
            'Send Reset Link'
          )}
        </Button>
      </form>

      <p className="text-center mt-6">
        <Link
          href="/login"
          className="text-slate-400 hover:text-slate-300 text-sm transition-colors"
        >
          ← Back to sign in
        </Link>
      </p>
    </>
  );
}
