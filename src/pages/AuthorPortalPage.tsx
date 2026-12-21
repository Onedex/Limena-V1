import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FilePlus2,
  FileSignature,
  History,
  LayoutDashboard,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  UserCircle2,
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
import {
  AuthorDashboardSection,
  AuthorProfileSection,
} from '../components/author/AuthorDashboardAndProfile';
import {
  AuthorHistorySection,
  AuthorRevisionsSection,
  AuthorSubmissionFormSection,
} from '../components/author/AuthorSubmissionModules';
import {
  AuthorContractsProductionSection,
  AuthorRoyaltiesSection,
} from '../components/author/AuthorContractsRoyalties';

type AuthorTabId =
  | 'dashboard'
  | 'profile'
  | 'submit'
  | 'history'
  | 'revisions'
  | 'contracts'
  | 'royalties'
  | 'security';

const VALID_TABS: readonly AuthorTabId[] = [
  'dashboard',
  'profile',
  'submit',
  'history',
  'revisions',
  'contracts',
  'royalties',
  'security',
];

const TAB_META: Record<AuthorTabId, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard Penulis',
    subtitle:
      'Ringkasan pengajuan naskah, progres produksi, buku terbit, dan notifikasi terbaru.',
  },
  profile: {
    title: 'Profil Penulis',
    subtitle:
      'Kelola identitas, foto profil, biografi, latar belakang, dan tautan publik Anda.',
  },
  submit: {
    title: 'Kirim Naskah Baru',
    subtitle:
      'Ajukan naskah dan proposal buku (PDF/DOCX) untuk kurasi dewan redaksi Limena Pustaka.',
  },
  history: {
    title: 'Riwayat Pengajuan',
    subtitle:
      'Pantau nomor pengajuan, catatan editor, serta jejak perubahan status setiap naskah.',
  },
  revisions: {
    title: 'Revisi Naskah',
    subtitle:
      'Tinjau permintaan perbaikan editor, unggah versi baru, dan pantau arsip versi sebelumnya.',
  },
  contracts: {
    title: 'Kontrak & Produksi',
    subtitle:
      'Kelola persetujuan kontrak penerbitan, jadwal produksi, dan tinjauan file proof.',
  },
  royalties: {
    title: 'Laporan Royalti',
    subtitle:
      'Rincian penjualan, dasar perhitungan, potongan kontrak, dan status pencairan royalti Anda.',
  },
  security: {
    title: 'Keamanan Akun & Sesi',
    subtitle:
      'Pantau riwayat perangkat masuk, cabut sesi tertentu, atau keluar dari seluruh perangkat.',
  },
};

export function AuthorPortalPage() {
  const { isAuthenticated, dbUser, accountType, loading: authLoading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = (() => {
    const param = searchParams.get('tab') as AuthorTabId | null;
    return param && VALID_TABS.includes(param) ? param : 'dashboard';
  })();

  const [activeTab, setActiveTab] = useState<AuthorTabId>(initialTab);

  useEffect(() => {
    const param = searchParams.get('tab') as AuthorTabId | null;
    if (param && VALID_TABS.includes(param) && param !== activeTab) {
      setActiveTab(param);
    }
  }, [searchParams, activeTab]);

  const handleSelectTab = (id: string) => {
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
            title="Portal Penulis LIMENA"
            description="Portal khusus akun Penulis Resmi (Writer). Masuk menggunakan akun Writer Anda untuk mengirim naskah, revisi, dan memantau royalti."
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
            portalName="Portal Penulis"
          />
        </div>
      </PublicLayout>
    );
  }

  const navItems: SidebarNavItem[] = [
    {
      id: 'dashboard',
      group: 'Ringkasan',
      label: 'Dashboard',
      icon: <LayoutDashboard className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'profile',
      group: 'Ringkasan',
      label: 'Profil Penulis',
      icon: <UserCircle2 className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'submit',
      group: 'Naskah & Kurasi',
      label: 'Kirim Naskah',
      icon: <FilePlus2 className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'history',
      group: 'Naskah & Kurasi',
      label: 'Riwayat Pengajuan',
      icon: <History className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'revisions',
      group: 'Naskah & Kurasi',
      label: 'Revisi',
      icon: <RefreshCw className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'contracts',
      group: 'Penerbitan',
      label: 'Kontrak & Produksi',
      icon: <FileSignature className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'royalties',
      group: 'Penerbitan',
      label: 'Royalti',
      icon: <TrendingUp className="h-4 w-4 shrink-0" />,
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
          ? `Selamat datang, ${dbUser?.name || 'Penulis'}`
          : meta.title
      }
      subtitle={meta.subtitle}
      userLabel={dbUser?.email}
      breadcrumbs={[
        { label: 'LIMENA', to: '/' },
        { label: 'Portal Penulis', to: '/portal/penulis' },
        { label: meta.title },
      ]}
    >
      {activeTab === 'dashboard' && (
        <AuthorDashboardSection onNavigateTab={handleSelectTab} />
      )}
      {activeTab === 'profile' && <AuthorProfileSection />}
      {activeTab === 'submit' && (
        <AuthorSubmissionFormSection
          onSubmitted={() => handleSelectTab('history')}
        />
      )}
      {activeTab === 'history' && (
        <AuthorHistorySection
          onGoToRevisions={() => handleSelectTab('revisions')}
        />
      )}
      {activeTab === 'revisions' && <AuthorRevisionsSection />}
      {activeTab === 'contracts' && <AuthorContractsProductionSection />}
      {activeTab === 'royalties' && <AuthorRoyaltiesSection />}
      {activeTab === 'security' && <AccountSecuritySection />}
    </AuthorLayout>
  );
}
