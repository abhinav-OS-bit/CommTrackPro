'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useUser, useCreateOnboarding } from '@/hooks/useUser';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Rocket } from 'lucide-react';
import { toast } from 'sonner';
import { useEffect } from 'react';
import QueryProvider from '@/components/providers/QueryProvider';

const onboardingSchema = z.object({
  agencyName: z.string().min(2, 'Agency name must be at least 2 characters'),
  userName: z.string().min(2, 'Your name must be at least 2 characters'),
});

type OnboardingForm = z.infer<typeof onboardingSchema>;

function OnboardingFormContent() {
  const router = useRouter();
  const { data: user, isLoading: isUserLoading } = useUser();
  const createOnboardingMutation = useCreateOnboarding();
  const [error, setError] = useState<string | null>(null);

  // If user already exists, skip onboarding and go to dashboard
  useEffect(() => {
    if (user) {
      router.push('/dashboard');
    }
  }, [user, router]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<OnboardingForm>({
    resolver: zodResolver(onboardingSchema),
  });

  const onSubmit = async (data: OnboardingForm) => {
    setError(null);
    try {
      await createOnboardingMutation.mutateAsync(data);
      toast.success('Account set up successfully!');
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to set up account';
      setError(message);
      toast.error(message);
    }
  };

  if (isUserLoading || user) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-slate-900 border-slate-800 text-white">
        <CardHeader className="space-y-1">
          <div className="flex items-center gap-2 mb-2">
            <div className="p-2 bg-blue-600 rounded-lg">
              <Rocket className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-xl tracking-tight">CommiFlow</span>
          </div>
          <CardTitle className="text-2xl font-bold">Complete your setup</CardTitle>
          <CardDescription className="text-slate-400">
            It looks like your account isn't fully set up yet. Please provide these details to continue.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit(onSubmit)}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="agencyName" className="text-slate-300">Agency Name</Label>
              <Input
                id="agencyName"
                placeholder="e.g. Acme Insurance Agency"
                className="bg-slate-800 border-slate-700 text-white placeholder:text-slate-500"
                {...register('agencyName')}
              />
              {errors.agencyName && (
                <p className="text-red-400 text-xs">{errors.agencyName.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="userName" className="text-slate-300">Your Full Name</Label>
              <Input
                id="userName"
                placeholder="e.g. John Doe"
                className="bg-slate-800 border-slate-700 text-white placeholder:text-slate-500"
                {...register('userName')}
              />
              {errors.userName && (
                <p className="text-red-400 text-xs">{errors.userName.message}</p>
              )}
            </div>
            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-md text-red-400 text-sm">
                {error}
              </div>
            )}
          </CardContent>
          <CardFooter>
            <Button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-500 text-white py-6 text-lg font-semibold"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Setting up...
                </>
              ) : (
                'Finalize Setup'
              )}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <QueryProvider>
      <OnboardingFormContent />
    </QueryProvider>
  );
}
