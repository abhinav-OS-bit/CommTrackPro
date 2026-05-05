'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/client';
import { createOnboarding } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Eye, EyeOff, Loader2 } from 'lucide-react';

const signupSchema = z
  .object({
    agencyName: z.string().min(2, 'Agency name must be at least 2 characters'),
    userName: z.string().min(2, 'Your name must be at least 2 characters'),
    email: z.string().email('Please enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type SignupForm = z.infer<typeof signupSchema>;

export default function SignupPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupForm>({ resolver: zodResolver(signupSchema) });

  const onSubmit = async (data: SignupForm) => {
    setAuthError(null);
    const supabase = createClient();

    // Step 1: Sign up with Supabase Auth
    const { data: authData, error: signUpError } =
      await supabase.auth.signUp({
        email: data.email,
        password: data.password,
      });

    if (signUpError) {
      setAuthError(signUpError.message);
      return;
    }

    if (!authData.session) {
      // Email confirmation required
      setAuthError(
        'Please check your email to confirm your account before signing in.'
      );
      return;
    }

    // Step 2: Create Agency + User in database via backend API
    try {
      await createOnboarding({
        agencyName: data.agencyName,
        userName: data.userName,
      });
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Failed to set up your account.'
      );
      return;
    }

    router.push('/dashboard');
    router.refresh();
  };

  const inputClass =
    'bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-blue-500 focus:ring-blue-500/20';

  return (
    <>
      <h2 className="text-xl font-semibold text-white mb-1">
        Start your free trial
      </h2>
      <p className="text-slate-400 text-sm mb-6">
        14 days free. No credit card required.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="agencyName" className="text-slate-300 text-sm">
              Agency name
            </Label>
            <Input
              id="agencyName"
              placeholder="Smith Insurance"
              className={inputClass}
              {...register('agencyName')}
            />
            {errors.agencyName && (
              <p className="text-red-400 text-xs">{errors.agencyName.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="userName" className="text-slate-300 text-sm">
              Your full name
            </Label>
            <Input
              id="userName"
              placeholder="Jane Smith"
              className={inputClass}
              {...register('userName')}
            />
            {errors.userName && (
              <p className="text-red-400 text-xs">{errors.userName.message}</p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="signup-email" className="text-slate-300 text-sm">
            Email address
          </Label>
          <Input
            id="signup-email"
            type="email"
            autoComplete="email"
            placeholder="you@agency.com"
            className={inputClass}
            {...register('email')}
          />
          {errors.email && (
            <p className="text-red-400 text-xs">{errors.email.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="signup-password" className="text-slate-300 text-sm">
            Password
          </Label>
          <div className="relative">
            <Input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Min. 8 characters"
              className={`${inputClass} pr-10`}
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-300"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="text-red-400 text-xs">{errors.password.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirmPassword" className="text-slate-300 text-sm">
            Confirm password
          </Label>
          <div className="relative">
            <Input
              id="confirmPassword"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="••••••••"
              className={`${inputClass} pr-10`}
              {...register('confirmPassword')}
            />
            <button
              type="button"
              onClick={() => setShowConfirm(!showConfirm)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-300"
            >
              {showConfirm ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className="text-red-400 text-xs">
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        {authError && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
            <p className="text-red-400 text-sm">{authError}</p>
          </div>
        )}

        <Button
          type="submit"
          id="signup-submit-btn"
          disabled={isSubmitting}
          className="w-full bg-blue-600 hover:bg-blue-500 text-white font-medium h-10"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Creating account…
            </>
          ) : (
            'Start 14-Day Free Trial'
          )}
        </Button>

        <p className="text-center text-slate-500 text-xs">
          By signing up you agree to our Terms of Service and Privacy Policy.
        </p>
      </form>

      <p className="text-center text-slate-400 text-sm mt-6">
        Already have an account?{' '}
        <Link
          href="/login"
          className="text-blue-400 hover:text-blue-300 font-medium transition-colors"
        >
          Sign in
        </Link>
      </p>
    </>
  );
}
