'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/client';
import { createOnboarding, clearAuthCache } from '@/lib/api';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import * as DialogPrimitive from '@radix-ui/react-dialog';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const signupSchema = z
  .object({
    agencyName: z.string().min(2, 'Agency name must be at least 2 characters'),
    userName: z.string().min(2, 'Your name must be at least 2 characters'),
    email: z.string().email('Please enter a valid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type LoginForm = z.infer<typeof loginSchema>;
type SignupForm = z.infer<typeof signupSchema>;

import { useUIStore } from '@/store/ui';

export default function AuthModal() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { authModalOpen, authModalView, closeAuthModal, openAuthModal } = useUIStore();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const authParam = searchParams.get('auth');
    if (authParam === 'login' || authParam === 'signup') {
      openAuthModal(authParam);
      // Remove the ?auth= param from the URL so it doesn't re-trigger on subsequent navigations
      const url = new URL(window.location.href);
      url.searchParams.delete('auth');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  }, [searchParams, openAuthModal]);

  // Forms
  const loginForm = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });
  const signupForm = useForm<SignupForm>({ resolver: zodResolver(signupSchema) });

  const isSubmitting = authModalView === 'login' ? loginForm.formState.isSubmitting : signupForm.formState.isSubmitting;

  // Handle switching views
  const switchView = (newView: 'login' | 'signup') => {
    openAuthModal(newView);
    setAuthError(null);

    loginForm.reset();
    signupForm.reset();
    setShowPassword(false);
    setShowConfirm(false);
  };

  const onLogin = async (data: LoginForm) => {
    setAuthError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    });

    if (error) {
      setAuthError('Invalid email or password. Please try again.');
      return;
    }

    clearAuthCache();
    closeAuthModal();
    router.push('/dashboard');
    router.refresh();
  };

  const onSignup = async (data: SignupForm) => {
    setAuthError(null);
    const supabase = createClient();

    // Step 1: Sign up with Supabase Auth
    const { data: authData, error: signUpError } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: {
          agencyName: data.agencyName,
          userName: data.userName,
        },
        emailRedirectTo: `${window.location.origin}/api/auth/callback`,
      },
    });

    if (signUpError) {
      setAuthError(signUpError.message);
      return;
    }

    if (!authData.session) {
      setAuthError('Please check your email to confirm your account before signing in.');
      return;
    }

    // Step 2: Create Agency + User in database via backend API
    try {
      await createOnboarding({
        agencyName: data.agencyName,
        userName: data.userName,
      });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to set up your account.');
      return;
    }

    clearAuthCache();
    closeAuthModal();
    router.push('/dashboard');
    router.refresh();
  };

  const inputClass = "w-full bg-[#0a0e18]/80 border border-white/[0.08] rounded-xl px-4 py-3 text-white placeholder-[#424754] focus:outline-none focus:border-[#3b82f6] transition-colors";
  const labelClass = "block text-xs font-medium text-[#8c909f] mb-1.5 uppercase tracking-wider";

  return (
    <Dialog open={authModalOpen} onOpenChange={closeAuthModal}>
      <DialogContent className="sm:max-w-md bg-[#0f131d] border border-white/[0.08] p-0 overflow-hidden shadow-2xl rounded-2xl">
        <DialogTitle className="sr-only">{authModalView === 'login' ? 'Sign In' : 'Sign Up'}</DialogTitle>

        <div className="p-8">
          {/* Header */}
          <div className="flex flex-col items-center mb-8">
            <div className="flex items-center justify-center w-12 h-12 bg-gradient-to-br from-[#3b82f6] to-[#8b5cf6] rounded-xl mb-4 shadow-lg">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6 text-white">
                <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-white tracking-tight">
              {authModalView === 'login' ? 'Welcome back' : 'Start your free trial'}
            </h2>
            <p className="text-[#8c909f] text-sm mt-1">
              {authModalView === 'login' ? 'Sign in to your account' : '14 days free. No credit card required.'}
            </p>
          </div>

          {/* Form */}
          {authModalView === 'login' ? (
            <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4">
              <div>
                <label htmlFor="login-email" className={labelClass}>Email address</label>
                <input id="login-email" type="email" placeholder="you@agency.com" className={inputClass} {...loginForm.register('email')} />
                {loginForm.formState.errors.email && <p className="text-red-400 text-xs mt-1">{loginForm.formState.errors.email.message}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className={labelClass}>Password</label>
                  <button type="button" onClick={() => { closeAuthModal(); router.push('/forgot-password'); }} className="text-[#3b82f6] hover:text-[#adc6ff] text-xs transition-colors mb-1.5">Forgot password?</button>
                </div>
                <div className="relative">
                  <input id="login-password" type={showPassword ? 'text' : 'password'} placeholder="••••••••" className={`${inputClass} pr-10`} {...loginForm.register('password')} />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8c909f] hover:text-white transition-colors">
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {loginForm.formState.errors.password && <p className="text-red-400 text-xs mt-1">{loginForm.formState.errors.password.message}</p>}
              </div>

              {authError && (
                <div className="bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                  <p className="text-red-400 text-sm">{authError}</p>
                </div>
              )}

              <button type="submit" disabled={isSubmitting} className="w-full cta-button text-white font-semibold py-3 rounded-xl flex justify-center items-center h-12">
                {isSubmitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Signing in…</> : 'Sign In'}
              </button>
            </form>
          ) : (
            <form onSubmit={signupForm.handleSubmit(onSignup)} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="agencyName" className={labelClass}>Agency name</label>
                  <input id="agencyName" placeholder="Smith Insurance" className={inputClass} {...signupForm.register('agencyName')} />
                  {signupForm.formState.errors.agencyName && <p className="text-red-400 text-xs mt-1">{signupForm.formState.errors.agencyName.message}</p>}
                </div>
                <div>
                  <label htmlFor="userName" className={labelClass}>Your name</label>
                  <input id="userName" placeholder="Jane Smith" className={inputClass} {...signupForm.register('userName')} />
                  {signupForm.formState.errors.userName && <p className="text-red-400 text-xs mt-1">{signupForm.formState.errors.userName.message}</p>}
                </div>
              </div>

              <div>
                <label htmlFor="signup-email" className={labelClass}>Email address</label>
                <input id="signup-email" type="email" placeholder="you@agency.com" className={inputClass} {...signupForm.register('email')} />
                {signupForm.formState.errors.email && <p className="text-red-400 text-xs mt-1">{signupForm.formState.errors.email.message}</p>}
              </div>

              <div>
                <label htmlFor="signup-password" className={labelClass}>Password</label>
                <div className="relative">
                  <input id="signup-password" type={showPassword ? 'text' : 'password'} placeholder="Min. 8 characters" className={`${inputClass} pr-10`} {...signupForm.register('password')} />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8c909f] hover:text-white transition-colors">
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {signupForm.formState.errors.password && <p className="text-red-400 text-xs mt-1">{signupForm.formState.errors.password.message}</p>}
              </div>

              <div>
                <label htmlFor="confirmPassword" className={labelClass}>Confirm password</label>
                <div className="relative">
                  <input id="confirmPassword" type={showConfirm ? 'text' : 'password'} placeholder="••••••••" className={`${inputClass} pr-10`} {...signupForm.register('confirmPassword')} />
                  <button type="button" onClick={() => setShowConfirm(!showConfirm)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8c909f] hover:text-white transition-colors">
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {signupForm.formState.errors.confirmPassword && <p className="text-red-400 text-xs mt-1">{signupForm.formState.errors.confirmPassword.message}</p>}
              </div>

              {authError && (
                <div className="bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                  <p className="text-red-400 text-sm">{authError}</p>
                </div>
              )}

              <button type="submit" disabled={isSubmitting} className="w-full cta-button text-white font-semibold py-3 rounded-xl flex justify-center items-center h-12">
                {isSubmitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Creating account…</> : 'Start 14-Day Free Trial'}
              </button>
              <p className="text-center text-[#8c909f] text-[10px]">
                By signing up you agree to our Terms of Service and Privacy Policy.
              </p>
            </form>
          )}

          {/* Toggle View */}
          <p className="text-center text-[#8c909f] text-sm mt-6">
            {authModalView === 'login' ? "No account? " : "Already have an account? "}
            <button
              type="button"
              onClick={() => switchView(authModalView === 'login' ? 'signup' : 'login')}
              className="text-[#3b82f6] hover:text-[#adc6ff] font-medium transition-colors"
            >
              {authModalView === 'login' ? 'Start free trial' : 'Sign in'}
            </button>
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
