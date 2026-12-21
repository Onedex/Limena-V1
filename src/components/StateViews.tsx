import React from 'react';
import { AlertCircle, BookOpen, Lock, RefreshCw, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from './ui/button';
import { useAuth } from '../context/AuthContext';
import {
  ACCOUNT_TYPE_LABELS,
  resolvePortalRedirectForAccountType,
  type AccountType,
} from '../lib/authDomain';

export function LoadingState({
  label = 'Memuat data dari basis data...',
  rows = 3,
}: {
  label?: string;
  rows?: number;
}) {
  return (
    <div
      className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-8 space-y-4"
      aria-busy="true"
      aria-label={label}
    >
      <p className="type-metadata">{label}</p>
      <div className="space-y-2.5">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="h-12 w-full rounded-none bg-[#E8E3DA]/70 animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-10 text-center max-w-xl mx-auto">
      <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-none border border-[#D8D2C8] bg-[#F7F5F0] text-[#141414]">
        <BookOpen className="h-5 w-5" />
      </div>
      <h3 className="font-display text-xl font-normal text-[#141414] mb-2">
        {title}
      </h3>
      <p className="text-sm text-[#5C5855] leading-relaxed mb-6">
        {description}
      </p>
      {actionLabel && onAction && (
        <Button onClick={onAction}>{actionLabel}</Button>
      )}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-none border border-[#6B1D2A] bg-[#FFFFFF] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-[#6B1D2A] shrink-0 mt-0.5" />
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6B1D2A]">
            Terjadi kendala saat memproses permintaan
          </p>
          <p className="text-sm text-[#141414] mt-1">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" />
          Coba Lagi
        </Button>
      )}
    </div>
  );
}

export function AuthGate({
  title,
  description,
  accent = 'navy',
}: {
  title: string;
  description: string;
  accent?: 'navy' | 'pustaka' | 'karya';
}) {
  const { authError } = useAuth();

  const buttonVariant =
    accent === 'pustaka'
      ? 'pustaka'
      : accent === 'karya'
        ? 'karya'
        : 'default';

  return (
    <div className="max-w-xl mx-auto my-12 rounded-none border border-[#141414] bg-[#FFFFFF] p-8 sm:p-10">
      <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-none bg-[#141414] text-[#F7F5F0]">
        <Lock className="h-5 w-5" />
      </div>
      <h1 className="font-display text-3xl font-normal text-[#141414] mb-3">
        {title}
      </h1>
      <p className="font-editorial text-base text-[#5C5855] leading-relaxed mb-6">
        {description}
      </p>
      {authError && (
        <div className="mb-5 rounded-none border border-[#6B1D2A] bg-[#F7F5F0] px-4 py-3 text-sm text-[#6B1D2A]">
          {authError}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant={buttonVariant} size="lg" asChild>
          <Link to="/login">Masuk ke Akun LIMENA</Link>
        </Button>
        <Button variant="outline" size="lg" asChild>
          <Link to="/register">Daftar Akun Customer</Link>
        </Button>
      </div>
      <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#5C5855]">
        Akses portal dilindungi pemisahan identitas akun &amp; sesi terenkripsi PT Lintas Menara Nalar.
      </p>
    </div>
  );
}

export function PortalAccessDenied({
  requiredAccountTypes,
  portalName,
}: {
  requiredAccountTypes: AccountType[];
  portalName: string;
}) {
  const { dbUser, accountType, signOut } = useAuth();
  const currentType = accountType ?? 'CUSTOMER';
  const ownPortal = resolvePortalRedirectForAccountType(currentType);

  return (
    <div
      role="alert"
      className="max-w-xl mx-auto my-12 rounded-none border border-[#6B1D2A] bg-[#FFFFFF] p-8 sm:p-10 space-y-5"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-none bg-[#6B1D2A] text-[#F7F5F0]">
        <ShieldAlert className="h-5 w-5" />
      </div>
      <div className="space-y-2">
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#6B1D2A]">
          Akses Portal Ditolak · Pemisahan Akun
        </p>
        <h1 className="font-display text-3xl font-normal text-[#141414]">
          {portalName} Terbatas untuk {requiredAccountTypes.map((t) => ACCOUNT_TYPE_LABELS[t]).join(' / ')}
        </h1>
        <p className="text-sm text-[#5C5855] leading-relaxed">
          Anda sedang masuk sebagai <strong>{dbUser?.email}</strong> dengan jenis akun{' '}
          <strong className="font-mono text-[#141414]">{currentType}</strong>. Sistem LIMENA
          memisahkan sepenuhnya akses Customer, Writer, Admin, dan Superadmin.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3 pt-2">
        <Button variant="default" asChild>
          <Link to={ownPortal}>Buka Portal {ACCOUNT_TYPE_LABELS[currentType]}</Link>
        </Button>
        <Button variant="outline" onClick={() => signOut()}>
          Keluar &amp; Ganti Akun
        </Button>
      </div>
    </div>
  );
}
