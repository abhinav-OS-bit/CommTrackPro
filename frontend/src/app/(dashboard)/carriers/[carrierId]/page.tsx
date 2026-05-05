'use client';

import { useRouter, useParams } from 'next/navigation';
import { CarrierForm, CarrierFormData } from '@/components/carriers/CarrierForm';
import {
  useCarrier,
  useUpdateCarrier,
  useArchiveCarrier,
  useCreateSchedule,
  useDeleteSchedule,
} from '@/hooks/useCarriers';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { useState } from 'react';
import { ArrowLeft, Archive } from 'lucide-react';
import type { ScheduleRow } from '@/components/carriers/ScheduleBuilder';

export default function EditCarrierPage() {
  const params = useParams();
  const carrierId = params.carrierId as string;
  const router = useRouter();

  const { data: carrier, isLoading } = useCarrier(carrierId);
  const updateCarrier = useUpdateCarrier();
  const archiveCarrier = useArchiveCarrier();
  const createSchedule = useCreateSchedule();
  const deleteSchedule = useDeleteSchedule();

  const [archiveOpen, setArchiveOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="bg-white rounded-xl border p-6 space-y-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
    );
  }

  if (!carrier) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <p className="text-slate-500">Carrier not found.</p>
      </div>
    );
  }

  const initialData: Partial<CarrierFormData> = {
    name: carrier.name,
    naic: carrier.naic ?? '',
    lineOfBusiness: carrier.lineOfBusiness,
    paymentFrequency: carrier.paymentFrequency,
    contactName: carrier.contactName ?? '',
    contactEmail: carrier.contactEmail ?? '',
    contactPhone: carrier.contactPhone ?? '',
    portalUrl: carrier.portalUrl ?? '',
    notes: carrier.notes ?? '',
    schedules: carrier.schedules.map((s) => ({
      id: s.id,
      productType: s.productType,
      policyYear: s.policyYear,
      rateType: s.rateType,
      rateValue: String(s.rateValue),
      notes: s.notes ?? '',
    })),
  };

  const handleSubmit = async (data: CarrierFormData) => {
    try {
      // Update carrier info
      await updateCarrier.mutateAsync({
        id: carrierId,
        data: {
          name: data.name,
          naic: data.naic || undefined,
          lineOfBusiness: data.lineOfBusiness,
          paymentFrequency: data.paymentFrequency,
          contactName: data.contactName || undefined,
          contactEmail: data.contactEmail || undefined,
          contactPhone: data.contactPhone || undefined,
          portalUrl: data.portalUrl || undefined,
          notes: data.notes || undefined,
        },
      });

      // Sync schedule rows:
      // 1) Delete removed rows (rows with an id that are no longer in the list)
      const existingIds = new Set(data.schedules.filter((s) => s.id).map((s) => s.id!));
      for (const existing of carrier.schedules) {
        if (!existingIds.has(existing.id)) {
          await deleteSchedule.mutateAsync({
            carrierId,
            scheduleId: existing.id,
          });
        }
      }

      // 2) Add new rows (rows without an id)
      for (const row of data.schedules) {
        if (!row.id && row.productType.trim() && row.rateValue) {
          await createSchedule.mutateAsync({
            carrierId,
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

      toast.success('Carrier updated successfully');
      router.push('/carriers');
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to update carrier');
    }
  };

  const handleArchive = async () => {
    try {
      await archiveCarrier.mutateAsync(carrierId);
      toast.success('Carrier archived');
      setArchiveOpen(false);
      router.push('/carriers');
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to archive carrier');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.push('/carriers')}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-2xl font-bold text-slate-900">{carrier.name}</h1>
          {carrier.isArchived && (
            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-500 border border-slate-200">
              Archived
            </span>
          )}
        </div>
      </div>

      <CarrierForm
        initialData={initialData}
        onSubmit={handleSubmit}
        isSubmitting={updateCarrier.isPending}
        submitLabel="Save Changes"
      />

      {!carrier.isArchived && (
        <div className="bg-white rounded-xl border border-red-200 shadow-sm p-6">
          <h3 className="text-base font-semibold text-red-700 mb-2">
            Danger Zone
          </h3>
          <p className="text-sm text-slate-500 mb-4">
            Archiving this carrier will remove it from active lists. Historical
            data will be preserved.
          </p>
          <Button
            variant="destructive"
            onClick={() => setArchiveOpen(true)}
          >
            <Archive className="mr-2 h-4 w-4" /> Archive Carrier
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title="Archive Carrier"
        description={`Are you sure you want to archive "${carrier.name}"? The carrier will no longer appear in active lists, but all historical data will be preserved.`}
        confirmLabel="Archive"
        confirmVariant="destructive"
        onConfirm={handleArchive}
        isLoading={archiveCarrier.isPending}
      />
    </div>
  );
}
