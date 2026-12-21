import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { LimenaLogo } from '../components/LimenaLogo';
import { SeoHead } from '../components/SeoHead';
import { Button } from '../components/ui/button';
import { Input, Label } from '../components/ui/primitives';
import { validatePasswordStrength } from '../lib/authDomain';

function AuthCardShell({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="border border-[#141414] border-t-2 border-t-[#6B1D2A] bg-[#FFFFFF] p-8 sm:p-9 space-y-6">
        <div className="space-y-4 pb-5 border-b border-[#D8D2C8]">
          <LimenaLogo variant="master-horizontal" width={132} />
          <div className="space-y-1.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6B1D2A]">
              {eyebrow}
            </p>
            <h1 className="font-editorial text-3xl font-normal text-[#141414]">
              {title}
            </h1>
            <p className="text-sm text-[#5C5855] leading-relaxed">{description}</p>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>(
    token ? 'loading' : 'error',
  );
  const [message, setMessage] = useState(
    token
      ? 'Memverifikasi token email Anda...'
      : 'Token verifikasi email tidak ditemukan pada tautan.',
  );
  const [resendEmail, setResendEmail] = useState('');
  const [resendPreview, setResendPreview] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/v1/auth/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        });
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok) {
          setStatus('error');
          setMessage(data.error || 'Token verifikasi tidak valid atau kedaluwarsa.');
          return;
        }
        setStatus('success');
        setMessage(
          data.message || 'Email berhasil diverifikasi. Akun Customer Anda sekarang aktif.',
        );
      } catch {
        if (!active) return;
        setStatus('error');
        setMessage('Gagal menghubungi server verifikasi.');
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    setResending(true);
    try {
      const res = await fetch('/api/v1/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resendEmail }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim ulang verifikasi.');
      setResendPreview(data.verificationUrlPreview ?? null);
      toast.success('Permintaan tautan verifikasi diproses.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim ulang.');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthCardShell
      eyebrow="Verifikasi Email Akun"
      title="Konfirmasi Alamat Email"
      description="Verifikasi email memastikan keamanan akun Customer sebelum digunakan pada ekosistem LIMENA."
    >
      <SeoHead
        title="Verifikasi Email — LIMENA"
        description="Konfirmasi alamat email akun Customer LIMENA."
        canonicalPath="/verifikasi-email"
      />
      {status === 'loading' && (
        <p className="text-sm text-[#5C5855] py-4">{message}</p>
      )}
      {status === 'success' && (
        <div className="space-y-4">
          <div className="border border-[#141414] bg-[#F7F5F0] p-4 flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-[#1E4D3B] shrink-0 mt-0.5" />
            <p className="text-sm text-[#141414]">{message}</p>
          </div>
          <Button variant="default" className="w-full" asChild>
            <Link to="/login">Masuk ke Portal Pelanggan</Link>
          </Button>
        </div>
      )}
      {status === 'error' && (
        <div className="space-y-5">
          <div className="border border-[#6B1D2A] bg-[#F7F5F0] p-4 text-sm text-[#6B1D2A]">
            {message}
          </div>
          <form onSubmit={handleResend} className="space-y-3 border-t border-[#D8D2C8] pt-4">
            <Label htmlFor="resend-email">Kirim Ulang Tautan Verifikasi</Label>
            <Input
              id="resend-email"
              type="email"
              required
              placeholder="nama@email.com"
              value={resendEmail}
              onChange={(e) => setResendEmail(e.target.value)}
            />
            <Button type="submit" variant="outline" className="w-full" disabled={resending}>
              {resending ? 'Memproses...' : 'Kirim Ulang Tautan'}
            </Button>
          </form>
          {resendPreview && (
            <Button variant="default" className="w-full" asChild>
              <Link to={resendPreview}>Buka Tautan Verifikasi Baru</Link>
            </Button>
          )}
        </div>
      )}
    </AuthCardShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    message: string;
    resetUrlPreview?: string | null;
  } | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memproses permintaan.');
      setResult(data);
      toast.success('Permintaan reset kata sandi telah diproses.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim permintaan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardShell
      eyebrow="Pemulihan Akses"
      title="Lupa Kata Sandi"
      description="Masukkan email akun Anda untuk menerbitkan tautan reset kata sandi sekali pakai."
    >
      <SeoHead
        title="Lupa Kata Sandi — LIMENA"
        description="Reset kata sandi akun LIMENA Anda."
        canonicalPath="/lupa-password"
      />
      {result ? (
        <div className="space-y-4">
          <div className="border border-[#141414] bg-[#F7F5F0] p-4 text-sm text-[#141414] space-y-2">
            <p>{result.message}</p>
            {result.resetUrlPreview && (
              <div className="pt-2 border-t border-[#D8D2C8]">
                <Button size="sm" variant="default" className="w-full" asChild>
                  <Link to={result.resetUrlPreview}>Lanjut Atur Kata Sandi Baru</Link>
                </Button>
              </div>
            )}
          </div>
          <Button variant="outline" className="w-full" asChild>
            <Link to="/login">Kembali ke Login</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <Label htmlFor="fp-email">Alamat Email Akun</Label>
            <Input
              id="fp-email"
              type="email"
              required
              placeholder="nama@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <Button type="submit" variant="default" className="w-full" disabled={submitting}>
            {submitting ? 'Memproses...' : 'Kirim Tautan Reset Kata Sandi'}
          </Button>
          <p className="text-center text-xs text-[#5C5855]">
            <Link to="/login" className="underline underline-offset-4">
              Kembali ke halaman login
            </Link>
          </p>
        </form>
      )}
    </AuthCardShell>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      toast.error('Token reset kata sandi tidak ditemukan.');
      return;
    }
    const check = validatePasswordStrength(newPassword);
    if (!check.valid) {
      toast.error(check.error!);
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui kata sandi.');
      toast.success('Kata sandi berhasil diperbarui. Silakan masuk kembali.');
      navigate('/login');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardShell
      eyebrow="Pemulihan Akses"
      title="Atur Kata Sandi Baru"
      description="Setelah kata sandi diperbarui, seluruh sesi perangkat aktif sebelumnya akan dicabut otomatis."
    >
      <SeoHead
        title="Reset Kata Sandi — LIMENA"
        description="Buat kata sandi baru akun LIMENA Anda."
        canonicalPath="/reset-password"
      />
      {!token ? (
        <div className="space-y-4">
          <p className="border border-[#6B1D2A] bg-[#F7F5F0] p-4 text-sm text-[#6B1D2A]">
            Tautan reset tidak memuat token yang valid.
          </p>
          <Button variant="outline" className="w-full" asChild>
            <Link to="/lupa-password">Minta Tautan Baru</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <Label htmlFor="rp-pass">Kata Sandi Baru</Label>
            <Input
              id="rp-pass"
              type="password"
              required
              placeholder="Min. 8 karakter (huruf + angka)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="rp-confirm">Konfirmasi Kata Sandi Baru</Label>
            <Input
              id="rp-confirm"
              type="password"
              required
              placeholder="Ulangi kata sandi baru"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
          <Button type="submit" variant="default" className="w-full" disabled={submitting}>
            {submitting ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}
          </Button>
        </form>
      )}
    </AuthCardShell>
  );
}

