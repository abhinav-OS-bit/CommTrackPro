'use client';

import { toast } from 'sonner';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getStatements,
  getStatement,
  getStatementRows,
  uploadStatement,
  updateStatementRow,
  confirmStatement,
} from '@/lib/api';
import type { StatementRow } from '@/lib/api';

export function useStatements(filters?: {
  carrierId?: string;
  period?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}) {
  return useQuery({
    queryKey: ['statements', filters],
    queryFn: () => getStatements(filters),
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
}

export function useStatement(
  statementId: string | null,
  options?: { refetchInterval?: number }
) {
  return useQuery({
    queryKey: ['statement', statementId],
    queryFn: () => getStatement(statementId!),
    enabled: !!statementId,
    refetchInterval: options?.refetchInterval,
    staleTime: 60 * 1000, // 1 minute — statements can change during review
  });
}

export function useStatementRows(statementId: string | null, reviewStatus?: string) {
  return useQuery({
    queryKey: reviewStatus 
      ? ['statementRows', statementId, reviewStatus] 
      : ['statementRows', statementId],
    queryFn: () => getStatementRows(statementId!, reviewStatus),
    enabled: !!statementId,
    staleTime: 60 * 1000,
  });
}

export function useUploadStatement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (formData: FormData) => uploadStatement(formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['statements'] });
    },
  });
}

export function useUpdateStatementRow(statementId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ rowId, data }: { rowId: string; data: Partial<StatementRow> }) =>
      updateStatementRow(statementId, rowId, data),
    // Optimistic update
    onMutate: async ({ rowId, data }) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['statementRows', statementId] });

      // We use setQueriesData to match any query key that starts with ['statementRows', statementId]
      queryClient.setQueriesData({ queryKey: ['statementRows', statementId] }, (old: any) => {
        if (!Array.isArray(old)) return old;
        return old.map((row) => (row.id === rowId ? { ...row, ...data } : row));
      });

      // No previous context returned since setQueriesData updates multiple, but that's fine for simple toggles
      return {};
    },
    onError: (err: any) => {
      // If the mutation fails, show a toast so the user knows why it didn't change
      toast.error(err.message || 'Failed to update row');
      // Invalidate to rollback optimistic update
      queryClient.invalidateQueries({ queryKey: ['statementRows', statementId] });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['statementRows', statementId] });
      queryClient.invalidateQueries({ queryKey: ['statement', statementId] });
    },
  });
}

export function useConfirmStatement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ statementId, carrierId }: { statementId: string; carrierId?: string }) => 
      confirmStatement(statementId, carrierId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['statements'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    },
  });
}
