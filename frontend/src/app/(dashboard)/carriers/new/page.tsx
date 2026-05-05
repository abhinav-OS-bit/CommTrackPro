'use client';

import { useRouter } from 'next/navigation';
import { CarrierForm, CarrierFormData } from '@/components/carriers/CarrierForm';
import { useCreateCarrier, useCreateSchedule } from '@/hooks/useCarriers';
import { toast } from 'sonner';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NewCarrierPage() {
  const router = useRouter();
  const createCarrier = useCreateCarrier();
  const createSchedule = useCreateSchedule();

  const handleSubmit = async (data: CarrierFormData) => {
    try {
      const carrier = await createCarrier.mutateAsync({
        name: data.name,
        naic: data.naic || undefined,
        lineOfBusiness: data.lineOfBusiness,
        paymentFrequency: data.paymentFrequency,
        contactName: data.contactName || undefined,
        contactEmail: data.contactEmail || undefined,
        contactPhone: data.contactPhone || undefined,
        portalUrl: data.portalUrl || undefined,
        notes: data.notes || undefined,
      });

      // Create schedule rows
      for (const row of data.schedules) {
        if (row.productType.trim() && row.rateValue) {
          await createSchedule.mutateAsync({
            carrierId: carrier.id,
            data: {
              productType: row.productType.trim(),
              policyYear: row.policyYear,
              rateType: row.rateType,
              rateValue: Number(row.rateValue),
              notes: row.notes || undefined,
            },
          });
        }
      }

      toast.success('Carrier added successfully');
      router.push('/carriers');
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to create carrier');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push('/carriers')}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-2xl font-bold text-slate-900">Add New Carrier</h1>
      </div>

      <CarrierForm
        onSubmit={handleSubmit}
        isSubmitting={createCarrier.isPending || createSchedule.isPending}
        submitLabel="Create Carrier"
      />
    </div>
  );
}
