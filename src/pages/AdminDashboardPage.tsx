import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Calculator,
  CheckCheck,
  ClipboardCheck,
  ClipboardList,
  Coins,
  CreditCard,
  FileSignature,
  FileText,
  FolderKanban,
  History,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Newspaper,
  Package,
  Printer,
  Settings,
  Shield,
  ShieldCheck,
  Store,
  Tags,
  TrendingUp,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../lib/firebase';
import { formatIdr } from '../lib/domain';
import {
  ADMIN_MENU_SPECS,
  canAccessAdminMenu,
  type AdminMenuId,
} from '../lib/adminDomain';
import type { SidebarNavItem } from '../components/ds';
import {
  AuthGate,
  ErrorState,
  LoadingState,
  PortalAccessDenied,
} from '../components/StateViews';
import { AccountSecuritySection } from '../components/auth/AccountSecuritySection';
import { Button } from '../components/ui/button';
import { AdminLayout, PublicLayout } from '../layouts/Layouts';
import { AdminOverviewCharts } from '../components/admin/AdminCharts';
import {
  AdminAuthorsModule,
  AdminBooksModule,
  AdminCategoriesModule,
  AdminImprintsModule,
} from '../components/admin/AdminCatalogModules';
import {
  AdminProductionModule,
  AdminSubmissionsModule,
} from '../components/admin/AdminEditorialModules';
import {
  AdminClientProjectsContractsModule,
  AdminMarketplaceModule,
  AdminOrdersModule,
  AdminPaymentsModule,
  AdminRoyaltiesModule,
  AdminSalesModule,
} from '../components/admin/AdminKaryaCommerceModules';
import { AdminKaryaServicesPanel } from '../components/admin/AdminKaryaServicesPanel';
import { AdminKaryaSchemeSimulator } from '../components/admin/AdminKaryaSchemeSimulator';
import { AdminKaryaWorkflowPanel } from '../components/admin/AdminKaryaWorkflowPanel';
import {
  AdminArticlesModule,
  AdminAuditLogsModule,
  AdminMediaLibraryModule,
  AdminReportsModule,
  AdminRolesModule,
  AdminSettingsModule,
  AdminUsersModule,
} from '../components/admin/AdminCmsSystemModules';
import {
  AdminCertificatesModule,
  AdminCustomersModule,
  AdminFinanceLedgerModule,
  AdminScoutingModule,
  AdminWriterAssignmentsModule,
} from '../components/admin/AdminOperationsModules';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';

const MENU_ICONS: Record<AdminMenuId, React.ReactNode> = {
  overview: <LayoutDashboard className="h-4 w-4 shrink-0" />,
  customers: <UserCheck className="h-4 w-4 shrink-0" />,
  scouting: <UserPlus className="h-4 w-4 shrink-0" />,
  books: <BookOpen className="h-4 w-4 shrink-0" />,
  imprints: <Layers className="h-4 w-4 shrink-0" />,
  categories: <Tags className="h-4 w-4 shrink-0" />,
  authors: <Users className="h-4 w-4 shrink-0" />,
  'writer-assignments': <ClipboardList className="h-4 w-4 shrink-0" />,
  submissions: <FileText className="h-4 w-4 shrink-0" />,
  curation: <ClipboardCheck className="h-4 w-4 shrink-0" />,
  editorial: <BookOpen className="h-4 w-4 shrink-0" />,
  production: <Printer className="h-4 w-4 shrink-0" />,
  services: <Briefcase className="h-4 w-4 shrink-0" />,
  'karya-scheme': <Calculator className="h-4 w-4 shrink-0" />,
  quotations: <FileSignature className="h-4 w-4 shrink-0" />,
  'client-projects': <FolderKanban className="h-4 w-4 shrink-0" />,
  contracts: <FileSignature className="h-4 w-4 shrink-0" />,
  orders: <Package className="h-4 w-4 shrink-0" />,
  payments: <CreditCard className="h-4 w-4 shrink-0" />,
  'finance-ledger': <Wallet className="h-4 w-4 shrink-0" />,
  sales: <TrendingUp className="h-4 w-4 shrink-0" />,
  marketplace: <Store className="h-4 w-4 shrink-0" />,
  royalties: <Coins className="h-4 w-4 shrink-0" />,
  certificates: <Award className="h-4 w-4 shrink-0" />,
  articles: <Newspaper className="h-4 w-4 shrink-0" />,
  media: <ImageIcon className="h-4 w-4 shrink-0" />,
  users: <UserCog className="h-4 w-4 shrink-0" />,
  roles: <Shield className="h-4 w-4 shrink-0" />,
  reports: <BarChart3 className="h-4 w-4 shrink-0" />,
  settings: <Settings className="h-4 w-4 shrink-0" />,
  'audit-logs': <History className="h-4 w-4 shrink-0" />,
};

