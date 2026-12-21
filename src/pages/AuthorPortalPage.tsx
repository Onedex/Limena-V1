import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Award,
  Bell,
  BookOpenCheck,
  ClipboardList,
  FilePlus2,
  FileSignature,
  FolderKanban,
  LayoutDashboard,
  ShieldCheck,
  UserCircle2,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  AuthGate,
  LoadingState,
  PortalAccessDenied,
} from '../components/StateViews';
import { AccountSecuritySection } from '../components/auth/AccountSecuritySection';
import { AuthorLayout, PublicLayout } from '../layouts/Layouts';
import type { SidebarNavItem } from '../components/ds';
import { Button } from '../components/ui/button';
import {
  AuthorDashboardSection,
  AuthorProfileSection,
} from '../components/author/AuthorDashboardAndProfile';
import {
  AuthorHistorySection,
  AuthorRevisionsSection,
  AuthorSubmissionFormSection,
} from '../components/author/AuthorSubmissionModules';
import { AuthorContractsProductionSection } from '../components/author/AuthorContractsRoyalties';
import {
  WriterAssignmentsSection,
  WriterFinanceSection,
  WriterNotificationsSection,
  WriterPortfolioSection,
  WriterProjectsSection,
} from '../components/author/AuthorOperationsModules';

type AuthorTabId =
  | 'dashboard'
  | 'profile'
  | 'assignments'
  | 'projects'
  | 'submit'
  | 'editorial'
  | 'contracts'
  | 'finance'
  | 'portfolio'
  | 'notifications'
  | 'security';

const VALID_TABS: readonly AuthorTabId[] = [
  'dashboard',
  'profile',
  'assignments',
  'projects',
  'submit',
  'editorial',
  'contracts',
  'finance',
  'portfolio',
  'notifications',
  'security',
];

function mapParamToTab(raw: string | null): {
  tab: AuthorTabId;
  editorialSub?: 'history' | 'revisions';
} {
  if (!raw) return { tab: 'dashboard' };
  if (raw === 'history') return { tab: 'editorial', editorialSub: 'history' };
  if (raw === 'revisions') return { tab: 'editorial', editorialSub: 'revisions' };
  if (raw === 'royalties') return { tab: 'finance' };
  if (VALID_TABS.includes(raw as AuthorTabId)) {
    return { tab: raw as AuthorTabId };
  }
  return { tab: 'dashboard' };
}

const TAB_META: Record<AuthorTabId, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard Mitra',
    subtitle:
      'Ringkasan status produksi buku, layanan aktif, penugasan, honorarium, royalti, dan notifikasi terbaru.',
  },
  profile: {
    title: 'Profil Mitra',
    subtitle:
      'Kelola identitas, foto profil, biografi, bidang penulisan, media sosial, dan kata sandi.',
  },
  assignments: {
    title: 'Penugasan & Brief',
    subtitle:
      'Daftar penugasan resmi, brief, tenggat waktu, nilai honorarium, dan pengunggahan draf tugas.',
  },
  projects: {
    title: 'Proyek Penerbitan',
    subtitle:
      'Pantau proyek penerbitan aktif, tahap revisi, proyek selesai, dan riwayat lengkap.',
  },
  submit: {
    title: 'Unggah Draf Mitra',
    subtitle:
      'Unggah draf produksi atau materi penugasan (PDF/DOCX) untuk proyek Limena Karya Anda.',
  },
  editorial: {
    title: 'Proses Produksi & Revisi',
    subtitle:
      'Tinjau status penyuntingan, catatan editor untuk mitra, permintaan perbaikan, serta riwayat versi.',
  },
  contracts: {
    title: 'Kontrak & Produksi',
    subtitle:
      'Kelola persetujuan kontrak penerbitan, jadwal produksi, dan tinjauan file proof.',
  },
  finance: {
    title: 'Honorarium, Komisi & Royalti',
    subtitle:
      'Rincian honorarium penugasan, komisi, royalti penjualan buku, dan status pencairan dana.',
  },
  portfolio: {
    title: 'Portofolio & Sertifikat',
    subtitle:
      'Arsip buku terbit, karya selesai, artikel, serta sertifikat resmi mitra.',
  },
  notifications: {
    title: 'Notifikasi Mitra',
    subtitle:
      'Pusat pemberitahuan status produksi, catatan editor, kontrak, dan pencairan royalti.',
  },
  security: {
    title: 'Keamanan Akun & Sesi',
    subtitle:
      'Pantau riwayat perangkat masuk, aktifkan 2FA, atau keluar dari seluruh perangkat.',
  },
};

