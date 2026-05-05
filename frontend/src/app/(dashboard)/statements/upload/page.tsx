'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, AlertCircle, RotateCcw } from 'lucide-react';
import Link from 'next/link';

import { UploadDropzone } from '@/components/statements/UploadDropzone';
import { ParseProgress } from '@/components/statements/ParseProgress';
import { ReviewTable } from '@/components/statements/ReviewTable';
import { useCarriers } from '@/hooks/useCarriers';
import { useStatementRows, useConfirmStatement } from '@/hooks/useStatements';
import { uploadStatement } from '@/lib/api';
import type { Statement } from '@/lib/api';

type UploadState = 'upload' | 'processing' | 'review' | 'error';

export default function StatementUploadPage() {
  const router = useRouter();
  const { data: carriers } = useCarriers();
  const confirm = useConfirmStatement();

  const [state, setState] = useState<UploadState>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [carrierId, setCarrierId] = useState('');
  const [statementPeriod, setStatementPeriod] = useState('');
  const [statementId, setStatementId] = useState<string | null>(null);
  const [statement, setStatement] = useState<Statement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Fetch rows for review state
  const { data: rows } = useStatementRows(
    state === 'review' ? statementId : null
  );

  const handleFileSelected = useCallback((file: File) => {
    setSelectedFile(file);
  }, []);

  const handleUpload = async () => {
    if (!selectedFile) return;
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      if (carrierId) formData.append('carrierId', carrierId);
      if (statementPeriod) formData.append('statementPeriod', statementPeriod);

      const result = await uploadStatement(formData);
      setStatementId(result.statementId);
      setState('processing');
    } catch (err: any) {
      toast.error(err.message ?? 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  const handleParseComplete = useCallback((stmt: Statement) => {
    setStatement(stmt);
    setState('review');
  }, []);

  const handleParseError = useCallback((msg: string) => {
    setErrorMessage(msg);
    setState('error');
  }, []);

  const handleConfirm = async () => {
    if (!statementId) return;

    const nonSkipped = (rows ?? []).filter((r) => r.reviewStatus !== 'SKIPPED').length;
    const ok = window.confirm(
      `This will create ${nonSkipped} commission transactions. Statement confirmation cannot be undone. Continue?`
    );
    if (!ok) return;

    try {
      const result = await confirm.mutateAsync({
        statementId,
      });
      toast.success(
        `Statement confirmed. ${result.transactionsCreated} transactions created.`
      );
      router.push('/ledger');
    } catch (err: any) {
      toast.error(err.message ?? 'Confirmation failed');
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setCarrierId('');
    setStatementPeriod('');
    setStatementId(null);
    setStatement(null);
    setErrorMessage('');
    setState('upload');
  };

  // Generate month options for period selector
  const monthOptions: { label: string; value: string }[] = [];
  const now = new Date();
  for (let i = 0; i < 24; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    monthOptions.push({ value, label });
  }

  return (
    <div className="max-w-4xl mx-auto py-4 sm:py-8 px-4">
      {/* Header */}
      <div className="flex items-center gap-3 mb-8">
        <Link
          href="/statements"
          className="flex items-center justify-center w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-slate-600" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Upload Statement</h1>
          <p className="text-sm text-slate-500">
            Upload a carrier commission statement for AI-powered parsing
          </p>
        </div>
      </div>

      {/* ──── STATE 1: Upload ──── */}
      {state === 'upload' && (
        <div className="space-y-6">
          <UploadDropzone
            onFileSelected={handleFileSelected}
            isUploading={isUploading}
          />

          {/* Options below the dropzone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Carrier (optional)
              </label>
              <select
                value={carrierId}
                onChange={(e) => setCarrierId(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none"
              >
                <option value="">Auto-detect from statement</option>
                {(carriers ?? [])
                  .filter((c) => !c.isArchived)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Statement Period (optional)
              </label>
              <select
                value={statementPeriod}
                onChange={(e) => setStatementPeriod(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none"
              >
                <option value="">Auto-detect from statement</option>
                {monthOptions.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              onClick={handleUpload}
              disabled={!selectedFile || isUploading}
              className={
                !selectedFile || isUploading
                  ? 'px-8 py-3 text-sm font-bold rounded-xl bg-slate-200 text-slate-400 cursor-not-allowed'
                  : 'px-8 py-3 text-sm font-bold rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 shadow-lg hover:shadow-blue-200 transition-all duration-200'
              }
            >
              {isUploading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Uploading...
                </span>
              ) : (
                'Upload & Parse'
              )}
            </button>
          </div>
        </div>
      )}

      {/* ──── STATE 2: Processing ──── */}
      {state === 'processing' && statementId && (
        <ParseProgress
          statementId={statementId}
          onComplete={handleParseComplete}
          onError={handleParseError}
        />
      )}

      {/* ──── STATE 3: Review ──── */}
      {state === 'review' && rows && (
        <div>
          <div className="mb-6 flex justify-between items-start">
            <div>
              <h2 className="text-xl font-bold text-slate-800">Review Parsed Statement</h2>
              {statement && (
                <div className="flex items-center gap-2 text-sm text-slate-500 mt-2">
                  <span className="font-medium text-slate-700">{statement.fileName}</span>
                  {statement.statementPeriod && (
                    <>
                      <span>·</span>
                      <span>{statement.statementPeriod}</span>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <ReviewTable
            statementId={statementId!}
            rows={rows}
            onConfirm={handleConfirm}
            isConfirming={confirm.isPending}
          />
        </div>
      )}

      {/* ──── Error state ──── */}
      {state === 'error' && (
        <div className="flex flex-col items-center justify-center min-h-[400px] gap-6">
          <div className="flex items-center justify-center w-16 h-16 bg-red-100 rounded-2xl">
            <AlertCircle className="w-8 h-8 text-red-600" />
          </div>
          <div className="text-center max-w-md">
            <h2 className="text-xl font-bold text-slate-800">Parsing Failed</h2>
            <p className="text-sm text-slate-500 mt-2">{errorMessage}</p>
          </div>
          <button
            onClick={handleReset}
            className="flex items-center gap-2 px-6 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
