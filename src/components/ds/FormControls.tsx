import React, { useId, useRef } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  FileUp,
  Info,
  X,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { Label } from '../ui/primitives';
import {
  formatFileSize,
  resolveStatusDescriptor,
  type StatusTone,
} from './dsUtils';

export function FormField({
  label,
  htmlFor,
  required = false,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={htmlFor} className="mb-0">
        {label}
        {required && (
          <span className="text-[#6B1D2A] ml-1" aria-hidden="true">
            *
          </span>
        )}
      </Label>
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-[#6B1D2A]">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-[#5C5855]">{hint}</p>
      ) : null}
    </div>
  );
}

export function FileUploader({
  label = 'Unggah Dokumen Naskah',
  accept = '.pdf,.doc,.docx,.txt',
  maxSizeMb = 10,
  fileName,
  fileSizeBytes,
  uploading = false,
  onFileSelect,
  onClear,
  helperText = 'Format PDF, DOCX, atau TXT hingga 10 MB.',
  className,
}: {
  label?: string;
  accept?: string;
  maxSizeMb?: number;
  fileName?: string | null;
  fileSizeBytes?: number | null;
  uploading?: boolean;
  onFileSelect: (file: File) => void;
  onClear?: () => void;
  helperText?: string;
  className?: string;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className={cn('space-y-2', className)}>
      <Label htmlFor={inputId}>{label}</Label>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          if (file.size <= maxSizeMb * 1024 * 1024) {
            onFileSelect(file);
          }
          e.target.value = '';
        }}
      />

      {fileName ? (
        <div className="flex items-center justify-between gap-3 rounded-none border border-[#141414] bg-[#F7F5F0] px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <FileText className="h-5 w-5 text-[#1E4D3B] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#141414] truncate">
                {fileName}
              </p>
              {fileSizeBytes !== undefined && fileSizeBytes !== null && (
                <p className="text-xs text-[#5C5855] font-mono tabular-nums">
                  {formatFileSize(fileSizeBytes)}
                </p>
              )}
            </div>
          </div>
          {onClear && (
            <button
              type="button"
              onClick={onClear}
              aria-label={`Hapus berkas ${fileName}`}
              className="rounded-none p-1.5 text-[#5C5855] hover:bg-[#E8E3DA] hover:text-[#6B1D2A] transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="w-full rounded-none border border-dashed border-[#5C5855] bg-[#F7F5F0] px-5 py-6 text-center hover:border-[#141414] hover:bg-[#E8E3DA] transition-colors cursor-pointer disabled:opacity-50"
        >
          <FileUp className="mx-auto h-5 w-5 text-[#141414] mb-2" />
          <p className="text-sm font-medium text-[#141414]">
            {uploading ? 'Mengunggah dokumen...' : 'Pilih berkas dari perangkat Anda'}
          </p>
          <p className="font-mono text-[11px] text-[#5C5855] mt-1">{helperText}</p>
        </button>
      )}
    </div>
  );
}

const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: 'border-[#D8D2C8] bg-[#F7F5F0] text-[#5C5855]',
  pustaka: 'border-[#141414] bg-[#141414] text-[#F7F5F0]',
  karya: 'border-[#1E4D3B] bg-[#FFFFFF] text-[#1E4D3B]',
  gold: 'border-[#5C5855] bg-[#E8E3DA] text-[#141414]',
  coral: 'border-[#6B1D2A] bg-[#6B1D2A] text-[#F7F5F0]',
  sky: 'border-[#D8D2C8] bg-[#FFFFFF] text-[#141414]',
};

export function StatusBadge({
  status,
  label,
  tone,
  className,
}: {
  status: string;
  label?: string;
  tone?: StatusTone;
  className?: string;
}) {
  const resolved = resolveStatusDescriptor(status, label, tone);

  const Icon =
    resolved.tone === 'karya'
      ? CheckCircle2
      : resolved.tone === 'coral'
        ? AlertCircle
        : resolved.tone === 'gold'
          ? Clock
          : Info;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-none border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em]',
        TONE_CLASSES[resolved.tone],
        className,
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{resolved.label}</span>
    </span>
  );
}