export function AuthorPortalPage() {
  const { isAuthenticated, dbUser, accountType, loading: authLoading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const initial = mapParamToTab(searchParams.get('tab'));
  const [activeTab, setActiveTab] = useState<AuthorTabId>(initial.tab);
  const [submitMode, setSubmitMode] = useState<'pustaka' | 'assignment'>('pustaka');
  const [editorialSub, setEditorialSub] = useState<'history' | 'revisions'>(
    initial.editorialSub ?? 'history',
  );

  useEffect(() => {
    const mapped = mapParamToTab(searchParams.get('tab'));
    if (mapped.tab !== activeTab) {
      setActiveTab(mapped.tab);
    }
    if (mapped.editorialSub) {
      setEditorialSub(mapped.editorialSub);
    }
  }, [searchParams, activeTab]);

  const handleSelectTab = (id: string) => {
    if (id === 'history') {
      setActiveTab('editorial');
      setEditorialSub('history');
      setSearchParams({ tab: 'editorial' }, { replace: true });
      return;
    }
    if (id === 'revisions') {
      setActiveTab('editorial');
      setEditorialSub('revisions');
      setSearchParams({ tab: 'revisions' }, { replace: true });
      return;
    }
    if (id === 'royalties') {
      setActiveTab('finance');
      setSearchParams({ tab: 'finance' }, { replace: true });
      return;
    }
    const next = (VALID_TABS.includes(id as AuthorTabId)
      ? id
      : 'dashboard') as AuthorTabId;
    setActiveTab(next);
    setSearchParams(next === 'dashboard' ? {} : { tab: next }, { replace: true });
  };

  if (authLoading) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-6xl px-4 py-12">
          <LoadingState label="Memeriksa sesi akun..." />
        </div>
      </PublicLayout>
    );
  }

  if (!isAuthenticated) {
    return (
      <PublicLayout>
        <div className="px-4">
          <AuthGate
            accent="pustaka"
            title="Portal Mitra LIMENA"
            description="Portal khusus mitra Limena Karya. Masuk menggunakan akun mitra Anda untuk memantau status produksi buku, layanan aktif, penugasan, kontrak, dan royalti."
          />
        </div>
      </PublicLayout>
    );
  }

  if (accountType !== 'WRITER') {
    return (
      <PublicLayout>
        <div className="px-4">
          <PortalAccessDenied
            requiredAccountTypes={['WRITER']}
            portalName="Portal Mitra"
          />
        </div>
      </PublicLayout>
    );
  }

  const navItems: SidebarNavItem[] = [
    {
      id: 'dashboard',
      group: 'Ringkasan',
      label: 'Dashboard Mitra',
      icon: <LayoutDashboard className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'profile',
      group: 'Ringkasan',
      label: 'Profil Mitra',
      icon: <UserCircle2 className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'assignments',
      group: 'Proyek & Layanan',
      label: 'Penugasan',
      icon: <ClipboardList className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'projects',
      group: 'Proyek & Layanan',
      label: 'Proyek Penerbitan',
      icon: <FolderKanban className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'submit',
      group: 'Naskah & Produksi',
      label: 'Unggah Draf',
      icon: <FilePlus2 className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'editorial',
      group: 'Naskah & Produksi',
      label: 'Status & Revisi',
      icon: <BookOpenCheck className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'contracts',
      group: 'Penerbitan & Keuangan',
      label: 'Kontrak',
      icon: <FileSignature className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'finance',
      group: 'Penerbitan & Keuangan',
      label: 'Honorarium & Komisi',
      icon: <Wallet className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'portfolio',
      group: 'Penerbitan & Keuangan',
      label: 'Portofolio',
      icon: <Award className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'notifications',
      group: 'Akun',
      label: 'Notifikasi',
      icon: <Bell className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'security',
      group: 'Akun',
      label: 'Keamanan & Sesi',
      icon: <ShieldCheck className="h-4 w-4 shrink-0" />,
    },
  ];

  const meta = TAB_META[activeTab];

  return (
    <AuthorLayout
      activeNavId={activeTab}
      onNavSelect={handleSelectTab}
      navItems={navItems}
      title={
        activeTab === 'dashboard'
          ? `Selamat datang, ${dbUser?.name || 'Mitra'}`
          : meta.title
      }
      subtitle={meta.subtitle}
      userLabel={dbUser?.email}
      breadcrumbs={[
        { label: 'LIMENA', to: '/' },
        { label: 'Portal Mitra', to: '/penulis' },
        { label: meta.title },
      ]}
    >
      {activeTab === 'dashboard' && (
        <AuthorDashboardSection onNavigateTab={handleSelectTab} />
      )}
      {activeTab === 'profile' && <AuthorProfileSection />}
      {activeTab === 'assignments' && <WriterAssignmentsSection />}
      {activeTab === 'projects' && (
        <WriterProjectsSection onGoToAssignments={() => handleSelectTab('assignments')} />
      )}
      {activeTab === 'submit' && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2 border-b border-[#D8D2C8] pb-3">
            <Button
              size="sm"
              variant={submitMode === 'pustaka' ? 'default' : 'outline'}
              onClick={() => setSubmitMode('pustaka')}
            >
              Unggah Draf Proyek Mitra
            </Button>
            <Button
              size="sm"
              variant={submitMode === 'assignment' ? 'default' : 'outline'}
              onClick={() => setSubmitMode('assignment')}
            >
              Kirim Draf Penugasan
            </Button>
          </div>
          {submitMode === 'pustaka' ? (
            <AuthorSubmissionFormSection
              onSubmitted={() => {
                setEditorialSub('history');
                handleSelectTab('editorial');
              }}
            />
          ) : (
            <WriterAssignmentsSection initialSubmitModalOpen />
          )}
        </div>
      )}
      {activeTab === 'editorial' && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2 border-b border-[#D8D2C8] pb-3">
            <Button
              size="sm"
              variant={editorialSub === 'history' ? 'default' : 'outline'}
              onClick={() => setEditorialSub('history')}
            >
              Status Editorial &amp; Catatan Editor
            </Button>
            <Button
              size="sm"
              variant={editorialSub === 'revisions' ? 'default' : 'outline'}
              onClick={() => setEditorialSub('revisions')}
            >
              Revisi &amp; Riwayat Versi Naskah
            </Button>
          </div>
          {editorialSub === 'history' ? (
            <AuthorHistorySection
              onGoToRevisions={() => setEditorialSub('revisions')}
            />
          ) : (
            <AuthorRevisionsSection />
          )}
        </div>
      )}
      {activeTab === 'contracts' && <AuthorContractsProductionSection />}
      {activeTab === 'finance' && <WriterFinanceSection />}
      {activeTab === 'portfolio' && <WriterPortfolioSection />}
      {activeTab === 'notifications' && <WriterNotificationsSection />}
      {activeTab === 'security' && <AccountSecuritySection />}
    </AuthorLayout>
  );
}
