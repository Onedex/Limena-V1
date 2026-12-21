import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import { CheckCircle2, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth, type RegisterCustomerResult } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Input, Label } from '../components/ui/primitives';
import { SeoHead } from '../components/SeoHead';
import { LimenaLogo } from '../components/LimenaLogo';

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.'),
    email: z.string().trim().email('Masukkan alamat email yang valid.'),
    phone: z.string().trim().optional(),
    organizationName: z.string().trim().optional(),
    password: z
      .string()
      .min(8, 'Kata sandi minimal 8 karakter.')
      .refine((v) => /[A-Za-z]/.test(v) && /[0-9]/.test(v), {
        message: 'Kata sandi wajib mengombinasikan huruf dan angka.',
      }),
    confirmPassword: z.string().min(8, 'Konfirmasi kata sandi wajib diisi.'),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Konfirmasi kata sandi tidak cocok.',
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { registerCustomer } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState<RegisterCustomerResult | null>(null);
  const [resending, setResending] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      organizationName: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setSubmitting(true);
    try {
      const result = await registerCustomer({
        name: values.name,
        email: values.email,
        password: values.password,
        phone: values.phone || undefined,
        organizationName: values.organizationName || undefined,
      });
      setRegistered(result);
      setPreviewUrl(result.verificationUrlPreview ?? null);
      toast.success('Akun Customer dibuat. Silakan verifikasi email Anda.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Pendaftaran gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!registered?.user?.email) return;
    setResending(true);
    try {
      const res = await fetch('/api/v1/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: registered.user.email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim ulang verifikasi.');
      if (data.verificationUrlPreview) {
        setPreviewUrl(data.verificationUrlPreview);
      }
      toast.success('Tautan verifikasi email baru telah diterbitkan.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim ulang.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <SeoHead
        title="Daftar Akun Customer — LIMENA"
        description="Buat akun Pelanggan (Customer) LIMENA untuk memesan buku resmi dan mengajukan layanan penerbitan Limena Karya."
        canonicalPath="/register"
      />

      <div className="border border-[#141414] border-t-2 border-t-[#6B1D2A] bg-[#FFFFFF] p-8 sm:p-9 space-y-6">
        <div className="space-y-4 pb-5 border-b border-[#D8D2C8]">
          <LimenaLogo variant="master-horizontal" width={132} />
          <div className="space-y-1.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6B1D2A]">
              Pendaftaran Pelanggan (Customer)
            </p>
            <h1 className="font-editorial text-3xl font-normal text-[#141414]">
              Buat Akun Customer
            </h1>
            <p className="text-sm text-[#5C5855]">
              Khusus untuk pembeli Toko Buku LIMENA dan klien layanan Limena Karya. Akun Penulis (Writer) dibuat oleh tim redaksi melalui undangan terpisah.
            </p>
          </div>
        </div>

        {registered ? (
          <div className="space-y-4">
            <div className="border border-[#141414] bg-[#F7F5F0] p-5 space-y-3">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-[#1E4D3B] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#141414]">
                    Pendaftaran Berhasil · Menunggu Verifikasi Email
                  </p>
                  <p className="text-xs text-[#5C5855] leading-relaxed">
                    Akun <strong>{registered.user.email}</strong> berstatus{' '}
                    <span className="font-mono text-[#141414]">PENDING_VERIFICATION</span>. Verifikasi email terlebih dahulu sebelum masuk.
                  </p>
                </div>
              </div>

              {previewUrl && (
                <div className="border-t border-[#D8D2C8] pt-3 space-y-2">
                  <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#6B1D2A]">
                    Tautan Verifikasi Langsung (Mode Pengembangan)
                  </p>
                  <Button size="sm" variant="default" className="w-full" asChild>
                    <Link to={previewUrl}>
                      <Mail className="h-3.5 w-3.5" />
                      Verifikasi Email Sekarang
                    </Link>
                  </Button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                disabled={resending}
                onClick={handleResend}
              >
                {resending ? 'Mengirim...' : 'Kirim Ulang Verifikasi'}
              </Button>
              <Button type="button" variant="outline" className="flex-1" asChild>
                <Link to="/login">Ke Halaman Masuk</Link>
              </Button>
            </div>
          </div>
        ) : (
          <>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <Label htmlFor="reg-name">Nama Lengkap</Label>
                <Input
                  id="reg-name"
                  placeholder="Nama lengkap Anda"
                  {...form.register('name')}
                />
                {form.formState.errors.name && (
                  <p className="mt-1 text-xs text-[#6B1D2A]">
                    {form.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="reg-email">Alamat Email</Label>
                <Input
                  id="reg-email"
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="reg-phone">Telepon / WA (Opsional)</Label>
                  <Input
                    id="reg-phone"
                    placeholder="0812..."
                    {...form.register('phone')}
                  />
                </div>
                <div>
                  <Label htmlFor="reg-org">Instansi (Opsional)</Label>
                  <Input
                    id="reg-org"
                    placeholder="Perusahaan / Kampus"
                    {...form.register('organizationName')}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="reg-password">Kata Sandi</Label>
                <Input
                  id="reg-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Min. 8 karakter (huruf + angka)"
                  {...form.register('password')}
                />
                {form.formState.errors.password && (
                  <p className="mt-1 text-xs text-[#6B1D2A]">
                    {form.formState.errors.password.message}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="reg-confirm">Konfirmasi Kata Sandi</Label>
                <Input
                  id="reg-confirm"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Ulangi kata sandi"
                  {...form.register('confirmPassword')}
                />
                {form.formState.errors.confirmPassword && (
                  <p className="mt-1 text-xs text-[#6B1D2A]">
                    {form.formState.errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                variant="default"
                className="w-full"
                disabled={submitting}
              >
                {submitting ? 'Mendaftarkan...' : 'Daftar Akun Customer'}
              </Button>
            </form>

            <p className="text-center text-xs text-[#5C5855] pt-2 border-t border-[#D8D2C8]">
              Sudah memiliki akun?{' '}
              <Link
                to="/login"
                className="font-semibold text-[#141414] underline underline-offset-4 decoration-[#6B1D2A] hover:text-[#6B1D2A]"
              >
                Masuk sekarang
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