export function AdminDashboardPage() {
  const {
    isAuthenticated,
    dbUser,
    accountType,
    permissions,
    loading: authLoading,
  } = useAuth();

  // Strict RBAC filtering: NO bypass for ADMIN role
  const accessibleMenus = useMemo(
    () => ADMIN_MENU_SPECS.filter((m) => canAccessAdminMenu(permissions, m.id)),
    [permissions],
  );

  const queryClient = useQueryClient();
  const [activeMenuId, setActiveMenuId] = useState<string>('overview');
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    if (activeMenuId === 'security') return;
    if (accessibleMenus.length === 0) return;
    if (!accessibleMenus.some((m) => m.id === activeMenuId)) {
      setActiveMenuId(accessibleMenus[0].id);
    }
  }, [accessibleMenus, activeMenuId]);

  const navItems: SidebarNavItem[] = useMemo(
    () => [
      ...accessibleMenus.map((m) => ({
        id: m.id,
        label: m.label,
        group: m.group,
        icon: MENU_ICONS[m.id],
      })),
      {
        id: 'security',
        label: 'Keamanan & 2FA',
        group: 'Sistem & Akses',
        icon: <ShieldCheck className="h-4 w-4 shrink-0" />,
      },
    ],
    [accessibleMenus],
  );

  const isStaff = accountType === 'ADMIN' || accountType === 'SUPERADMIN';
  const canReadOverview = permissions.includes('dashboard:read');
  const overviewQuery = useQuery({
    queryKey: ['admin-overview'],
    enabled: Boolean(isAuthenticated && isStaff && canReadOverview && activeMenuId === 'overview'),
    queryFn: async () => {
      const res = await authFetch('/api/admin/overview');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memuat ringkasan dashboard.');
      return data;
    },
  });

  const notifQuery = useQuery({
    queryKey: ['v1-notifications'],
    enabled: Boolean(isAuthenticated && isStaff),
    queryFn: async () => {
      const res = await authFetch('/api/v1/notifications');
      if (!res.ok) return { notifications: [], unreadCount: 0 };
      return res.json();
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/v1/notifications/read-all', { method: 'POST' });
      if (!res.ok) throw new Error('Gagal menandai notifikasi.');
      return res.json();
    },
    onSuccess: () => {
      toast.success('Semua notifikasi ditandai dibaca.');
      queryClient.invalidateQueries({ queryKey: ['v1-notifications'] });
    },
  });

  if (authLoading) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-7xl px-4 py-12">
          <LoadingState label="Memuat dashboard administrator..." />
        </div>
      </PublicLayout>
    );
  }

  if (!isAuthenticated) {
    return (
      <PublicLayout>
        <div className="px-4">
          <AuthGate
            title="Dashboard Administrator LIMENA"
            description="Portal khusus akun Admin & Superadmin PT Lintas Menara Nalar untuk mengelola katalog, kurasi naskah, layanan Limena Karya, transaksi, dan operasional."
          />
        </div>
      </PublicLayout>
    );
  }

  if (!isStaff) {
    return (
      <PublicLayout>
        <div className="px-4">
          <PortalAccessDenied
            requiredAccountTypes={['ADMIN', 'SUPERADMIN']}
            portalName="Dashboard Administrator"
          />
        </div>
      </PublicLayout>
    );
  }

  if (accessibleMenus.length === 0 && activeMenuId !== 'security') {
    return (
      <AdminLayout
        activeNavId="security"
        onNavSelect={(id) => setActiveMenuId(id)}
        navItems={navItems}
        title="Keamanan Akun Admin"
        subtitle={dbUser?.departmentCode || 'PT Lintas Menara Nalar'}
        userLabel={`${dbUser?.name} (${accountType})`}
        breadcrumbs={[
          { label: 'LIMENA', to: '/' },
          { label: 'Admin', to: '/admin' },
          { label: 'Keamanan & 2FA' },
        ]}
      >
        <div className="space-y-6">
          <ErrorState
            message={`Akun Admin Anda (${dbUser?.email}) belum memiliki izin modul operasional. Hubungi Superadmin untuk menugaskan permission.`}
          />
          <AccountSecuritySection />
        </div>
      </AdminLayout>
    );
  }

  const activeSpec =
    activeMenuId === 'security'
      ? { id: 'security', label: 'Keamanan & 2FA', group: 'Sistem & Akses' }
      : accessibleMenus.find((m) => m.id === activeMenuId) ?? accessibleMenus[0];
  const m = overviewQuery.data?.metrics;

  const operationalKpis = [
    { label: 'Total Pelanggan', value: m?.totalCustomers ?? 0, hint: 'Akun Customer terdaftar' },
    { label: 'Penulis Aktif', value: m?.activeWritersCount ?? m?.totalAuthors ?? 0, hint: `${m?.scoutingCandidatesCount ?? 0} dalam scouting` },
    { label: 'Naskah & Kurasi', value: m?.incomingManuscripts ?? 0, hint: `${m?.pendingReviewManuscripts ?? 0} menunggu review`, accent: 'text-[#6B1D2A]' },
    { label: 'Proyek Aktif & Selesai', value: `${m?.activeClientProjectsCount ?? 0} / ${m?.completedProjectsCount ?? 0}`, hint: `${m?.activeProductionProjects ?? 0} buku di produksi` },
    { label: 'Permintaan Layanan', value: m?.serviceRequestsTotal ?? 0, hint: `${m?.pendingQuotations ?? 0} quotation tertunda`, accent: 'text-[#6B1D2A]' },
    { label: 'Penugasan Penulis', value: m?.writerAssignmentsActiveCount ?? 0, hint: 'Penugasan penulisan aktif' },
    { label: 'Sertifikat Diterbitkan', value: m?.certificatesIssuedCount ?? 0, hint: 'Digital, Fisik & HKI' },
    { label: 'Total Buku Katalog', value: m?.totalBooks ?? 0, hint: 'Limena Pustaka & Karya' },
  ];

  const commercialKpis = [
    { label: 'Pesanan Buku', value: m?.bookOrdersTotal ?? 0, hint: 'Toko buku online' },
    { label: 'Pendapatan Terverifikasi', value: formatIdr(m?.totalRevenueIdr ?? 0), hint: 'Invoice lunas & kanal', accent: 'text-[#141414]' },
    { label: 'Pembayaran Tertunda', value: `${m?.pendingPaymentsCount ?? 0} · ${formatIdr(m?.pendingPaymentsAmountIdr ?? 0)}`, hint: 'Menunggu pelunasan/verifikasi', accent: 'text-[#6B1D2A]' },
  ];

  const unreadNotifCount = Number(notifQuery.data?.unreadCount ?? 0);
  const adminNotifs: any[] = notifQuery.data?.notifications ?? [];

  const renderActiveModule = () => {
    if (activeMenuId === 'security') {
      return <AccountSecuritySection />;
    }
    switch (activeSpec.id) {
      case 'overview':
        return (
          <div className="space-y-6">
            {overviewQuery.isLoading ? (
              <LoadingState label="Menghitung statistik operasional & grafik..." rows={4} />
            ) : overviewQuery.isError ? (
              <ErrorState message={(overviewQuery.error as Error).message} />
            ) : (
              <>
                <section aria-label="Ringkasan Metrik Utama" className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#D8D2C8] border border-[#D8D2C8]">
                    {operationalKpis.map((card) => (
                      <div
                        key={card.label}
                        className="bg-[#FFFFFF] p-5"
                      >
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5C5855]">
                          {card.label}
                        </p>
                        <p
                          className={`mt-2 font-editorial text-3xl font-normal tabular-nums tracking-tight ${
                            card.accent ?? 'text-[#141414]'
                          }`}
                        >
                          {card.value}
                        </p>
                        <p className="mt-1.5 text-[11px] text-[#5C5855]">
                          {card.hint}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-[#D8D2C8] border border-[#141414]">
                    {commercialKpis.map((card) => (
                      <div
                        key={card.label}
                        className="bg-[#FFFFFF] p-5"
                      >
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5C5855]">
                          {card.label}
                        </p>
                        <p
                          className={`mt-2 font-mono text-xl sm:text-2xl font-semibold tabular-nums tracking-tight ${
                            card.accent ?? 'text-[#141414]'
                          }`}
                        >
                          {card.value}
                        </p>
                        <p className="mt-1.5 text-[11px] text-[#5C5855]">
                          {card.hint}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>

                {overviewQuery.data?.charts && (
                  <AdminOverviewCharts data={overviewQuery.data.charts} />
                )}

                {(overviewQuery.data?.recentActivities?.length ?? 0) > 0 && (
                  <section className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF]">
                    <div className="px-5 py-4 border-b border-[#D8D2C8]">
                      <h3 className="font-editorial text-lg font-normal text-[#141414]">
                        Aktivitas Operasional Terakhir
                      </h3>
                    </div>
                    <div className="divide-y divide-[#D8D2C8]">
                      {overviewQuery.data.recentActivities.map((act: any) => (
                        <div
                          key={act.id}
                          className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <span className="font-mono font-semibold text-[#6B1D2A]">
                              {act.action}
                            </span>
                            <span className="text-[#5C5855] ml-2">
                              {act.entityType} #{act.entityId}
                            </span>
                          </div>
                          <span className="font-mono text-[#5C5855] tabular-nums">
                            {new Date(act.createdAt).toLocaleString('id-ID')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        );
      case 'customers':
        return <AdminCustomersModule />;
      case 'scouting':
        return <AdminScoutingModule />;
      case 'books':
        return <AdminBooksModule />;
      case 'imprints':
        return <AdminImprintsModule />;
      case 'categories':
        return <AdminCategoriesModule />;
      case 'authors':
        return <AdminAuthorsModule />;
      case 'writer-assignments':
        return <AdminWriterAssignmentsModule />;
      case 'submissions':
        return <AdminSubmissionsModule mode="submissions" />;
      case 'curation':
        return <AdminSubmissionsModule mode="curation" />;
      case 'editorial':
        return <AdminSubmissionsModule mode="editorial" />;
      case 'production':
        return <AdminProductionModule />;
      case 'services':
        return <AdminKaryaServicesPanel />;
      case 'karya-scheme':
        return <AdminKaryaSchemeSimulator />;
      case 'quotations':
        return <AdminKaryaWorkflowPanel />;
      case 'client-projects':
        return <AdminClientProjectsContractsModule mode="client-projects" />;
      case 'contracts':
        return <AdminClientProjectsContractsModule mode="contracts" />;
      case 'orders':
        return <AdminOrdersModule />;
      case 'payments':
        return <AdminPaymentsModule />;
      case 'finance-ledger':
        return <AdminFinanceLedgerModule />;
      case 'sales':
        return <AdminSalesModule />;
      case 'marketplace':
        return <AdminMarketplaceModule />;
      case 'royalties':
        return <AdminRoyaltiesModule />;
      case 'certificates':
        return <AdminCertificatesModule />;
      case 'articles':
        return <AdminArticlesModule />;
      case 'media':
        return <AdminMediaLibraryModule />;
      case 'users':
        return <AdminUsersModule />;
      case 'roles':
        return <AdminRolesModule />;
      case 'reports':
        return <AdminReportsModule />;
      case 'settings':
        return <AdminSettingsModule />;
      case 'audit-logs':
        return <AdminAuditLogsModule />;
      default:
        return null;
    }
  };

  return (
    <AdminLayout
      activeNavId={activeSpec.id}
      onNavSelect={(id) => setActiveMenuId(id)}
      navItems={navItems}
      title={activeSpec.label}
      subtitle={`${activeSpec.group}${dbUser?.departmentCode ? ` · ${dbUser.departmentCode}` : ''} · PT Lintas Menara Nalar`}
      userLabel={`${dbUser?.name} (${accountType})`}
      breadcrumbs={[
        { label: 'LIMENA', to: '/' },
        { label: 'Admin', to: '/admin' },
        { label: activeSpec.label },
      ]}
      actions={
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setNotifOpen(true)}
            aria-label="Buka Notifikasi Admin"
          >
            <Bell className="h-3.5 w-3.5" />
            <span>Notifikasi</span>
            {unreadNotifCount > 0 && (
              <span className="font-mono text-xs text-[#6B1D2A] tabular-nums">
                ({unreadNotifCount})
              </span>
            )}
          </Button>
          {accountType === 'SUPERADMIN' && (
            <Button size="sm" variant="outline" asChild>
              <Link to="/superadmin">Console Superadmin</Link>
            </Button>
          )}
        </div>
      }
    >
      {renderActiveModule()}

      <Dialog open={notifOpen} onOpenChange={setNotifOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Notifikasi Operasional Admin</DialogTitle>
            <DialogDescription>
              {unreadNotifCount} pemberitahuan belum dibaca.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {unreadNotifCount > 0 && (
              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={markAllReadMutation.isPending}
                  onClick={() => markAllReadMutation.mutate()}
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Tandai Semua Dibaca
                </Button>
              </div>
            )}
            {adminNotifs.length === 0 ? (
              <p className="text-xs text-[#5C5855] py-4 text-center">
                Belum ada notifikasi masuk.
              </p>
            ) : (
              <div className="divide-y divide-[#D8D2C8] border border-[#D8D2C8]">
                {adminNotifs.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3 space-y-1 text-xs ${
                      n.isRead ? 'bg-[#FFFFFF]' : 'bg-[#6B1D2A]/[0.04]'
                    }`}
                  >
                    <p className="font-semibold text-[#141414]">{n.title}</p>
                    <p className="text-[#5C5855]">{n.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