export function AccountActivationPage() {
  const { token: paramToken } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = paramToken || searchParams.get('token') || '';

  const [inspecting, setInspecting] = useState(Boolean(token));
  const [invitation, setInvitation] = useState<{
    email: string;
    name: string;
    invitationType: 'WRITER' | 'ADMIN';
    departmentCode?: string | null;
    expiresAt: string;
  } | null>(null);
  const [inspectError, setInspectError] = useState<string | null>(
    token ? null : 'Token aktivasi akun tidak ditemukan pada URL.',
  );

  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/v1/auth/invitations/${encodeURIComponent(token)}`);
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok) {
          setInspectError(data.error || 'Tautan undangan tidak valid atau kedaluwarsa.');
          return;
        }
        setInvitation(data);
        setName(data.name || '');
      } catch {
        if (!active) return;
        setInspectError('Gagal memeriksa tautan undangan.');
      } finally {
        if (active) setInspecting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const onActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validatePasswordStrength(password);
    if (!check.valid) {
      toast.error(check.error!);
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/auth/invitations/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password, name: name.trim() || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Aktivasi akun gagal.');
      toast.success(data.message || 'Akun berhasil diaktivasi. Silakan masuk.');
      navigate('/login');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengaktivasi akun.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardShell
      eyebrow="Aktivasi Undangan Resmi"
      title="Aktivasi Akun LIMENA"
      description="Tetapkan kata sandi Anda untuk mengaktifkan akses portal yang diterbitkan oleh administrator LIMENA."
    >
      <SeoHead
        title="Aktivasi Akun Undangan — LIMENA"
        description="Aktivasi akun Writer atau Admin melalui undangan resmi LIMENA."
        canonicalPath="/aktivasi"
      />
      {inspecting ? (
        <p className="text-sm text-[#5C5855] py-4">Memeriksa tautan undangan...</p>
      ) : inspectError || !invitation ? (
        <div className="space-y-4">
          <div className="border border-[#6B1D2A] bg-[#F7F5F0] p-4 text-sm text-[#6B1D2A]">
            {inspectError || 'Undangan tidak tersedia.'}
          </div>
          <Button variant="outline" className="w-full" asChild>
            <Link to="/login">Kembali ke Halaman Login</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={onActivate} className="space-y-4">
          <div className="border border-[#141414] bg-[#F7F5F0] p-4 space-y-1 text-xs">
            <p className="font-mono uppercase tracking-[0.1em] text-[#6B1D2A]">
              Jenis Akun: {invitation.invitationType}
              {invitation.departmentCode ? ` · ${invitation.departmentCode}` : ''}
            </p>
            <p className="font-semibold text-[#141414]">{invitation.email}</p>
            <p className="text-[#5C5855]">
              Berlaku hingga {new Date(invitation.expiresAt).toLocaleString('id-ID')}
            </p>
          </div>

          <div>
            <Label htmlFor="act-name">Nama Lengkap</Label>
            <Input
              id="act-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="act-pass">Buat Kata Sandi</Label>
            <Input
              id="act-pass"
              type="password"
              required
              placeholder="Min. 8 karakter (huruf + angka)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="act-confirm">Konfirmasi Kata Sandi</Label>
            <Input
              id="act-confirm"
              type="password"
              required
              placeholder="Ulangi kata sandi"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          <Button type="submit" variant="default" className="w-full" disabled={submitting}>
            <KeyRound className="h-4 w-4" />
            {submitting ? 'Mengaktifkan Akun...' : 'Aktifkan Akun Sekarang'}
          </Button>
        </form>
      )}
    </AuthCardShell>
  );
}

export function SuperadminSetupPage() {
  const { applyAuthenticatedSession } = useAuth();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [initialized, setInitialized] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [enableTwoFactor, setEnableTwoFactor] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [totpSetup, setTotpSetup] = useState<{
    secret: string;
    otpauthUri: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/v1/auth/superadmin-status');
        const data = await res.json().catch(() => ({ initialized: true }));
        if (!active) return;
        setInitialized(Boolean(data.initialized));
      } finally {
        if (active) setChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validatePasswordStrength(password);
    if (!check.valid) {
      toast.error(check.error!);
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/auth/superadmin-setup', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          phone: phone || undefined,
          password,
          enableTwoFactor,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Setup awal Superadmin gagal.');
      if (data.token) {
        await applyAuthenticatedSession(data.token);
      }
      toast.success('Akun Superadmin utama berhasil dibuat dan setup dikunci permanen.');
      if (data.totpSetup) {
        setTotpSetup(data.totpSetup);
      } else {
        navigate('/superadmin');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menjalankan setup.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardShell
      eyebrow="Bootstrap Otoritas Utama"
      title="Setup Awal Superadmin"
      description="Prosedur satu kali untuk mendaftarkan Superadmin pertama PT Lintas Menara Nalar. Halaman ini otomatis terkunci setelah akun Superadmin pertama dibuat."
    >
      <SeoHead
        title="Setup Awal Superadmin — LIMENA"
        description="Registrasi awal otoritas Superadmin sistem LIMENA."
        canonicalPath="/setup-superadmin"
      />

      {checking ? (
        <p className="text-sm text-[#5C5855] py-4">Memeriksa status inisialisasi...</p>
      ) : totpSetup ? (
        <div className="space-y-4">
          <div className="border border-[#141414] bg-[#F7F5F0] p-4 space-y-2 text-xs">
            <p className="font-semibold text-[#141414]">
              Simpan Secret 2FA TOTP Anda (Opsional di Console Superadmin)
            </p>
            <p className="font-mono break-all text-[#6B1D2A]">{totpSetup.secret}</p>
            <p className="text-[#5C5855] break-all">URI: {totpSetup.otpauthUri}</p>
          </div>
          <Button variant="default" className="w-full" onClick={() => navigate('/superadmin')}>
            Buka Console Superadmin
          </Button>
        </div>
      ) : initialized ? (
        <div className="space-y-4">
          <div className="border border-[#141414] bg-[#F7F5F0] p-5 space-y-2">
            <div className="flex items-center gap-2 text-[#141414] font-semibold text-sm">
              <Lock className="h-4 w-4 text-[#6B1D2A]" />
              Setup Awal Sudah Terkunci
            </div>
            <p className="text-xs text-[#5C5855] leading-relaxed">
              Sistem LIMENA telah memiliki akun Superadmin aktif. Demi keamanan, pembuatan Superadmin baru hanya dapat dilakukan dari Console Superadmin.
            </p>
          </div>
          <Button variant="default" className="w-full" asChild>
            <Link to="/login">Masuk ke Sistem</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSetup} className="space-y-4">
          <div>
            <Label htmlFor="sa-name">Nama Lengkap Superadmin</Label>
            <Input
              id="sa-name"
              required
              placeholder="Direktur Utama / Principal Authority"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="sa-email">Email Resmi Superadmin</Label>
            <Input
              id="sa-email"
              type="email"
              required
              placeholder="superadmin@limena.id"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="sa-phone">Nomor Telepon (Opsional)</Label>
            <Input
              id="sa-phone"
              placeholder="0812..."
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="sa-pass">Kata Sandi Kuat</Label>
            <Input
              id="sa-pass"
              type="password"
              required
              placeholder="Min. 8 karakter (huruf + angka)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="sa-confirm">Konfirmasi Kata Sandi</Label>
            <Input
              id="sa-confirm"
              type="password"
              required
              placeholder="Ulangi kata sandi"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
          <label className="flex items-start gap-2.5 text-xs text-[#141414] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={enableTwoFactor}
              onChange={(e) => setEnableTwoFactor(e.target.checked)}
              className="mt-0.5 accent-[#6B1D2A]"
            />
            <span>Siapkan secret autentikasi dua faktor (2FA TOTP) setelah akun terbuat.</span>
          </label>
          <Button type="submit" variant="default" className="w-full" disabled={submitting}>
            <ShieldCheck className="h-4 w-4" />
            {submitting ? 'Membuat Superadmin...' : 'Daftarkan Superadmin Utama'}
          </Button>
        </form>
      )}
    </AuthCardShell>
  );
}
