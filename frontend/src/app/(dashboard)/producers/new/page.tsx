'use client';

import { useRouter } from 'next/navigation';
import { ProducerForm } from '@/components/producers/ProducerForm';
import { useCreateProducer } from '@/hooks/useProducers';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import type { ProducerCreateData } from '@/lib/api';

export default function NewProducerPage() {
  const router = useRouter();
  const createMutation = useCreateProducer();

  function handleSubmit(data: ProducerCreateData) {
    createMutation.mutate(data, {
      onSuccess: (created) => {
        toast.success(`Producer "${created.name}" created`);
        router.push(`/producers/${created.id}`);
      },
      onError: (err: any) => {
        if (err.status === 403 && err.upgradeUrl) {
          toast.error('Producer limit reached. Upgrade your plan to add more.');
        } else {
          toast.error(err.message || 'Failed to create producer');
        }
      },
    });
  }

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/producers">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Add Producer</h1>
          <p className="text-slate-500 mt-0.5">
            Create a new producer to start splitting commissions
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <ProducerForm
          onSubmit={handleSubmit}
          isSubmitting={createMutation.isPending}
          submitLabel="Create Producer"
        />
      </div>
    </div>
  );
}
