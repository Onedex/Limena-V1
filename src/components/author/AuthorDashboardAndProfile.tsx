import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCheck,
  Camera,
  ClipboardList,
  FilePlus2,
  KeyRound,
  Mail,
  Save,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { formatIdr } from '../../lib/domain';
import { getAuthorFacingStatusMeta } from '../../lib/authorPortalDomain';
import { Button } from '../ui/button';
import { Input, Textarea } from '../ui/primitives';
import { FormField, StatusBadge } from '../ds';
import { EmptyState, ErrorState, LoadingState } from '../StateViews';
import { uploadAuthorFile } from './authorUpload';

function formatShortDate(value: string | Date | null | undefined) {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function AuthorDashboardSection({
  onNavigateTab,
}: {
  onNavigateTab: (tab: string) => void;
}) {
  const queryClient = useQueryClient();

  const dashboardQuery = useQuery({
    queryKey: ['author-portal-dashboard'],
    queryFn: async () => {
      const res = await authFetch('/api/author-portal/dashboard');
      if (!res.ok) throw new Error('Gagal memuat ringkasan dashboard penulis.');
      return res.json();
    },
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await authFetch(`/api/author-portal/notifications/${id}/read`, {
        method: 'PATCH',
      });
      if (!res.ok) throw new Error('Gagal menandai notifikasi.');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['author-portal-dashboard'] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/author-portal/notifications/read-all', {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Gagal menandai semua notifikasi.');
      return res.json();
    },
    onSuccess: () => {
      toast.success('Semua notifikasi ditandai sudah dibaca.');
      queryClient.invalidateQueries({ queryKey: ['author-portal-dashboard'] });
    },
  });

  if (dashboardQuery.isLoading) {
    return <LoadingState label="Memuat ringkasan penulis..." rows={4} />;
  }
  if (dashboardQuery.isError || !dashboardQuery.data) {
    return (
      <ErrorState
        message="Gagal memuat ringkasan dashboard penulis."
        onRetry={() => dashboardQuery.refetch()}
      />
    );
  }

  const {
    metrics,
    assignmentMetrics,
    recentAssignments = [],
    recentSubmissions,
    notifications,
    unreadCount,
  } = dashboardQuery.data;

  const kpiCards = [
    {
      label: 'Penugasan Aktif',
      value: assignmentMetrics?.activeAssignments ?? 0,
      hint: assignmentMetrics?.nearestDeadline
        ? `Deadline terdekat: ${assignmentMetrics.nearestDeadline}`
        : 'Tidak ada tenggat aktif',
      accent: 'text-[#6B1D2A]',
      tab: 'assignments',
    },
    {
      label: 'Total Honorarium & Komisi',
      value: formatIdr(assignmentMetrics?.totalHonorariumIdr ?? 0),
      hint: `Menunggu cair: ${formatIdr(assignmentMetrics?.pendingHonorariumIdr ?? 0)}`,
      accent: 'text-[#141414]',
      tab: 'finance',
    },
    {
      label: 'Pengajuan dalam Review',
      value: metrics.inReviewCount,
      hint: 'Terkirim & dikurasi editor',
      accent: 'text-[#6B1D2A]',
      tab: 'editorial',
    },
    {
      label: 'Memerlukan Revisi',
      value: metrics.revisionRequiredCount,
      hint: 'Menunggu unggahan versi baru',
      accent: 'text-[#4A121C]',
      tab: 'editorial',
    },
    {
      label: 'Produksi & Kontrak',
      value: metrics.inProductionCount + metrics.acceptedCount,
      hint: `${metrics.acceptedCount} diterima · ${metrics.inProductionCount} produksi`,
      accent: 'text-[#141414]',
      tab: 'contracts',
    },
    {
      label: 'Buku & Karya Terbit',
      value: metrics.publishedBooksCount,
      hint: `${assignmentMetrics?.completedAssignments ?? 0} penugasan selesai`,
      accent: 'text-[#6B1D2A]',
      tab: 'portfolio',
    },
  ];

  return (
    <div className="space-y-8">
      {/* 6 balanced KPI cards (3x2 desktop, 2x3 tablet, 1x6 mobile) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpiCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => onNavigateTab(card.tab)}
            className="text-left rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 hover:border-[#6B1D2A]/50 transition-colors cursor-pointer"
          >
            <p className="text-xs font-medium text-[#5C5855]">{card.label}</p>
            <p
              className={`mt-2 text-2xl sm:text-3xl font-semibold tabular-nums tracking-tight ${card.accent}`}
            >
              {card.value}
            </p>
            <p className="mt-1 text-xs text-[#5C5855] tabular-nums">{card.hint}</p>
          </button>
        ))}
      </div>

      {/* Quick Action Bar */}
      <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-editorial text-xl font-normal text-[#141414]">
            Workspace Mitra Limena Karya
          </h2>
          <p className="text-xs text-[#5C5855] mt-0.5">
            Pantau status produksi buku, layanan aktif, penugasan, unggahan draf PDF/DOCX, serta honorarium dan royalti Anda.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => onNavigateTab('assignments')}>
            <ClipboardList className="h-4 w-4" />
            Lihat Penugasan
          </Button>
          <Button variant="default" onClick={() => onNavigateTab('submit')}>
            <FilePlus2 className="h-4 w-4" />
            Unggah Draf Proyek
          </Button>
        </div>
      </div>

      {/* Active Assignments Snapshot */}
      {recentAssignments.length > 0 && (
        <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF]">
          <div className="px-5 sm:px-6 py-4 border-b border-[#D8D2C8] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#6B1D2A]" />
              <h2 className="font-editorial text-xl font-normal text-[#141414]">
                Penugasan Penulisan Terbaru
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('assignments')}
              className="text-xs font-medium text-[#6B1D2A] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Kelola penugasan</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
          <div className="divide-y divide-[#D8D2C8]">
            {recentAssignments.map((a: any) => (
              <div
                key={a.id}
                className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs text-[#5C5855]">
                    {a.code} · {a.category} · Tenggat {a.deadline || 'Fleksibel'}
                  </p>
                  <p className="font-editorial text-lg font-normal text-[#141414] truncate">
                    {a.title}
                  </p>
                  <p className="text-xs text-[#5C5855] tabular-nums">
                    Honorarium {formatIdr(Number(a.honorariumIdr || 0) + Number(a.commissionAmountIdr || 0))}
                  </p>
                </div>
                <StatusBadge
                  status={a.status}
                  tone={a.status === 'COMPLETED' || a.status === 'APPROVED' ? 'karya' : a.status === 'REVISION_REQUESTED' ? 'gold' : 'sky'}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Submissions + Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-none border border-[#D8D2C8] bg-[#FFFFFF]">
          <div className="px-5 sm:px-6 py-4 border-b border-[#D8D2C8] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-editorial text-xl font-normal text-[#141414]">
                Proyek &amp; Naskah Terbaru
              </h2>
              <p className="text-xs text-[#5C5855]">
                Pembaruan terakhir dari status produksi Anda
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('editorial')}
              className="text-xs font-medium text-[#6B1D2A] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Lihat semua</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
          {recentSubmissions.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="Belum ada draf proyek"
                description="Mulai unggah draf pertama Anda melalui menu Unggah Draf."
              />
            </div>
          ) : (
            <div className="divide-y divide-[#D8D2C8]">
              {recentSubmissions.map((ms: any) => {
                const statusMeta = getAuthorFacingStatusMeta(ms.status);
                return (
                  <div
                    key={ms.id}
                    className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-[#5C5855]">
                        {ms.code} · {ms.genre}
                      </p>
                      <p className="font-editorial text-lg font-normal text-[#141414] truncate">
                        {ms.title}
                      </p>
                      <p className="text-xs text-[#5C5855]">
                        Diperbarui {formatShortDate(ms.updatedAt)}
                      </p>
                    </div>
                    <StatusBadge
                      status={ms.status}
                      label={statusMeta.label}
                      tone={statusMeta.tone}
                      className="self-start sm:self-auto"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-none border border-[#D8D2C8] bg-[#FFFFFF]">
          <div className="px-5 sm:px-6 py-4 border-b border-[#D8D2C8] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Bell className="h-4 w-4 text-[#6B1D2A] shrink-0" />
              <h2 className="font-editorial text-xl font-normal text-[#141414] whitespace-nowrap">
                Notifikasi
              </h2>
              {unreadCount > 0 && (
                <span className="font-mono text-xs font-semibold text-[#6B1D2A] tabular-nums shrink-0">
                  ({unreadCount})
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllReadMutation.mutate()}
                disabled={markAllReadMutation.isPending}
                className="text-xs font-medium text-[#5C5855] hover:text-[#141414] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5 shrink-0" />
                <span>Tandai dibaca</span>
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <div className="p-6 text-center text-sm text-[#5C5855]">
              Belum ada notifikasi baru.
            </div>
          ) : (
            <div className="divide-y divide-[#D8D2C8] max-h-[380px] overflow-y-auto">
              {notifications.map((n: any) => (
                <div
                  key={n.id}
                  className={`px-5 py-4 space-y-1.5 ${
                    n.isRead ? 'bg-[#FFFFFF]' : 'bg-[#6B1D2A]/[0.03]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-[#141414]">
                      {n.title}
                    </p>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => markReadMutation.mutate(n.id)}
                        className="text-[11px] font-medium text-[#6B1D2A] hover:underline shrink-0 cursor-pointer"
                      >
                        Baca
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[#5C5855] leading-relaxed">
                    {n.message}
                  </p>
                  <p className="text-[11px] text-[#5C5855]">
                    {formatShortDate(n.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function AuthorProfileSection() {
  const queryClient = useQueryClient();
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const profileQuery = useQuery({
    queryKey: ['author-portal-profile'],
    queryFn: async () => {
      const res = await authFetch('/api/author-portal/profile');
      if (!res.ok) throw new Error('Gagal memuat profil penulis.');
      return res.json();
    },
  });

  const [formState, setFormState] = useState({
    fullName: '',
    email: '',
    phone: '',
    avatarUrl: '',
    avatarAssetId: null as number | null,
    biography: '',
    education: '',
    occupation: '',
    affiliation: '',
    expertise: '',
    genreFocus: '',
    writingExperience: '',
    website: '',
    instagram: '',
    linkedin: '',
    x: '',
    goodreads: '',
  });

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    const p = profileQuery.data?.profile;
    if (!p) return;
    setFormState({
      fullName: p.fullName || '',
      email: p.email || '',
      phone: p.phone || '',
      avatarUrl: p.avatarUrl || '',
      avatarAssetId: p.avatarAssetId ?? null,
      biography: p.biography || '',
      education: p.education || '',
      occupation: p.occupation || '',
      affiliation: p.affiliation || '',
      expertise: p.expertise || '',
      genreFocus: p.genreFocus || '',
      writingExperience: p.writingExperience || '',
      website: p.socialLinks?.website || '',
      instagram: p.socialLinks?.instagram || '',
      linkedin: p.socialLinks?.linkedin || '',
      x: p.socialLinks?.x || '',
      goodreads: p.socialLinks?.goodreads || '',
    });
  }, [profileQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/author-portal/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: formState.fullName,
          phone: formState.phone || null,
          avatarUrl: formState.avatarUrl || null,
          avatarAssetId: formState.avatarAssetId,
          biography: formState.biography || null,
          education: formState.education || null,
          occupation: formState.occupation || null,
          affiliation: formState.affiliation || null,
          expertise: formState.expertise || null,
          genreFocus: formState.genreFocus || null,
          writingExperience: formState.writingExperience || null,
          socialLinks: {
            website: formState.website,
            instagram: formState.instagram,
            linkedin: formState.linkedin,
            x: formState.x,
            goodreads: formState.goodreads,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan profil.');
      return data;
    },
    onSuccess: () => {
      toast.success('Profil penulis berhasil diperbarui.');
      queryClient.invalidateQueries({ queryKey: ['author-portal-profile'] });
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
      if (!res.ok) throw new Error(data.error || 'Gagal mengubah kata sandi.');
      return data;
    },
    onSuccess: () => {
      toast.success('Kata sandi akun berhasil diperbarui.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const uploaded = await uploadAuthorFile(file, 'AUTHOR_AVATAR');
      setFormState((s) => ({
        ...s,
        avatarUrl: uploaded.url,
        avatarAssetId: uploaded.id,
      }));
      toast.success('Foto profil berhasil diunggah. Jangan lupa klik Simpan Profil.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  if (profileQuery.isLoading) {
    return <LoadingState label="Memuat profil penulis..." rows={4} />;
  }
  if (profileQuery.isError) {
    return (
      <ErrorState
        message="Gagal memuat profil penulis."
        onRetry={() => profileQuery.refetch()}
      />
    );
  }

  const initials = (formState.fullName || 'P')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        saveMutation.mutate();
      }}
      className="space-y-6"
    >
      <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[#D8D2C8]">
          <div className="relative h-20 w-20 rounded-none overflow-hidden border border-[#141414] bg-[#141414] text-[#F7F5F0] flex items-center justify-center shrink-0">
            {formState.avatarUrl ? (
              <img
                src={formState.avatarUrl}
                alt={formState.fullName || 'Foto penulis'}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="font-editorial text-2xl font-normal">
                {initials}
              </span>
            )}
          </div>
          <div className="space-y-2">
            <h2 className="font-editorial text-xl font-normal text-[#141414]">
              Identitas & Foto Profil Penulis
            </h2>
            <p className="text-xs text-[#5C5855]">
              Data ini bersifat privat kecuali nama pena dan biografi yang Anda setujui untuk halaman buku terbit.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="author-avatar-input"
                className="inline-flex items-center gap-2 rounded-none border border-[#D8D2C8] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#141414] hover:bg-[#F7F5F0] cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" />
                {uploadingAvatar ? 'Mengunggah...' : 'Unggah Foto Profil'}
              </label>
              <input
                id="author-avatar-input"
                type="file"
                accept=".png,.jpg,.jpeg,.webp"
                className="sr-only"
                onChange={handleAvatarUpload}
              />
              <span className="text-xs text-[#5C5855]">PNG, JPG, WEBP · maks. 3 MB</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <FormField label="Nama lengkap" htmlFor="prof-name" required>
            <Input
              id="prof-name"
              required
              value={formState.fullName}
              onChange={(e) =>
                setFormState((s) => ({ ...s, fullName: e.target.value }))
              }
            />
          </FormField>

          <FormField
            label="Email akun"
            htmlFor="prof-email"
            hint="Email terhubung dengan akun masuk Anda."
          >
            <div className="relative">
              <Mail className="h-4 w-4 text-[#5C5855] absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                id="prof-email"
                value={formState.email}
                readOnly
                className="pl-9 bg-[#F7F5F0] text-[#5C5855]"
              />
            </div>
          </FormField>

          <FormField label="Nomor telepon / WhatsApp" htmlFor="prof-phone">
            <Input
              id="prof-phone"
              placeholder="Contoh: +62 812 3456 7890"
              value={formState.phone}
              onChange={(e) =>
                setFormState((s) => ({ ...s, phone: e.target.value }))
              }
            />
          </FormField>

          <FormField label="Pendidikan terakhir" htmlFor="prof-edu">
            <Input
              id="prof-edu"
              placeholder="Contoh: S2 Sosiologi, Universitas Indonesia"
              value={formState.education}
              onChange={(e) =>
                setFormState((s) => ({ ...s, education: e.target.value }))
              }
            />
          </FormField>

          <FormField label="Pekerjaan / Profesi" htmlFor="prof-job">
            <Input
              id="prof-job"
              placeholder="Contoh: Peneliti & Dosen"
              value={formState.occupation}
              onChange={(e) =>
                setFormState((s) => ({ ...s, occupation: e.target.value }))
              }
            />
          </FormField>

          <FormField label="Afiliasi / Institusi" htmlFor="prof-aff">
            <Input
              id="prof-aff"
              placeholder="Contoh: Pusat Studi Kota & Arsitektur"
              value={formState.affiliation}
              onChange={(e) =>
                setFormState((s) => ({ ...s, affiliation: e.target.value }))
              }
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <FormField label="Bidang kepakaran" htmlFor="prof-exp">
            <Input
              id="prof-exp"
              placeholder="Contoh: Sosial Budaya, Humaniora, Literasi Data"
              value={formState.expertise}
              onChange={(e) =>
                setFormState((s) => ({ ...s, expertise: e.target.value }))
              }
            />
          </FormField>

          <FormField label="Bidang penulisan / Genre utama" htmlFor="prof-genre">
            <Input
              id="prof-genre"
              placeholder="Contoh: Nonfiksi Populer, Biografi, Esai Arsitektur"
              value={formState.genreFocus}
              onChange={(e) =>
                setFormState((s) => ({ ...s, genreFocus: e.target.value }))
              }
            />
          </FormField>
        </div>

        <FormField label="Biografi singkat" htmlFor="prof-bio">
          <Textarea
            id="prof-bio"
            rows={4}
            placeholder="Ceritakan latar belakang dan minat penulisan Anda..."
            value={formState.biography}
            onChange={(e) =>
              setFormState((s) => ({ ...s, biography: e.target.value }))
            }
          />
        </FormField>

        <FormField
          label="Pengalaman menulis & publikasi sebelumnya"
          htmlFor="prof-writing"
        >
          <Textarea
            id="prof-writing"
            rows={4}
            placeholder="Sebutkan buku, jurnal, esai, atau karya yang pernah dipublikasikan..."
            value={formState.writingExperience}
            onChange={(e) =>
              setFormState((s) => ({ ...s, writingExperience: e.target.value }))
            }
          />
        </FormField>
      </div>

      <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-5">
        <div>
          <h3 className="font-editorial text-lg font-normal text-[#141414]">
            Media Sosial & Website
          </h3>
          <p className="text-xs text-[#5C5855]">
            Cantumkan tautan lengkap dengan diawali https://
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <FormField label="Website / Blog Pribadi" htmlFor="prof-web">
            <Input
              id="prof-web"
              type="url"
              placeholder="https://nama-penulis.id"
              value={formState.website}
              onChange={(e) =>
                setFormState((s) => ({ ...s, website: e.target.value }))
              }
            />
          </FormField>
          <FormField label="Instagram" htmlFor="prof-ig">
            <Input
              id="prof-ig"
              type="url"
              placeholder="https://instagram.com/username"
              value={formState.instagram}
              onChange={(e) =>
                setFormState((s) => ({ ...s, instagram: e.target.value }))
              }
            />
          </FormField>
          <FormField label="LinkedIn" htmlFor="prof-li">
            <Input
              id="prof-li"
              type="url"
              placeholder="https://linkedin.com/in/username"
              value={formState.linkedin}
              onChange={(e) =>
                setFormState((s) => ({ ...s, linkedin: e.target.value }))
              }
            />
          </FormField>
          <FormField label="X / Twitter" htmlFor="prof-x">
            <Input
              id="prof-x"
              type="url"
              placeholder="https://x.com/username"
              value={formState.x}
              onChange={(e) =>
                setFormState((s) => ({ ...s, x: e.target.value }))
              }
            />
          </FormField>
          <FormField label="Goodreads" htmlFor="prof-gr">
            <Input
              id="prof-gr"
              type="url"
              placeholder="https://goodreads.com/author/..."
              value={formState.goodreads}
              onChange={(e) =>
                setFormState((s) => ({ ...s, goodreads: e.target.value }))
              }
            />
          </FormField>
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" variant="default" disabled={saveMutation.isPending}>
          <Save className="h-4 w-4" />
          {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Profil Penulis'}
        </Button>
      </div>

      {/* Password Change Section */}
      <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
        <div className="border-b border-[#D8D2C8] pb-3 flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[#6B1D2A]" />
          <h3 className="font-editorial text-lg font-normal text-[#141414]">
            Pengaturan Kata Sandi
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField label="Kata Sandi Saat Ini" htmlFor="prof-cur-pw">
            <Input
              id="prof-cur-pw"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </FormField>
          <FormField label="Kata Sandi Baru" htmlFor="prof-new-pw">
            <Input
              id="prof-new-pw"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </FormField>
          <FormField label="Konfirmasi Kata Sandi Baru" htmlFor="prof-conf-pw">
            <Input
              id="prof-conf-pw"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </FormField>
        </div>
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={
              !currentPassword ||
              newPassword.length < 8 ||
              changePasswordMutation.isPending
            }
            onClick={() => changePasswordMutation.mutate()}
          >
            <KeyRound className="h-4 w-4" />
            {changePasswordMutation.isPending ? 'Memperbarui...' : 'Ubah Kata Sandi'}
          </Button>
        </div>
      </div>
    </form>
  );
}
