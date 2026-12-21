import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Input, Label } from '../components/ui/primitives';
import { SeoHead } from '../components/SeoHead';
import { LimenaLogo } from '../components/LimenaLogo';
import {
  ACCOUNT_TYPE_LABELS,
  resolvePortalRedirectForAccountType,
  type AccountType,
} from '../lib/authDomain';

const loginSchema = z.object({
  email: z.string().trim().email('Masukkan alamat email yang valid.'),
  password: z.string().min(6, 'Kata sandi minimal 6 karakter.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const {
    loginWithEmail,
    completeTwoFactorLogin,
    isAuthenticated,
    dbUser,
    accountType,
    redirectTo: userDefaultRedirect,
  } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [submitting, setSubmitting] = useState(false);
  const [twoFactorChallenge, setTwoFactorChallenge] = useState<{
    challengeToken: string;
    accountType: AccountType;
    message: string;
  } | null>(null);
  const [totpCode, setTotpCode] = useState('');

  const requestedRedirect = searchParams.get('redirect');

  const setupStatusQuery = useQuery<{ initialized: boolean; superadminCount: number }>({
    queryKey: ['superadmin-setup-status'],
    queryFn: async () => {
      const res = await fetch('/api/v1/auth/superadmin-status');
      if (!res.ok) return { initialized: true, superadminCount: 1 };
      return res.json();
    },
    staleTime: 15_000,
  });

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const resolveDestination = (acctType?: AccountType | null) => {
    if (requestedRedirect && requestedRedirect.startsWith('/')) {
      return requestedRedirect;
    }
    return resolvePortalRedirectForAccountType(acctType ?? 'CUSTOMER');
  };

  const handleEmailLogin = async (values: LoginFormValues) => {
    setSubmitting(true);
    try {
      const result = await loginWithEmail(values.email, values.password);
      if (result.requiresTwoFactor) {
        setTwoFactorChallenge({
          challengeToken: result.challengeToken,
          accountType: result.accountType,
          message: result.message,
        });
        toast.info('Verifikasi dua faktor (2FA) diperlukan.');
        return;
      }
      toast.success(`Selamat datang kembali, ${result.user.name}.`);
      navigate(requestedRedirect || result.redirectTo);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal masuk.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTwoFactorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twoFactorChallenge) return;
    setSubmitting(true);
    try {
      const res = await completeTwoFactorLogin(
        twoFactorChallenge.challengeToken,
        totpCode.trim(),
      );
      toast.success(`Verifikasi 2FA berhasil. Selamat datang, ${res.user.name}.`);
      navigate(requestedRedirect || res.redirectTo);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Kode 2FA tidak sesuai.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <SeoHead
        title="Masuk Akun — LIMENA"
        description="Satu pintu masuk untuk Customer, Writer, Admin, dan Superadmin LIMENA Publishing Management System."
        canonicalPath="/login"
      />

      <div className="rounded-2xl border border-[#141414]/10 border-t-2 border-t-[#6B1D2A] bg-[#FFFFFF] p-8 sm:p-9 space-y-6 shadow-[0_12px_36px_rgba(20,20,20,0.06)]">
        <div className="space-y-4 pb-5 border-b border-[#EFEAE1]">
          <LimenaLogo variant="master-horizontal" width={132} />
          <div className="space-y-1.5">
            <h1 className="font-editorial text-3xl font-normal text-[#141414]">
              Masuk ke Sistem LIMENA
            </h1>
            <p className="text-sm text-[#5C5855] leading-relaxed">
              Gunakan email dan kata sandi kamu. Sistem akan mengarahkan secara otomatis sesuai jenis akun kamu.
            </p>
          </div>
        </div>

        {setupStatusQuery.data && !setupStatusQuery.data.initialized && (
          <div className="rounded-xl border border-[#6B1D2A]/35 bg-[#6B1D2A]/[0.04] p-4 space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6B1D2A]">
              Inisialisasi Awal Sistem
            </p>
            <p className="text-xs text-[#141414] leading-relaxed">
              Belum ada akun Superadmin utama terdaftar. Lakukan setup awal untuk mengunci sistem.
            </p>
            <Button size="sm" variant="default" className="rounded-full" asChild>
              <Link to="/setup-superadmin">Setup Awal Superadmin</Link>
            </Button>
          </div>
        )}

        {isAuthenticated && dbUser ? (
          <div className="border border-[#D8D2C8] bg-[#F7F5F0] p-5 space-y-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6B1D2A]">
              Sesi Aktif · {accountType ? ACCOUNT_TYPE_LABELS[accountType] : dbUser.role}
            </p>
            <p className="text-sm text-[#141414]">
              Anda sedang masuk sebagai <strong>{dbUser.name}</strong> ({dbUser.email}).
            </p>
            <Button
              variant="default"
              className="w-full"
              onClick={() => navigate(userDefaultRedirect || resolveDestination(accountType))}
            >
              Lanjutkan ke Portal Saya
            </Button>
          </div>
        ) : twoFactorChallenge ? (
          <form onSubmit={handleTwoFactorSubmit} className="space-y-4">
            <div className="border border-[#141414] bg-[#F7F5F0] p-4 flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-[#6B1D2A] shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-semibold text-[#141414]">
                  Verifikasi Dua Faktor ({twoFactorChallenge.accountType})
                </p>
                <p className="text-[#5C5855]">{twoFactorChallenge.message}</p>
              </div>
            </div>

            <div>
              <Label htmlFor="login-totp">Kode Autentikator 6 Digit</Label>
              <Input
                id="login-totp"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                placeholder="123456"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </div>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setTwoFactorChallenge(null);
                  setTotpCode('');
                }}
              >
                Kembali
              </Button>
              <Button
                type="submit"
                variant="default"
                className="flex-1"
                disabled={submitting || totpCode.length !== 6}
              >
                {submitting ? 'Memverifikasi...' : 'Verifikasi & Masuk'}
              </Button>
            </div>
          </form>
        ) : (
          <>
            <form
              onSubmit={form.handleSubmit(handleEmailLogin)}
              className="space-y-4"
            >
              <div>
                <Label htmlFor="login-email">Alamat Email</Label>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="nama@email.com"
                  {...form.register('email')}
                />
                {form.formState.errors.email && (
                  <p className="mt-1 text-xs text-[#6B1D2A]">
                    {form.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="login-password">Kata Sandi</Label>
                  <Link
                    to="/lupa-password"
                    className="text-[11px] font-medium text-[#6B1D2A] hover:underline"
                  >
                    Lupa kata sandi?
                  </Link>
                </div>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi"
                  {...form.register('password')}
                />
                {form.formState.errors.password && (
                  <p className="mt-1 text-xs text-[#6B1D2A]">
                    {form.formState.errors.password.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                variant="default"
                className="w-full"
                disabled={submitting}
              >
                {submitting ? 'Memverifikasi...' : 'Masuk ke Akun'}
              </Button>
            </form>

            <div className="border-t border-[#D8D2C8] pt-4 space-y-2 text-xs text-[#5C5855]">
              <p className="text-center">
                Belum memiliki akun pelanggan?{' '}
                <Link
                  to="/register"
                  className="font-semibold text-[#141414] underline underline-offset-4 decoration-[#6B1D2A] hover:text-[#6B1D2A]"
                >
                  Daftar sebagai Customer
                </Link>
              </p>
              <p className="text-center text-[11px] text-[#5C5855]">
                Akun Writer dan Admin dibuat oleh tim internal LIMENA melalui tautan undangan aktivasi.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
