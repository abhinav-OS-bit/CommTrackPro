'use client';

import { toast } from 'sonner';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getStatements,
  getStatement,
  getStatementRows,
  uploadStatement,
  updateStatementRow,
  batchUpdateStatementRows,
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
    placeholderData: (prev: any) => prev,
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
    placeholderData: (prev: any) => prev,
  });
}

export function useStatementRows(
  statementId: string | null,
  params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
  }
) {
  return useQuery({
    queryKey: ['statementRows', statementId, params],
    queryFn: () => getStatementRows(statementId!, params),
    enabled: !!statementId,
    staleTime: 60 * 1000,
    placeholderData: (prev: any) => prev, // keep previous data while loading next page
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

      const queries = queryClient.getQueriesData({ queryKey: ['statementRows', statementId] });
      // Deep clone to ensure we have a stable snapshot for rollback
      const previousQueries = JSON.parse(JSON.stringify(queries));

      queries.forEach(([queryKey, old]: [any, any]) => {
        if (!old || !Array.isArray(old.data)) return;

        const params = queryKey[2] || {};
        const currentFilter = params.status;

        let shouldRemove = false;
        if (data.reviewStatus) {
          const isNowSkipped = data.reviewStatus === 'SKIPPED';
          if (currentFilter === 'SKIPPED' && !isNowSkipped) {
            shouldRemove = true;
          } else if (currentFilter && currentFilter !== 'SKIPPED' && isNowSkipped) {
            shouldRemove = true;
          }
        }

        let newData = old.data;
        if (shouldRemove) {
          newData = old.data.filter((row: any) => row.id !== rowId);
        } else {
          newData = old.data.map((row: any) => (row.id === rowId ? { ...row, ...data } : row));
        }

        let newCounts = { ...old.counts };
        const oldRow = old.data.find((r: any) => r.id === rowId);
        if (oldRow && data.reviewStatus && oldRow.reviewStatus !== data.reviewStatus) {
          if (data.reviewStatus === 'SKIPPED') {
            newCounts.skipped = (newCounts.skipped || 0) + 1;
            if (currentFilter === 'NEEDS_REVIEW') newCounts.needsReview = Math.max(0, newCounts.needsReview - 1);
            if (currentFilter === 'NO_MATCH') newCounts.noMatch = Math.max(0, newCounts.noMatch - 1);
            if (currentFilter === 'MATCHED') newCounts.matched = Math.max(0, newCounts.matched - 1);
          } else if (oldRow.reviewStatus === 'SKIPPED') {
            newCounts.skipped = Math.max(0, (newCounts.skipped || 1) - 1);
          }
        }

        queryClient.setQueryData(queryKey, {
          ...old,
          data: newData,
          counts: newCounts
        });
      });

      return { previousQueries };
    },
    onError: (err: any, variables: any, context: any) => {
      // If the mutation fails, show a toast so the user knows why it didn't change
      toast.error(err.message || 'Failed to update row');
      // Rollback to exact previous snapshot
      if (context?.previousQueries) {
        context.previousQueries.forEach(([queryKey, oldData]: [any, any]) => {
          queryClient.setQueryData(queryKey, oldData);
        });
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['statementRows', statementId] });
      queryClient.invalidateQueries({ queryKey: ['statement', statementId] });
    },
  });
}

export function useBatchUpdateStatementRows(statementId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ rowIds, data }: { rowIds: string[]; data: Partial<StatementRow> }) =>
      batchUpdateStatementRows(statementId, rowIds, data),
    onMutate: async ({ rowIds, data }) => {
      await queryClient.cancelQueries({ queryKey: ['statementRows', statementId] });
      const rowIdSet = new Set(rowIds);

      const queries = queryClient.getQueriesData({ queryKey: ['statementRows', statementId] });
      // Deep clone to ensure we have a stable snapshot for rollback
      const previousQueries = JSON.parse(JSON.stringify(queries));

      queries.forEach(([queryKey, old]: [any, any]) => {
        if (!old || !Array.isArray(old.data)) return;

        const params = queryKey[2] || {};
        const currentFilter = params.status;

        let shouldRemove = false;
        if (data.reviewStatus) {
          const isNowSkipped = data.reviewStatus === 'SKIPPED';
          if (currentFilter === 'SKIPPED' && !isNowSkipped) {
            shouldRemove = true;
          } else if (currentFilter && currentFilter !== 'SKIPPED' && isNowSkipped) {
            shouldRemove = true;
          }
        }

        let newData = old.data;
        if (shouldRemove) {
          newData = old.data.filter((row: any) => !rowIdSet.has(row.id));
        } else {
          newData = old.data.map((row: any) => (rowIdSet.has(row.id) ? { ...row, ...data } : row));
        }

        let newCounts = { ...old.counts };
        const affectedCount = rowIds.length;
        if (data.reviewStatus === 'SKIPPED') {
          newCounts.skipped = (newCounts.skipped || 0) + affectedCount;
          if (currentFilter === 'NEEDS_REVIEW') newCounts.needsReview = Math.max(0, (newCounts.needsReview || 0) - affectedCount);
          if (currentFilter === 'NO_MATCH') newCounts.noMatch = Math.max(0, (newCounts.noMatch || 0) - affectedCount);
          if (currentFilter === 'MATCHED') newCounts.matched = Math.max(0, (newCounts.matched || 0) - affectedCount);
        } else if (data.reviewStatus === 'PENDING') {
          newCounts.skipped = Math.max(0, (newCounts.skipped || 0) - affectedCount);
        }

        queryClient.setQueryData(queryKey, {
          ...old,
          data: newData,
          counts: newCounts,
        });
      });

      return { previousQueries };
    },
    onError: (err: any, variables: any, context: any) => {
      toast.error(err.message || 'Failed to update rows');
      if (context?.previousQueries) {
        context.previousQueries.forEach(([queryKey, oldData]: [any, any]) => {
          queryClient.setQueryData(queryKey, oldData);
        });
      }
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
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['missing-payments'] });
    },
  });
}
