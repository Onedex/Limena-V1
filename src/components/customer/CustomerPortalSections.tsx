import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Award,
  CheckCircle2,
  Eye,
  KeyRound,
  MessageSquare,
  Printer,
  Save,
  Send,
  Sparkles,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { formatIdr } from '../../lib/domain';
import { CERTIFICATE_TYPES } from '../../lib/operationsDomain';
import { Button } from '../ui/button';
import { Input, Label, Textarea } from '../ui/primitives';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { FormField, StatusBadge } from '../ds';
import { EmptyState, ErrorState, LoadingState } from '../StateViews';

function formatShortDate(v: string | Date | null | undefined) {
  if (!v) return '-';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

// ============================================================
// 1. PROFIL SAYA & UBAH PASSWORD
// ============================================================
export function CustomerProfileSection() {
  const queryClient = useQueryClient();
  const profileQuery = useQuery({
    queryKey: ['customer-profile'],
    queryFn: async () => {
      const res = await authFetch('/api/customer/profile');
      if (!res.ok) throw new Error('Gagal memuat profil pelanggan.');
      return res.json();
    },
  });

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [province, setProvince] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [taxId, setTaxId] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    if (!profileQuery.data) return;
    const { user, profile } = profileQuery.data;
    setName(user?.name || '');
    setPhone(user?.phone || '');
    setOrganizationName(profile?.organizationName || '');
    setAddress(profile?.address || '');
    setCity(profile?.city || '');
    setProvince(profile?.province || '');
    setPostalCode(profile?.postalCode || '');
    setTaxId(profile?.taxId || '');
  }, [profileQuery.data]);

  const updateProfileMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/customer/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          phone: phone || null,
          organizationName: organizationName || null,
          address: address || null,
          city: city || null,
          province: province || null,
          postalCode: postalCode || null,
          taxId: taxId || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan profil.');
      return data;
    },
    onSuccess: () => {
      toast.success('Profil pelanggan berhasil disimpan.');
      queryClient.invalidateQueries({ queryKey: ['customer-profile'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const changePasswordMutation = useMutation({
    mutationFn: async () => {
      if (newPassword !== confirmPassword) {
        throw new Error('Konfirmasi kata sandi baru tidak cocok.');
      }
      const res = await authFetch('/api/v1/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengganti kata sandi.');
      return data;
    },
    onSuccess: () => {
      toast.success('Kata sandi berhasil diperbarui.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (profileQuery.isLoading) return <LoadingState label="Memuat profil..." />;
  if (profileQuery.isError) {
    return (
      <ErrorState
        message="Gagal memuat data profil pelanggan."
        onRetry={() => profileQuery.refetch()}
      />
    );
  }

  const user = profileQuery.data?.user;
  const profile = profileQuery.data?.profile;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-5">
        <div className="border-b border-[#D8D2C8] pb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl text-[#141414]">Identitas & Kontak Pelanggan</h2>
            <p className="text-xs text-[#5C5855] mt-0.5">
              Kode Pelanggan:{' '}
              <span className="font-mono font-semibold text-[#141414]">
                {profile?.customerCode || '-'}
              </span>
            </p>
          </div>
          <StatusBadge status={user?.accountType || 'CUSTOMER'} tone="karya" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Nama Lengkap" htmlFor="cp-name" required>
            <Input id="cp-name" value={name} onChange={(e) => setName(e.target.value)} />
          </FormField>
          <FormField label="Email Akun (Permanen)" htmlFor="cp-email">
            <Input id="cp-email" value={user?.email || ''} disabled />
          </FormField>
          <FormField label="Nomor WhatsApp" htmlFor="cp-phone">
            <Input
              id="cp-phone"
              placeholder="Contoh: +62 812-3456-7890"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </FormField>
          <FormField label="Instansi / Lembaga (Opsional)" htmlFor="cp-org">
            <Input
              id="cp-org"
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
            />
          </FormField>
        </div>

        <FormField label="Alamat Lengkap" htmlFor="cp-addr">
          <Textarea
            id="cp-addr"
            rows={2}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormField label="Kota / Kabupaten" htmlFor="cp-city">
            <Input id="cp-city" value={city} onChange={(e) => setCity(e.target.value)} />
          </FormField>
          <FormField label="Provinsi" htmlFor="cp-prov">
            <Input id="cp-prov" value={province} onChange={(e) => setProvince(e.target.value)} />
          </FormField>
          <FormField label="Kode Pos" htmlFor="cp-postal">
            <Input
              id="cp-postal"
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
            />
          </FormField>
        </div>

        <FormField label="NPWP / Identitas Pajak (Opsional)" htmlFor="cp-tax">
          <Input id="cp-tax" value={taxId} onChange={(e) => setTaxId(e.target.value)} />
        </FormField>

        <div className="flex justify-end">
          <Button
            variant="default"
            disabled={!name.trim() || updateProfileMutation.isPending}
            onClick={() => updateProfileMutation.mutate()}
          >
            <Save className="h-4 w-4" />
            {updateProfileMutation.isPending ? 'Menyimpan...' : 'Simpan Profil'}
          </Button>
        </div>
      </div>

      <div className="lg:col-span-5 rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
        <div className="border-b border-[#D8D2C8] pb-3 flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[#6B1D2A]" />
          <h2 className="font-editorial text-xl text-[#141414]">Pengaturan Kata Sandi</h2>
        </div>
        <p className="text-xs text-[#5C5855]">
          Gunakan minimal 8 karakter yang memadukan huruf dan angka untuk keamanan akun Anda.
        </p>
        <FormField label="Kata Sandi Saat Ini" htmlFor="cp-cur-pw" required>
          <Input
            id="cp-cur-pw"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
        </FormField>
        <FormField label="Kata Sandi Baru" htmlFor="cp-new-pw" required>
          <Input
            id="cp-new-pw"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </FormField>
        <FormField label="Konfirmasi Kata Sandi Baru" htmlFor="cp-conf-pw" required>
          <Input
            id="cp-conf-pw"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </FormField>
        <Button
          variant="outline"
          className="w-full"
          disabled={
            !currentPassword ||
            newPassword.length < 8 ||
            changePasswordMutation.isPending
          }
          onClick={() => changePasswordMutation.mutate()}
        >
          {changePasswordMutation.isPending ? 'Memperbarui...' : 'Perbarui Kata Sandi'}
        </Button>
      </div>
    </div>
  );
}

// ============================================================
// 2. KATALOG LAYANAN (READ-ONLY DARI KATALOG RESMI LIMENA KARYA)
// ============================================================
export function CustomerCatalogSection({
  services,
  onSelectService,
}: {
  services: any[];
  onSelectService: (serviceId: number) => void;
}) {
  if (!services || services.length === 0) {
    return (
      <EmptyState
        title="Katalog layanan belum tersedia"
        description="Silakan periksa kembali beberapa saat lagi atau hubungi Admin Limena Karya."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-none border border-[#D8D2C8] bg-[#F7F5F0] p-5">
        <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#6B1D2A]">
          Katalog Resmi Limena Karya
        </p>
        <h2 className="font-editorial text-2xl text-[#141414] mt-1">
          Paket Penerbitan, Penulisan & Layanan Editorial
        </h2>
        <p className="text-xs text-[#5C5855] mt-1">
          Seluruh tarif, paket, dan add-on diambil langsung dari skema resmi Limena Karya yang berlaku.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {services.map((svc) => (
          <div
            key={svc.id}
            className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#6B1D2A]">
                    {svc.code}
                  </span>
                  <h3 className="font-editorial text-xl text-[#141414] mt-0.5">
                    {svc.name}
                  </h3>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[11px] text-[#5C5855]">Mulai dari</p>
                  <p className="text-lg font-semibold text-[#141414] tabular-nums">
                    {formatIdr(svc.basePriceIdr)}
                  </p>
                </div>
              </div>
              <p className="text-sm text-[#5C5855] leading-relaxed">{svc.description}</p>

              {Array.isArray(svc.packages) && svc.packages.length > 0 && (
                <div className="border-t border-[#D8D2C8] pt-3 space-y-2">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#5C5855]">
                    Paket & Fasilitas ({svc.packages.length})
                  </p>
                  <div className="space-y-2">
                    {svc.packages.map((pkg: any) => (
                      <div
                        key={pkg.id}
                        className="border border-[#D8D2C8] bg-[#F7F5F0]/60 p-3 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#141414]">
                            {pkg.name} ({pkg.code})
                          </p>
                          {pkg.description && (
                            <p className="text-[11px] text-[#5C5855] mt-0.5">
                              {pkg.description}
                            </p>
                          )}
                          {Array.isArray(pkg.features) && pkg.features.length > 0 && (
                            <ul className="mt-1.5 space-y-0.5 text-[11px] text-[#5C5855]">
                              {pkg.features.slice(0, 4).map((f: string) => (
                                <li key={f} className="flex items-start gap-1.5">
                                  <CheckCircle2 className="h-3 w-3 mt-0.5 shrink-0 text-[#1E4D3B]" />
                                  <span>{f}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <p className="font-mono text-xs font-semibold text-[#6B1D2A] tabular-nums shrink-0">
                          {formatIdr(pkg.priceIdr)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(svc.addons) && svc.addons.length > 0 && (
                <div className="border-t border-[#D8D2C8] pt-3">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#5C5855] mb-1.5">
                    Add-on Tersedia ({svc.addons.length})
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {svc.addons.slice(0, 4).map((ad: any) => (
                      <div
                        key={ad.id}
                        className="flex items-center justify-between gap-2 text-xs border border-[#D8D2C8] px-2.5 py-1.5 bg-[#FFFFFF]"
                      >
                        <span className="truncate text-[#141414]">{ad.name}</span>
                        <span className="font-mono text-[11px] text-[#5C5855] tabular-nums shrink-0">
                          +{formatIdr(ad.priceIdr)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-end border-t border-[#D8D2C8]">
              <Button variant="default" size="sm" onClick={() => onSelectService(svc.id)}>
                <Sparkles className="h-3.5 w-3.5" />
                Ajukan Layanan Ini
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// 3. KONSULTASI PENERBITAN
// ============================================================
export function CustomerConsultationsSection() {
  const queryClient = useQueryClient();
  const [manuscriptType, setManuscriptType] = useState('Non-fiksi');
  const [publishingNeed, setPublishingNeed] = useState('Terbit Penuh (P4)');
  const [pageCountEstimate, setPageCountEstimate] = useState('');
  const [message, setMessage] = useState('');

  const consultationsQuery = useQuery({
    queryKey: ['customer-consultations'],
    queryFn: async () => {
      const res = await authFetch('/api/customer/consultations');
      if (!res.ok) throw new Error('Gagal memuat riwayat konsultasi.');
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/customer/consultations', {
        method: 'POST',
        body: JSON.stringify({
          manuscriptType,
          publishingNeed,
          pageCountEstimate: pageCountEstimate ? Number(pageCountEstimate) : null,
          message,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim konsultasi.');
      return data;
    },
    onSuccess: () => {
      toast.success('Konsultasi berhasil dikirim ke tim Limena Karya.');
      setMessage('');
      setPageCountEstimate('');
      queryClient.invalidateQueries({ queryKey: ['customer-consultations'] });
      queryClient.invalidateQueries({ queryKey: ['customer-dashboard'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
        <div className="border-b border-[#D8D2C8] pb-3">
          <h2 className="font-editorial text-xl text-[#141414]">Formulir Konsultasi</h2>
          <p className="text-xs text-[#5C5855] mt-0.5">
            Diskusikan naskah dan kebutuhan penerbitan Anda bersama konsultan editorial kami.
          </p>
        </div>

        <FormField label="Jenis Naskah" htmlFor="csl-type" required>
          <select
            id="csl-type"
            value={manuscriptType}
            onChange={(e) => setManuscriptType(e.target.value)}
            className="flex h-10 w-full rounded-none border border-[#D8D2C8] bg-[#FFFFFF] px-3 text-sm"
          >
            <option value="Non-fiksi">Non-fiksi / Bisnis / Populer</option>
            <option value="Fiksi">Fiksi / Sastra</option>
            <option value="Akademik">Akademik / Monograf / Buku Ajar</option>
            <option value="Biografi">Biografi / Memoar</option>
            <option value="Korporat">Buku Korporat / Profil Lembaga</option>
          </select>
        </FormField>

        <FormField label="Kebutuhan Penerbitan" htmlFor="csl-need" required>
          <select
            id="csl-need"
            value={publishingNeed}
            onChange={(e) => setPublishingNeed(e.target.value)}
            className="flex h-10 w-full rounded-none border border-[#D8D2C8] bg-[#FFFFFF] px-3 text-sm"
          >
            <option value="Terbit Penuh (P4)">Paket Terbit Penuh (P4)</option>
            <option value="Author Growth (P5)">Paket Author Growth (P5)</option>
            <option value="Cetak Terbatas (P3)">Paket Cetak Terbatas (P3)</option>
            <option value="Digital & Proof (P2)">Paket Digital & Proof (P2)</option>
            <option value="Entry Digital (P0)">Paket Entry / Digital (P0)</option>
            <option value="Ghostwriting">Jasa Ghostwriting</option>
            <option value="Konsultasi Umum">Konsultasi Umum</option>
          </select>
        </FormField>

        <FormField label="Perkiraan Jumlah Halaman" htmlFor="csl-pages">
          <Input
            id="csl-pages"
            type="number"
            min={1}
            placeholder="Contoh: 180"
            value={pageCountEstimate}
            onChange={(e) => setPageCountEstimate(e.target.value)}
          />
        </FormField>

        <FormField label="Pesan & Kebutuhan Detail" htmlFor="csl-msg" required>
          <Textarea
            id="csl-msg"
            rows={4}
            placeholder="Jelaskan kondisi naskah saat ini, target pembaca, dan jadwal terbit yang diharapkan..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </FormField>

        <Button
          variant="default"
          className="w-full"
          disabled={message.trim().length < 10 || createMutation.isPending}
          onClick={() => createMutation.mutate()}
        >
          <Send className="h-4 w-4" />
          {createMutation.isPending ? 'Mengirim...' : 'Kirim Konsultasi'}
        </Button>
      </div>

      <div className="lg:col-span-7 space-y-4">
        <h3 className="font-editorial text-xl text-[#141414]">Riwayat Konsultasi</h3>
        {consultationsQuery.isLoading && <LoadingState label="Memuat konsultasi..." />}
        {consultationsQuery.data?.consultations?.length === 0 && (
          <EmptyState
            title="Belum ada riwayat konsultasi"
            description="Konsultasi Anda beserta tanggapan konsultan Limena akan muncul di sini."
          />
        )}
        {consultationsQuery.data?.consultations?.map((item: any) => (
          <div
            key={item.id}
            className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-[#141414]">
                  {item.code}
                </span>
                <span className="text-xs text-[#5C5855]">· {formatShortDate(item.createdAt)}</span>
              </div>
              <StatusBadge status={item.status} tone={item.adminReply ? 'karya' : 'gold'} />
            </div>
            <p className="text-sm font-semibold text-[#141414]">
              {item.publishingNeed} · {item.manuscriptType}
              {item.pageCountEstimate ? ` (~${item.pageCountEstimate} hlm)` : ''}
            </p>
            <p className="text-xs text-[#5C5855] whitespace-pre-wrap">{item.message}</p>
            {item.adminReply && (
              <div className="border-t border-[#D8D2C8] pt-3 bg-[#F7F5F0] p-3">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#6B1D2A]">
                  Tanggapan Tim Limena · {formatShortDate(item.repliedAt)}
                </p>
                <p className="text-xs text-[#141414] mt-1 whitespace-pre-wrap">
                  {item.adminReply}
                </p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// 4. SERTIFIKAT (DIGITAL / FISIK / HKI)
// ============================================================
export function CustomerCertificatesSection({
  endpoint = '/api/customer/certificates',
}: {
  endpoint?: string;
}) {
  const [previewCert, setPreviewCert] = useState<any | null>(null);
  const certsQuery = useQuery({
    queryKey: ['user-certificates', endpoint],
    queryFn: async () => {
      const res = await authFetch(endpoint);
      if (!res.ok) throw new Error('Gagal memuat daftar sertifikat.');
      return res.json();
    },
  });

  if (certsQuery.isLoading) return <LoadingState label="Memuat sertifikat..." />;
  if (certsQuery.isError) {
    return (
      <ErrorState
        message="Gagal memuat daftar sertifikat."
        onRetry={() => certsQuery.refetch()}
      />
    );
  }

  const list = certsQuery.data?.certificates ?? [];

  return (
    <div className="space-y-4">
      {list.length === 0 ? (
        <EmptyState
          title="Belum ada sertifikat diterbitkan"
          description="Sertifikat penerbitan digital, cetak fisik, maupun HKI yang diterbitkan Admin akan muncul di halaman ini."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {list.map((cert: any) => {
            const typeLabel =
              CERTIFICATE_TYPES.find((t) => t.id === cert.certificateType)?.label ??
              cert.certificateType;
            return (
              <div
                key={cert.id}
                className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-[#6B1D2A]">
                      {cert.certificateNumber}
                    </p>
                    <h3 className="font-editorial text-lg text-[#141414] mt-0.5">
                      {cert.title}
                    </h3>
                  </div>
                  <StatusBadge status={cert.status} tone={cert.status === 'REVOKED' ? 'coral' : 'karya'} />
                </div>
                <div className="text-xs text-[#5C5855] space-y-1">
                  <p>Jenis: {typeLabel}</p>
                  <p>Penerima: {cert.recipientName}</p>
                  <p>Imprint: Limena {cert.imprint}</p>
                  <p>Tanggal Terbit: {cert.issueDate}</p>
                  {cert.isbnOrHkiNumber && (
                    <p className="font-mono text-[#141414]">
                      ISBN / HKI: {cert.isbnOrHkiNumber}
                    </p>
                  )}
                  {cert.shippingTracking && (
                    <p className="font-mono text-[#6B1D2A]">
                      Resi Pengiriman Fisik: {cert.shippingTracking}
                    </p>
                  )}
                </div>
                <div className="pt-2 flex justify-end border-t border-[#D8D2C8]">
                  <Button size="sm" variant="outline" onClick={() => setPreviewCert(cert)}>
                    <Eye className="h-3.5 w-3.5" />
                    Lihat & Cetak Sertifikat
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={Boolean(previewCert)} onOpenChange={(o) => !o && setPreviewCert(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Pratinjau Sertifikat Resmi LIMENA</DialogTitle>
            <DialogDescription>
              Nomor Sertifikat: {previewCert?.certificateNumber}
            </DialogDescription>
          </DialogHeader>
          {previewCert && (
            <div className="space-y-4">
              <div
                className={`p-8 border-2 text-center space-y-4 ${
                  previewCert.templateStyle === 'MAROON_HERITAGE'
                    ? 'border-[#6B1D2A] bg-[#F7F5F0]'
                    : 'border-[#141414] bg-[#FFFFFF]'
                }`}
              >
                <div className="border border-[#D8D2C8] p-6 space-y-4">
                  <Award className="h-8 w-8 mx-auto text-[#6B1D2A]" />
                  <p className="font-mono text-[11px] tracking-[0.25em] uppercase text-[#6B1D2A]">
                    PT Lintas Menara Nalar · Limena {previewCert.imprint}
                  </p>
                  <h2 className="font-editorial text-2xl sm:text-3xl text-[#141414]">
                    {previewCert.title}
                  </h2>
                  {previewCert.subtitle && (
                    <p className="text-sm text-[#5C5855]">{previewCert.subtitle}</p>
                  )}
                  <div className="py-3 border-y border-[#D8D2C8]">
                    <p className="text-xs uppercase tracking-widest text-[#5C5855]">
                      Diberikan Kepada
                    </p>
                    <p className="font-editorial text-2xl text-[#141414] mt-1">
                      {previewCert.recipientName}
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-between text-xs text-[#5C5855] pt-2 gap-3">
                    <span className="font-mono">No: {previewCert.certificateNumber}</span>
                    {previewCert.isbnOrHkiNumber && (
                      <span className="font-mono">Ref: {previewCert.isbnOrHkiNumber}</span>
                    )}
                    <span>Diterbitkan: {previewCert.issueDate}</span>
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" />
                  Cetak / Simpan PDF
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ============================================================
// 5. BANTUAN / TIKET KOMUNIKASI DENGAN ADMIN
// ============================================================
export function CustomerSupportSection() {
  const queryClient = useQueryClient();
  const [category, setCategory] = useState<'GENERAL' | 'ORDER' | 'PAYMENT' | 'TECHNICAL'>(
    'GENERAL',
  );
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const supportQuery = useQuery({
    queryKey: ['customer-support'],
    queryFn: async () => {
      const res = await authFetch('/api/customer/support');
      if (!res.ok) throw new Error('Gagal memuat riwayat bantuan.');
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/customer/support', {
        method: 'POST',
        body: JSON.stringify({ category, subject, message }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim pesan bantuan.');
      return data;
    },
    onSuccess: () => {
      toast.success('Pesan bantuan dikirim. Admin akan menanggapi melalui portal.');
      setSubject('');
      setMessage('');
      queryClient.invalidateQueries({ queryKey: ['customer-support'] });
      queryClient.invalidateQueries({ queryKey: ['customer-dashboard'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
        <div className="border-b border-[#D8D2C8] pb-3 flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#6B1D2A]" />
          <h2 className="font-editorial text-xl text-[#141414]">Pusat Bantuan Pelanggan</h2>
        </div>

        <FormField label="Kategori Bantuan" htmlFor="sup-cat" required>
          <select
            id="sup-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value as any)}
            className="flex h-10 w-full rounded-none border border-[#D8D2C8] bg-[#FFFFFF] px-3 text-sm"
          >
            <option value="GENERAL">Pertanyaan Umum</option>
            <option value="ORDER">Pesanan & Pengiriman</option>
            <option value="PAYMENT">Pembayaran & Invoice</option>
            <option value="TECHNICAL">Kendala Teknis / Berkas</option>
          </select>
        </FormField>

        <FormField label="Subjek" htmlFor="sup-sub" required>
          <Input
            id="sup-sub"
            placeholder="Ringkasan kendala atau pertanyaan Anda"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />
        </FormField>

        <FormField label="Pesan untuk Admin" htmlFor="sup-msg" required>
          <Textarea
            id="sup-msg"
            rows={4}
            placeholder="Tuliskan detail pertanyaan atau nomor pesanan terkait..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </FormField>

        <Button
          variant="default"
          className="w-full"
          disabled={
            subject.trim().length < 3 ||
            message.trim().length < 8 ||
            createMutation.isPending
          }
          onClick={() => createMutation.mutate()}
        >
          <Send className="h-4 w-4" />
          {createMutation.isPending ? 'Mengirim...' : 'Kirim Pesan Bantuan'}
        </Button>
      </div>

      <div className="lg:col-span-7 space-y-4">
        <h3 className="font-editorial text-xl text-[#141414]">Riwayat Pesan Bantuan</h3>
        {supportQuery.isLoading && <LoadingState label="Memuat riwayat bantuan..." />}
        {supportQuery.data?.messages?.length === 0 && (
          <EmptyState
            title="Belum ada tiket bantuan"
            description="Gunakan formulir di samping bila memerlukan bantuan dari tim Admin LIMENA."
          />
        )}
        {supportQuery.data?.messages?.map((item: any) => (
          <div
            key={item.id}
            className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-[#141414]">
                  {item.code}
                </span>
                <span className="text-xs text-[#5C5855]">· {item.category}</span>
              </div>
              <StatusBadge status={item.status} tone={item.adminReply ? 'karya' : 'gold'} />
            </div>
            <p className="text-sm font-semibold text-[#141414]">{item.subject}</p>
            <p className="text-xs text-[#5C5855] whitespace-pre-wrap">{item.message}</p>
            {item.adminReply && (
              <div className="border-t border-[#D8D2C8] pt-3 bg-[#F7F5F0] p-3">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#6B1D2A]">
                  Balasan Admin · {formatShortDate(item.repliedAt)}
                </p>
                <p className="text-xs text-[#141414] mt-1 whitespace-pre-wrap">
                  {item.adminReply}
                </p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
