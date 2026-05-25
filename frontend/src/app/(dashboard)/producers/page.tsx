'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { useProducers } from '@/hooks/useProducers';
import type { Producer } from '@/lib/api';
import {
  Users,
  Plus,
  ExternalLink,
  AlertTriangle,
  UserCheck,
  UserX,
} from 'lucide-react';

function formatCurrency(value: number): string {
  return '$' + value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function ProducersPage() {
  const { data: producers, isLoading } = useProducers();

  const activeProducers = (producers ?? []).filter((p) => p.isActive);
  const inactiveProducers = (producers ?? []).filter((p) => !p.isActive);

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Producers</h1>
          <p className="text-slate-500 mt-1">
            Manage producers and configure commission split rules
          </p>
        </div>
        <Link href="/producers/new">
          <Button data-tour="producers-add-btn">
            <Plus className="h-4 w-4 mr-2" />
            Add Producer
          </Button>
        </Link>
      </div>

      {/* Table */}
      <div data-tour="producers-table" className="border border-slate-200 rounded-xl bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200">
                <th className="px-4 py-3 text-left font-semibold text-slate-600">
                  Name
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600">
                  NPN
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600">
                  Email
                </th>
                <th className="px-4 py-3 text-right font-semibold text-slate-600">
                  Active Policies
                </th>
                <th className="px-4 py-3 text-right font-semibold text-slate-600">
                  This Month
                </th>
                <th className="px-4 py-3 text-right font-semibold text-slate-600">
                  YTD
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600">
                  Status
                </th>
                <th className="px-4 py-3 w-10" />
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-slate-100">
                    {Array.from({ length: 8 }).map((__, j) => (
                      <td key={j} className="px-4 py-3">
                        <Skeleton className="h-4 w-full max-w-[100px]" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : !producers || producers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-16 text-center">
                    <div className="flex flex-col items-center gap-3 text-slate-400">
                      <div className="flex items-center justify-center w-14 h-14 bg-pink-50 rounded-2xl">
                        <Users className="w-7 h-7 text-pink-400" />
                      </div>
                      <p className="font-medium text-slate-500">
                        No producers yet
                      </p>
                      <p className="text-sm">
                        Add a producer to start splitting commissions.
                      </p>
                      <Link href="/producers/new">
                        <Button size="sm" className="mt-2">
                          <Plus className="h-4 w-4 mr-1" />
                          Add Producer
                        </Button>
                      </Link>
                    </div>
                  </td>
                </tr>
              ) : (
                [...activeProducers, ...inactiveProducers].map((producer) => (
                  <tr
                    key={producer.id}
                    className={`border-b border-slate-100 hover:bg-blue-50/30 transition-colors ${
                      !producer.isActive ? 'opacity-50' : ''
                    }`}
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/producers/${producer.id}`}
                        className="font-medium text-slate-900 hover:text-blue-600 transition-colors"
                      >
                        {producer.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {producer.npn || '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {producer.email || '—'}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700 font-medium">
                      {producer.activePolicies ?? producer._count?.policies ?? 0}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700">
                      {formatCurrency(producer.thisMonthCommission ?? 0)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                      {formatCurrency(producer.ytdCommission ?? 0)}
                    </td>
                    <td className="px-4 py-3">
                      {producer.isActive ? (
                        <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-xs">
                          <UserCheck className="h-3 w-3 mr-1" />
                          Active
                        </Badge>
                      ) : (
                        <Badge className="bg-slate-100 text-slate-500 hover:bg-slate-100 text-xs">
                          <UserX className="h-3 w-3 mr-1" />
                          Inactive
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/producers/${producer.id}`}>
                        <ExternalLink className="h-4 w-4 text-slate-400 hover:text-blue-500 transition-colors" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
