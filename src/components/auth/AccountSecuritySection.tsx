import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { authFetch } from '../../lib/firebase';
import { ACCOUNT_STATUS_LABELS, ACCOUNT_TYPE_LABELS } from '../../lib/authDomain';
import { Button } from '../ui/button';
import { Input, Label } from '../ui/primitives';
import { StatusBadge } from '../ds';

export function AccountSecuritySection() {
  const { dbUser, accountType, logoutAllDevices, refreshProfile } = useAuth();
  const queryClient = useQueryClient();

  const [totpSetupData, setTotpSetupData] = useState<{
    secret: string;
    otpauthUri: string;
  } | null>(null);
  const [enableCode, setEnableCode] = useState('');
  const [disablePassword, setDisablePassword] = useState('');

  const sessionsQuery = useQuery({
    queryKey: ['auth-sessions', dbUser?.id],
    enabled: Boolean(dbUser),
    queryFn: async () => {
      const res = await authFetch('/api/v1/auth/sessions');
      if (!res.ok) throw new Error('Gagal memuat daftar sesi.');
      return res.json();
    },
  });

  const setup2faMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/v1/auth/2fa/setup', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memulai setup 2FA.');
      return data as { secret: string; otpauthUri: string };
    },
    onSuccess: (data) => {
      setTotpSetupData(data);
      toast.info('Secret TOTP diterbitkan. Masukkan kode 6 digit untuk mengaktifkan.');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const enable2faMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/v1/auth/2fa/enable', {
        method: 'POST',
        body: JSON.stringify({ totpCode: enableCode.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Kode 2FA tidak cocok.');
      return data;
    },
    onSuccess: async () => {
      toast.success('Autentikasi Dua Faktor (2FA) berhasil diaktifkan.');
      setTotpSetupData(null);
      setEnableCode('');
      await refreshProfile();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const disable2faMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/v1/auth/2fa/disable', {
        method: 'POST',
        body: JSON.stringify({ password: disablePassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menonaktifkan 2FA.');
      return data;
    },
    onSuccess: async () => {
      toast.success('2FA dinonaktifkan.');
      setDisablePassword('');
      await refreshProfile();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const revokeSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      const res = await authFetch(`/api/v1/auth/sessions/${sessionId}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mencabut sesi.');
      return data;
    },
    onSuccess: () => {
      toast.success('Sesi perangkat dicabut.');
      queryClient.invalidateQueries({ queryKey: ['auth-sessions'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleLogoutAll = async () => {
    try {
      const count = await logoutAllDevices();
      toast.success(`${count} sesi aktif diakhiri dari seluruh perangkat.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal logout all devices.');
    }
  };

  if (!dbUser) return null;

  const isStaff = accountType === 'ADMIN' || accountType === 'SUPERADMIN';
  const sessions: any[] = sessionsQuery.data?.sessions ?? [];

  return (
    <div className="space-y-6">
      <section className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6B1D2A]">
              Identitas &amp; Status Akun
            </p>
            <h2 className="font-editorial text-2xl font-normal text-[#141414]">
              {dbUser.name}
            </h2>
            <p className="text-xs text-[#5C5855] font-mono">
              {dbUser.email} · {accountType ? ACCOUNT_TYPE_LABELS[accountType] : dbUser.role}
              {dbUser.departmentCode ? ` · Divisi ${dbUser.departmentCode}` : ''}
            </p>
          </div>
          <StatusBadge
            status={dbUser.accountStatus}
            label={ACCOUNT_STATUS_LABELS[dbUser.accountStatus] ?? dbUser.accountStatus}
            tone={dbUser.accountStatus === 'ACTIVE' ? 'karya' : 'gold'}
          />
        </div>
      </section>

      {isStaff && (
        <section className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-[#6B1D2A] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-editorial text-xl font-normal text-[#141414]">
                  Autentikasi Dua Faktor (2FA TOTP)
                </h3>
                <p className="text-xs text-[#5C5855]">
                  Status saat ini:{' '}
                  <strong className="text-[#141414]">
                    {dbUser.twoFactorEnabled ? 'Aktif' : 'Belum Diaktifkan'}
                  </strong>
                </p>
              </div>
            </div>
            {!dbUser.twoFactorEnabled && !totpSetupData && (
              <Button
                size="sm"
                variant="default"
                disabled={setup2faMutation.isPending}
                onClick={() => setup2faMutation.mutate()}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Aktifkan 2FA TOTP
              </Button>
            )}
          </div>

          {totpSetupData && !dbUser.twoFactorEnabled && (
            <div className="border border-[#141414] bg-[#F7F5F0] p-4 space-y-3 text-xs">
              <p className="font-semibold text-[#141414]">
                Langkah 1: Tambahkan Secret ke Aplikasi Autentikator (Google Authenticator / 1Password)
              </p>
              <p className="font-mono break-all text-[#6B1D2A] bg-[#FFFFFF] border border-[#D8D2C8] p-2">
                Secret: {totpSetupData.secret}
              </p>
              <p className="font-mono break-all text-[#5C5855] text-[11px]">
                {totpSetupData.otpauthUri}
              </p>
              <div className="flex flex-wrap items-end gap-2 pt-2">
                <div className="w-44">
                  <Label htmlFor="sec-totp-code">Kode 6 Digit</Label>
                  <Input
                    id="sec-totp-code"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="123456"
                    value={enableCode}
                    onChange={(e) => setEnableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                </div>
                <Button
                  size="sm"
                  variant="default"
                  disabled={enableCode.length !== 6 || enable2faMutation.isPending}
                  onClick={() => enable2faMutation.mutate()}
                >
                  Konfirmasi &amp; Aktifkan
                </Button>
                <Button size="sm" variant="outline" onClick={() => setTotpSetupData(null)}>
                  Batal
                </Button>
              </div>
            </div>
          )}

          {dbUser.twoFactorEnabled && (
            <div className="border-t border-[#D8D2C8] pt-4 flex flex-wrap items-end gap-3">
              <div className="w-64">
                <Label htmlFor="sec-disable-pass">Nonaktifkan 2FA (Konfirmasi Kata Sandi)</Label>
                <Input
                  id="sec-disable-pass"
                  type="password"
                  placeholder="Masukkan kata sandi Anda"
                  value={disablePassword}
                  onChange={(e) => setDisablePassword(e.target.value)}
                />
              </div>
              <Button
                size="sm"
                variant="destructive"
                disabled={!disablePassword || disable2faMutation.isPending}
                onClick={() => disable2faMutation.mutate()}
              >
                Nonaktifkan 2FA
              </Button>
            </div>
          )}
        </section>
      )}

      <section className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-editorial text-xl font-normal text-[#141414]">
              Riwayat &amp; Kontrol Sesi Perangkat
            </h3>
            <p className="text-xs text-[#5C5855]">
              Cabut sesi tertentu atau akhiri login Anda di seluruh perangkat secara bersamaan.
            </p>
          </div>
          <Button size="sm" variant="destructive" onClick={handleLogoutAll}>
            <LogOut className="h-3.5 w-3.5" />
            Keluar Semua Perangkat
          </Button>
        </div>

        <div className="divide-y divide-[#D8D2C8] border border-[#D8D2C8]">
          {sessions.length === 0 ? (
            <p className="p-4 text-xs text-[#5C5855]">Belum ada sesi aktif tercatat.</p>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="font-mono font-semibold text-[#141414]">
                    {s.isCurrent ? 'Sesi Aktif Saat Ini' : s.isActive ? 'Perangkat Aktif' : 'Sesi Dicabut / Berakhir'}
                    {s.ipAddress ? ` · ${s.ipAddress}` : ''}
                  </p>
                  <p className="text-[#5C5855] truncate max-w-xl">
                    {s.userAgent || 'Browser / Perangkat Tidak Dikenal'}
                  </p>
                  <p className="text-[11px] text-[#5C5855]">
                    Masuk: {new Date(s.createdAt).toLocaleString('id-ID')}
                    {s.revokeReason ? ` · Alasan cabut: ${s.revokeReason}` : ''}
                  </p>
                </div>
                {s.isActive && !s.isCurrent && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={revokeSessionMutation.isPending}
                    onClick={() => revokeSessionMutation.mutate(s.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Cabut Sesi
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
