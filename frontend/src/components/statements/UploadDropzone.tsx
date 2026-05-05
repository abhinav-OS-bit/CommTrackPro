'use client';

import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, X, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface UploadDropzoneProps {
  onFileSelected: (file: File) => void;
  isUploading: boolean;
  acceptedTypes?: string[];
}

const DEFAULT_ACCEPTED = ['.pdf', '.xlsx', '.xls', '.csv', '.jpg', '.jpeg', '.png'];

export function UploadDropzone({
  onFileSelected,
  isUploading,
  acceptedTypes = DEFAULT_ACCEPTED,
}: UploadDropzoneProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onDrop = useCallback(
    (acceptedFiles: File[], rejectedFiles: any[]) => {
      setError(null);
      if (rejectedFiles.length > 0) {
        setError('Invalid file type. Please upload PDF, Excel, CSV, or image files.');
        return;
      }
      if (acceptedFiles.length > 0) {
        const file = acceptedFiles[0];
        if (file.size > 20 * 1024 * 1024) {
          setError('File too large. Maximum size is 20MB.');
          return;
        }
        setSelectedFile(file);
        onFileSelected(file);
      }
    },
    [onFileSelected]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    disabled: isUploading,
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/vnd.ms-excel': ['.xls'],
      'text/csv': ['.csv'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
    },
  });

  const clearFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedFile(null);
    setError(null);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="w-full">
      <div
        {...getRootProps()}
        className={cn(
          'relative flex flex-col items-center justify-center w-full min-h-[240px] rounded-2xl border-2 border-dashed transition-all duration-200 cursor-pointer group',
          isDragActive
            ? 'border-blue-500 bg-blue-50'
            : selectedFile
            ? 'border-emerald-300 bg-emerald-50/50'
            : 'border-slate-300 bg-slate-50 hover:border-blue-400 hover:bg-blue-50/50',
          isUploading && 'pointer-events-none opacity-60'
        )}
      >
        <input {...getInputProps()} />

        {selectedFile ? (
          <div className="flex flex-col items-center gap-3 px-6 py-8">
            <div className="flex items-center justify-center w-14 h-14 bg-emerald-100 rounded-2xl">
              <FileText className="w-7 h-7 text-emerald-600" />
            </div>
            <div className="text-center">
              <p className="font-semibold text-slate-800">{selectedFile.name}</p>
              <p className="text-sm text-slate-500 mt-1">{formatSize(selectedFile.size)}</p>
            </div>
            {!isUploading && (
              <button
                onClick={clearFile}
                className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-red-600 transition-colors mt-1"
              >
                <X className="w-3.5 h-3.5" />
                Remove file
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 px-6 py-8">
            <div
              className={cn(
                'flex items-center justify-center w-16 h-16 rounded-2xl transition-colors',
                isDragActive ? 'bg-blue-100' : 'bg-slate-100 group-hover:bg-blue-100'
              )}
            >
              <Upload
                className={cn(
                  'w-8 h-8 transition-colors',
                  isDragActive
                    ? 'text-blue-600'
                    : 'text-slate-400 group-hover:text-blue-500'
                )}
              />
            </div>
            <div className="text-center">
              <p className="text-lg font-semibold text-slate-700">
                {isDragActive ? 'Drop your file here' : 'Drop your carrier statement here'}
              </p>
              <p className="text-sm text-slate-500 mt-1">or click to browse</p>
            </div>
            <p className="text-xs text-slate-400 mt-2">
              PDF, Excel (.xlsx), CSV, or image files · Max 20MB
            </p>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 mt-3 p-3 bg-red-50 text-red-700 text-sm rounded-lg border border-red-200">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}
    </div>
  );
}
