'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Save, Loader2 } from 'lucide-react';
import type { Producer, ProducerCreateData } from '@/lib/api';

interface ProducerFormProps {
  producer?: Producer | null;
  onSubmit: (data: ProducerCreateData) => void;
  isSubmitting?: boolean;
  submitLabel?: string;
}

export function ProducerForm({
  producer,
  onSubmit,
  isSubmitting = false,
  submitLabel = 'Save Producer',
}: ProducerFormProps) {
  const [name, setName] = useState(producer?.name ?? '');
  const [email, setEmail] = useState(producer?.email ?? '');
  const [npn, setNpn] = useState(producer?.npn ?? '');
  const [phone, setPhone] = useState(producer?.phone ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const newErrors: Record<string, string> = {};
    if (!name.trim()) newErrors.name = 'Name is required';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    onSubmit({
      name: name.trim(),
      email: email.trim() || undefined,
      npn: npn.trim() || undefined,
      phone: phone.trim() || undefined,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="producer-name">
          Name <span className="text-red-500">*</span>
        </Label>
        <Input
          id="producer-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. John Smith"
          className={errors.name ? 'border-red-400' : ''}
        />
        {errors.name && (
          <p className="text-red-500 text-sm">{errors.name}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="producer-email">Email</Label>
        <Input
          id="producer-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="john@agency.com"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="producer-npn">NPN</Label>
          <Input
            id="producer-npn"
            value={npn}
            onChange={(e) => setNpn(e.target.value)}
            placeholder="National Producer Number"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="producer-phone">Phone</Label>
          <Input
            id="producer-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="(555) 123-4567"
          />
        </div>
      </div>

      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? (
          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
        ) : (
          <Save className="h-4 w-4 mr-2" />
        )}
        {submitLabel}
      </Button>
    </form>
  );
}
