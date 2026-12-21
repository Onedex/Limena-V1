import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Bell,
  Briefcase,
  Check,
  CheckCheck,
  CreditCard,
  Download,
  FileCheck2,
  FileSignature,
  FolderKanban,
  History,
  LayoutDashboard,
  MessageSquarePlus,
  Package,
  ReceiptText,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../lib/firebase';
import { formatIdr } from '../lib/domain';
import { getKaryaStatusMeta } from '../lib/karyaDomain';
import { getDeliverableStatusMeta } from '../lib/customerPortalDomain';
import {
  downloadSecureFile,
  uploadSecureProjectFile,
} from '../lib/secureFileUpload';
import { Button } from '../components/ui/button';
import { Input, Label, Textarea } from '../components/ui/primitives';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import {
  AuthGate,
  EmptyState,
  ErrorState,
  LoadingState,
  PortalAccessDenied,
} from '../components/StateViews';
import { AccountSecuritySection } from '../components/auth/AccountSecuritySection';
import { CustomerLayout, PublicLayout } from '../layouts/Layouts';
import { StatusBadge, type SidebarNavItem } from '../components/ds';
import {
  ServiceRequestForm,
  type KaryaServiceOption,
} from '../components/karya/ServiceRequestForm';
import {
  DigitalContractViewer,
  KaryaWorkflowStepper,
} from '../components/karya/WorkflowAndContract';
import { ProjectProgressTimeline } from '../components/customer/ProjectProgressTimeline';
import { CustomerProjectDetailPanel } from '../components/customer/CustomerProjectDetailPanel';

type PortalTab =
  | 'dashboard'
  | 'requests'
  | 'projects'
  | 'quotations'
  | 'contracts'
  | 'deliverables'
  | 'orders'
  | 'security';

export function CustomerPortalPage() {
  const { isAuthenticated, dbUser, accountType, loading: authLoading } = useAuth();
  const isCustomer = Boolean(isAuthenticated && accountType === 'CUSTOMER');
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const preselectedServiceId = Number(searchParams.get('serviceId') || 0);
  const [activeTab, setActiveTab] = useState<PortalTab>(
    preselectedServiceId > 0 ? 'requests' : 'dashboard',
  );
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  // Quotation response modal
  const [quoActionTarget, setQuoActionTarget] = useState<{
    quotation: any;
    decision: 'REJECT' | 'REQUEST_ADJUSTMENT';
  } | null>(null);
  const [quoNotes, setQuoNotes] = useState('');

  // Digital Contract modal
  const [contractTarget, setContractTarget] = useState<any | null>(null);
  const [signedName, setSignedName] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [copyrightAgreed, setCopyrightAgreed] = useState(false);
  const [contractNotes, setContractNotes] = useState('');

  // Deliverable revision modal
  const [revDelTarget, setRevDelTarget] = useState<any | null>(null);
  const [revDelFeedback, setRevDelFeedback] = useState('');

  // Payment modal
  const [payTarget, setPayTarget] = useState<any | null>(null);
  const [paymentMethod, setPaymentMethod] = useState('Transfer Bank BCA');
  const [paymentRef, setPaymentRef] = useState('');
  const [proofAssetId, setProofAssetId] = useState<number | null>(null);
  const [proofName, setProofName] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);

  const servicesQuery = useQuery<{ services: KaryaServiceOption[] }>({
    queryKey: ['services-catalog-full'],
    queryFn: async () => {
      const res = await fetch('/api/services');
      return res.json();
    },
  });

  const dashboardQuery = useQuery({
    queryKey: ['customer-dashboard'],
    enabled: isCustomer,
    queryFn: async () => {
      const res = await authFetch('/api/customer/dashboard');
      if (!res.ok) throw new Error('Gagal memuat ringkasan portal pelanggan.');
      return res.json();
    },
  });

  const requestsQuery = useQuery({
    queryKey: ['customer-karya-requests'],
    enabled:
      isCustomer && (activeTab === 'requests' || activeTab === 'quotations'),
    queryFn: async () => {
      const res = await authFetch('/api/karya/requests');
      if (!res.ok) throw new Error('Gagal memuat permintaan layanan.');
      return res.json();
    },
  });

  const projectsQuery = useQuery({
    queryKey: ['customer-projects'],
    enabled: isCustomer && activeTab === 'projects',
    queryFn: async () => {
      const res = await authFetch('/api/customer/projects');
      if (!res.ok) throw new Error('Gagal memuat daftar proyek.');
      return res.json();
    },
  });

  const contractsQuery = useQuery({
    queryKey: ['customer-contracts'],
    enabled: isCustomer && activeTab === 'contracts',
    queryFn: async () => {
      const res = await authFetch('/api/customer/contracts');
      if (!res.ok) throw new Error('Gagal memuat kontrak.');
      return res.json();
    },
  });

  const invoicesQuery = useQuery({
    queryKey: ['customer-invoices-payments'],
    enabled: isCustomer && activeTab === 'contracts',
    queryFn: async () => {
      const res = await authFetch('/api/customer/invoices');
      if (!res.ok) throw new Error('Gagal memuat daftar invoice & pembayaran.');
      return res.json();
    },
  });

  const deliverablesQuery = useQuery({
    queryKey: ['customer-deliverables'],
    enabled: isCustomer && activeTab === 'deliverables',
    queryFn: async () => {
      const res = await authFetch('/api/customer/deliverables');
      if (!res.ok) throw new Error('Gagal memuat deliverables.');
      return res.json();
    },
  });

  const ordersQuery = useQuery({
    queryKey: ['customer-orders'],
    enabled: isCustomer && activeTab === 'orders',
    queryFn: async () => {
      const res = await authFetch('/api/orders');
      if (!res.ok) throw new Error('Gagal memuat riwayat pesanan.');
      return res.json();
    },
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['customer-dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['customer-karya-requests'] });
    queryClient.invalidateQueries({ queryKey: ['customer-projects'] });
    queryClient.invalidateQueries({ queryKey: ['customer-contracts'] });
    queryClient.invalidateQueries({ queryKey: ['customer-invoices-payments'] });
    queryClient.invalidateQueries({ queryKey: ['customer-deliverables'] });
    queryClient.invalidateQueries({ queryKey: ['customer-orders'] });
  };

  const respondQuotationMutation = useMutation({
    mutationFn: async (payload: {
      quotationId: number;
      decision: 'APPROVE' | 'REJECT' | 'REQUEST_ADJUSTMENT';
      customerNotes?: string;
    }) => {
      const res = await authFetch(`/api/karya/quotations/${payload.quotationId}/respond`, {
        method: 'POST',
        body: JSON.stringify({
          decision: payload.decision,
          customerNotes: payload.customerNotes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal merespons quotation.');
      return data;
    },
    onSuccess: (_data, vars) => {
      toast.success(
        vars.decision === 'APPROVE'
          ? 'Quotation disetujui. Tim Limena Karya akan menyiapkan kontrak digital.'
          : vars.decision === 'REQUEST_ADJUSTMENT'
            ? 'Permintaan perubahan quotation telah dikirim ke Admin.'
            : 'Quotation ditolak.',
      );
      setQuoActionTarget(null);
      setQuoNotes('');
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const respondContractMutation = useMutation({
    mutationFn: async (payload: {
      contractId: number;
      decision: 'SIGN' | 'REQUEST_REVISION';
    }) => {
      const res = await authFetch(`/api/karya/contracts/${payload.contractId}/respond`, {
        method: 'POST',
        body: JSON.stringify({
          decision: payload.decision,
          signedName: payload.decision === 'SIGN' ? signedName : undefined,
          notes: contractNotes || undefined,
          termsAccepted: payload.decision === 'SIGN' ? termsAccepted : undefined,
          copyrightTransferAgreed:
            payload.decision === 'SIGN' ? copyrightAgreed : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memproses kontrak.');
      return data;
    },
    onSuccess: (_data, vars) => {
      toast.success(
        vars.decision === 'SIGN'
          ? 'Kontrak digital berhasil ditandatangani.'
          : 'Permintaan revisi kontrak dikirim ke Admin.',
      );
      setContractTarget(null);
      setSignedName('');
      setTermsAccepted(false);
      setCopyrightAgreed(false);
      setContractNotes('');
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const respondDeliverableMutation = useMutation({
    mutationFn: async (payload: {
      deliverableId: string;
      decision: 'APPROVE' | 'REQUEST_REVISION';
      feedback?: string;
    }) => {
      const res = await authFetch(
        `/api/customer/deliverables/${payload.deliverableId}/respond`,
        {
          method: 'POST',
          body: JSON.stringify({
            decision: payload.decision,
            feedback: payload.feedback,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memproses deliverable.');
      return data;
    },
    onSuccess: (_d, vars) => {
      toast.success(
        vars.decision === 'APPROVE'
          ? 'Deliverable berhasil disetujui.'
          : 'Permintaan revisi sesuai kontrak telah dikirim.',
      );
      setRevDelTarget(null);
      setRevDelFeedback('');
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const submitPaymentMutation = useMutation({
    mutationFn: async () => {
      if (!payTarget) return;
      const res = await authFetch(`/api/invoices/${payTarget.id}/submit-payment`, {
        method: 'POST',
        body: JSON.stringify({
          paymentMethod,
          paymentReference: paymentRef,
          paymentProofAssetId: proofAssetId ?? undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim konfirmasi bayar.');
      return data;
    },
    onSuccess: () => {
      toast.success('Konfirmasi pembayaran dikirim. Menunggu verifikasi Admin.');
      setPayTarget(null);
      setPaymentRef('');
      setProofAssetId(null);
      setProofName('');
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const markNotifReadMutation = useMutation({
    mutationFn: async (notifId: string) => {
      await authFetch(`/api/customer/notifications/${notifId}/read`, {
        method: 'PATCH',
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['customer-dashboard'] }),
  });

  const markAllNotifReadMutation = useMutation({
    mutationFn: async () => {
      await authFetch('/api/customer/notifications/read-all', { method: 'POST' });
    },
    onSuccess: () => {
      toast.success('Seluruh notifikasi ditandai dibaca.');
      queryClient.invalidateQueries({ queryKey: ['customer-dashboard'] });
    },
  });

  const uploadProofFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingProof(true);
    try {
      const uploaded = await uploadSecureProjectFile({
        file,
        entityType: 'INVOICE_PROOF',
      });
      setProofAssetId(uploaded.id);
      setProofName(uploaded.originalName);
      toast.success(`Bukti "${uploaded.originalName}" terunggah secara aman.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengunggah bukti.');
    } finally {
      setUploadingProof(false);
    }
  };

  if (authLoading) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-6xl px-4 py-12">
          <LoadingState label="Memuat portal pelanggan..." />
        </div>
      </PublicLayout>
    );
  }

  if (!isAuthenticated) {
    return (
      <PublicLayout>
        <div className="px-4">
          <AuthGate
            accent="karya"
            title="Portal Pelanggan Limena Karya"
            description="Portal khusus akun Pelanggan (Customer). Masuk untuk memantau proyek aktif, quotation, kontrak, deliverables, invoice, dan pesanan buku."
          />
        </div>
      </PublicLayout>
    );
  }

  if (accountType !== 'CUSTOMER') {
    return (
      <PublicLayout>
        <div className="px-4">
          <PortalAccessDenied
            requiredAccountTypes={['CUSTOMER']}
            portalName="Portal Pelanggan"
          />
        </div>
      </PublicLayout>
    );
  }

  const metrics = dashboardQuery.data?.metrics;

  const navItems: SidebarNavItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: <LayoutDashboard className="h-4 w-4 shrink-0" />,
      badge:
        metrics?.unreadNotificationsCount > 0
          ? metrics.unreadNotificationsCount
          : undefined,
    },
    {
      id: 'projects',
      label: 'Proyek Saya',
      icon: <FolderKanban className="h-4 w-4 shrink-0" />,
      badge:
        metrics?.activeProjectsTotal > 0 ? metrics.activeProjectsTotal : undefined,
    },
    {
      id: 'quotations',
      label: 'Quotation',
      icon: <ReceiptText className="h-4 w-4 shrink-0" />,
      badge:
        metrics?.quotationsPending > 0 ? metrics.quotationsPending : undefined,
    },
    {
      id: 'contracts',
      label: 'Kontrak & Invoice',
      icon: <CreditCard className="h-4 w-4 shrink-0" />,
      badge: metrics?.invoicesUnpaid > 0 ? metrics.invoicesUnpaid : undefined,
    },
    {
      id: 'deliverables',
      label: 'Deliverables',
      icon: <FileCheck2 className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'requests',
      label: 'Pengajuan Layanan',
      icon: <Briefcase className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'orders',
      label: 'Pesanan Buku',
      icon: <Package className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'security',
      label: 'Keamanan & Sesi',
      icon: <ShieldCheck className="h-4 w-4 shrink-0" />,
    },
  ];

  const tabMeta: Record<PortalTab, { title: string; subtitle: string }> = {
    dashboard: {
      title: `Selamat datang, ${dbUser?.name || 'Pelanggan'}`,
      subtitle: 'Ringkasan layanan, quotation, proyek aktif, tagihan, dan persetujuan Anda.',
    },
    projects: {
      title: 'Manajemen Proyek & Progres',
      subtitle: 'Pantau timeline 7 tahap, unggah dokumen aman, kirim brief, komentar, dan revisi.',
    },
    quotations: {
      title: 'Penawaran Resmi (Quotation)',
      subtitle: 'Tinjau rincian biaya serta setujui, tolak, atau ajukan penyesuaian penawaran.',
    },
    contracts: {
      title: 'Kontrak Digital & Invoice',
      subtitle: 'Periksa versi kontrak, tanda tangan digital, tagihan, dan riwayat pembayaran.',
    },
    deliverables: {
      title: 'Deliverables & Hasil Pekerjaan',
      subtitle: 'Unduh berkas hasil kerja secara aman, setujui, atau ajukan revisi sesuai kontrak.',
    },
    requests: {
      title: 'Pengajuan Layanan Limena Karya',
      subtitle: 'Request → Review → Quotation → Approval → Contract → Invoice → Payment → Production',
    },
    orders: {
      title: 'Pesanan Toko Buku LIMENA',
      subtitle: 'Riwayat pembelian buku dan status pengiriman pesanan Anda.',
    },
    security: {
      title: 'Keamanan Akun & Sesi',
      subtitle: 'Kelola sesi perangkat yang sedang masuk atau akhiri login di seluruh perangkat.',
    },
  };

  // Flatten quotations for dedicated Quotation tab
  const allQuotations = (requestsQuery.data?.serviceRequests ?? []).flatMap((sr: any) =>
    (sr.quotations ?? []).map((q: any) => ({
      ...q,
      serviceRequestCode: sr.code,
      projectTitle: sr.projectTitle,
      serviceName: sr.serviceName,
    })),
  );

  return (
    <CustomerLayout
      navItems={navItems}
      activeNavId={activeTab}
      onNavSelect={(id) => {
        setActiveTab(id as PortalTab);
        if (id !== 'projects') setSelectedProjectId(null);
      }}
      title={tabMeta[activeTab].title}
      subtitle={tabMeta[activeTab].subtitle}
      userLabel={dbUser?.email}
      breadcrumbs={[
        { label: 'LIMENA', to: '/' },
        { label: 'Portal Pelanggan', to: '/portal/pelanggan' },
        { label: tabMeta[activeTab].title },
      ]}
      actions={
        <Button size="sm" variant="default" onClick={() => setActiveTab('requests')}>
          <Briefcase className="h-3.5 w-3.5" />
          Ajukan Layanan
        </Button>
      }
    >
      <div className="space-y-8">
        {/* 1. DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div className="space-y-8">
            {dashboardQuery.isLoading && (
              <LoadingState label="Menyiapkan ringkasan portal pelanggan..." />
            )}
            {dashboardQuery.isError && (
              <ErrorState
                message="Gagal memuat ringkasan dashboard."
                onRetry={() => dashboardQuery.refetch()}
              />
            )}
            {metrics && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                  {[
                    {
                      label: 'Permintaan Layanan',
                      value: metrics.serviceRequestsTotal,
                      sub: 'Total pengajuan',
                      tab: 'requests' as PortalTab,
                    },
                    {
                      label: 'Quotation',
                      value: metrics.quotationsTotal,
                      sub: `${metrics.quotationsPending} menunggu`,
                      tab: 'quotations' as PortalTab,
                    },
                    {
                      label: 'Proyek Aktif',
                      value: metrics.activeProjectsTotal,
                      sub: `Dari ${metrics.projectsTotal} proyek`,
                      tab: 'projects' as PortalTab,
                    },
                    {
                      label: 'Invoice',
                      value: metrics.invoicesTotal,
                      sub:
                        metrics.invoicesUnpaid > 0
                          ? `${metrics.invoicesUnpaid} belum lunas`
                          : 'Semua terbayar',
                      tab: 'contracts' as PortalTab,
                    },
                    {
                      label: 'Pembayaran',
                      value: metrics.paymentsVerifiedTotal,
                      sub: `${metrics.paymentsAwaitingVerification} verifikasi`,
                      tab: 'contracts' as PortalTab,
                    },
                    {
                      label: 'Perlu Persetujuan',
                      value: metrics.pendingApprovalsTotal,
                      sub: 'Aksi pelanggan',
                      tab: 'deliverables' as PortalTab,
                    },
                  ].map((kpi) => (
                    <button
                      key={kpi.label}
                      type="button"
                      onClick={() => setActiveTab(kpi.tab)}
                      className="text-left rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-4 hover:border-[#6B1D2A] transition-colors cursor-pointer space-y-1"
                    >
                      <p className="text-[11px] font-medium text-[#5C5855]">
                        {kpi.label}
                      </p>
                      <p className="font-editorial text-3xl font-normal text-[#141414] tabular-nums">
                        {kpi.value}
                      </p>
                      <p className="text-[11px] text-[#6B1D2A]">{kpi.sub}</p>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Pending Approvals + Active Projects */}
                  <div className="lg:col-span-7 space-y-6">
                    <section className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-editorial text-xl font-normal text-[#141414]">
                          Pekerjaan Menunggu Persetujuan
                        </h2>
                        <span className="font-mono text-xs text-[#5C5855]">
                          {dashboardQuery.data.pendingApprovals.length} item
                        </span>
                      </div>

                      {dashboardQuery.data.pendingApprovals.length === 0 ? (
                        <p className="text-sm text-[#5C5855]">
                          Tidak ada pekerjaan, quotation, atau kontrak yang menunggu persetujuan Anda saat ini.
                        </p>
                      ) : (
                        <div className="divide-y divide-[#D8D2C8]">
                          {dashboardQuery.data.pendingApprovals.map((item: any) => (
                            <div
                              key={item.id}
                              className="py-3 flex flex-wrap items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-mono text-[#6B1D2A]">
                                  {item.type}
                                </p>
                                <p className="text-sm font-semibold text-[#141414]">
                                  {item.title}
                                </p>
                                <p className="text-xs text-[#5C5855]">{item.subtitle}</p>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  if (item.projectId) {
                                    setSelectedProjectId(item.projectId);
                                    setActiveTab('projects');
                                  } else {
                                    setActiveTab(item.linkTab);
                                  }
                                }}
                              >
                                Tinjau
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    <section className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-editorial text-xl font-normal text-[#141414]">
                          Proyek Aktif
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('projects')}
                          className="text-xs font-semibold text-[#6B1D2A] hover:underline cursor-pointer"
                        >
                          Lihat Semua
                        </button>
                      </div>

                      {dashboardQuery.data.activeProjects.length === 0 ? (
                        <p className="text-sm text-[#5C5855]">
                          Belum ada proyek aktif. Proyek otomatis terbentuk setelah kontrak disetujui dan invoice diterbitkan.
                        </p>
                      ) : (
                        <div className="space-y-4">
                          {dashboardQuery.data.activeProjects.map((proj: any) => (
                            <div
                              key={proj.id}
                              className="rounded-none border border-[#D8D2C8] bg-[#F7F5F0] p-4 space-y-3"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <p className="font-mono text-[11px] text-[#5C5855]">
                                    {proj.code}
                                  </p>
                                  <p className="font-semibold text-[#141414]">
                                    {proj.title}
                                  </p>
                                </div>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setSelectedProjectId(proj.id);
                                    setActiveTab('projects');
                                  }}
                                >
                                  Buka Ruang Proyek
                                </Button>
                              </div>
                              <ProjectProgressTimeline
                                stage={proj.progressStage}
                                progressPct={proj.progressPct}
                                compact
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>

                  {/* Notifications */}
                  <section className="lg:col-span-5 rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Bell className="h-4 w-4 text-[#6B1D2A]" />
                        <h2 className="font-editorial text-xl font-normal text-[#141414]">
                          Notifikasi Terbaru
                        </h2>
                      </div>
                      {metrics.unreadNotificationsCount > 0 && (
                        <button
                          type="button"
                          onClick={() => markAllNotifReadMutation.mutate()}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6B1D2A] hover:underline cursor-pointer"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Tandai Dibaca
                        </button>
                      )}
                    </div>

                    {dashboardQuery.data.notifications.length === 0 ? (
                      <p className="text-sm text-[#5C5855]">
                        Belum ada notifikasi aktivitas proyek.
                      </p>
                    ) : (
                      <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                        {dashboardQuery.data.notifications.map((n: any) => (
                          <div
                            key={n.id}
                            className={`rounded-none border p-3 text-xs space-y-1 ${
                              n.isRead
                                ? 'border-[#D8D2C8] bg-[#FFFFFF] text-[#5C5855]'
                                : 'border-[#6B1D2A]/40 bg-[#6B1D2A]/5 text-[#141414]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-semibold">{n.title}</p>
                              {!n.isRead && (
                                <button
                                  type="button"
                                  onClick={() => markNotifReadMutation.mutate(n.id)}
                                  className="text-[10px] font-mono text-[#6B1D2A] hover:underline shrink-0 cursor-pointer"
                                >
                                  Dibaca
                                </button>
                              )}
                            </div>
                            <p className="text-[#5C5855] leading-relaxed">{n.message}</p>
                            <p className="text-[10px] text-[#5C5855]">
                              {new Date(n.createdAt).toLocaleString('id-ID')}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              </>
            )}
          </div>
        )}

        {/* 2. MANAJEMEN PROYEK + 5. TIMELINE 7 TAHAP */}
        {activeTab === 'projects' &&
          (selectedProjectId ? (
            <CustomerProjectDetailPanel
              projectId={selectedProjectId}
              onBack={() => setSelectedProjectId(null)}
              onChanged={invalidateAll}
            />
          ) : (
            <div className="space-y-5">
              {projectsQuery.isLoading && <LoadingState label="Memuat proyek Anda..." />}
              {projectsQuery.isError && (
                <ErrorState
                  message="Gagal memuat daftar proyek."
                  onRetry={() => projectsQuery.refetch()}
                />
              )}
              {projectsQuery.data?.projects?.length === 0 && (
                <EmptyState
                  title="Belum ada proyek aktif"
                  description="Proyek akan muncul otomatis setelah Anda menyetujui quotation dan kontrak digital ditandatangani."
                />
              )}
              <div className="space-y-4">
                {(projectsQuery.data?.projects ?? []).map((p: any) => (
                  <article
                    key={p.id}
                    className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#5C5855]">
                          <span className="font-mono font-semibold text-[#141414]">
                            {p.code}
                          </span>{' '}
                          · <span className="text-[#6B1D2A]">{p.serviceName}</span>
                          {p.targetDeadline ? ` · Target ${p.targetDeadline}` : ''}
                        </p>
                        <h2 className="font-editorial text-2xl font-normal text-[#141414] mt-1">
                          {p.title}
                        </h2>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge
                          status={p.status}
                          label={
                            p.status === 'COMPLETED'
                              ? 'Selesai'
                              : p.status === 'PENDING_PAYMENT'
                                ? 'Menunggu Pembayaran'
                                : 'Aktif'
                          }
                          tone={
                            p.status === 'COMPLETED'
                              ? 'karya'
                              : p.status === 'PENDING_PAYMENT'
                                ? 'gold'
                                : 'pustaka'
                          }
                        />
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => setSelectedProjectId(p.id)}
                        >
                          Kelola Proyek
                        </Button>
                      </div>
                    </div>

                    <ProjectProgressTimeline
                      stage={p.progressStage}
                      progressPct={p.progressPct}
                      compact
                    />

                    <div className="flex flex-wrap gap-4 text-xs text-[#5C5855] pt-1 border-t border-[#D8D2C8]">
                      <span>Deliverables: {p.counts.deliverablesTotal}</span>
                      <span>
                        Menunggu persetujuan: {p.counts.deliverablesPending}
                      </span>
                      <span>Dokumen: {p.counts.documentsTotal}</span>
                      <span>Diskusi/Brief: {p.counts.messagesTotal}</span>
                      <span>
                        Kuota revisi: {p.revisionsUsed}/{p.revisionLimit}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ))}

        {/* 3. QUOTATION */}
        {activeTab === 'quotations' && (
          <div className="space-y-4">
            {requestsQuery.isLoading && <LoadingState label="Memuat daftar quotation..." />}
            {requestsQuery.isError && (
              <ErrorState
                message="Gagal memuat quotation."
                onRetry={() => requestsQuery.refetch()}
              />
            )}
            {!requestsQuery.isLoading && allQuotations.length === 0 && (
              <EmptyState
                title="Belum ada penawaran (quotation)"
                description="Setelah Anda mengajukan layanan, tim Limena Karya akan meninjau kebutuhan dan mengirimkan rincian quotation di sini."
              />
            )}
            <div className="space-y-4">
              {allQuotations.map((q: any) => (
                <div
                  key={q.id}
                  className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-[#5C5855]">
                        <span className="font-mono font-semibold text-[#141414]">
                          {q.code}
                        </span>{' '}
                        (Rev #{q.revisionNumber ?? 1}) · {q.serviceRequestCode} ·{' '}
                        <span className="text-[#6B1D2A]">{q.serviceName}</span>
                      </p>
                      <h3 className="font-editorial text-2xl font-normal text-[#141414] mt-1">
                        {q.projectTitle}
                      </h3>
                    </div>
                    <div className="text-right">
                      <StatusBadge
                        status={q.status}
                        label={q.status}
                        tone={
                          q.status === 'APPROVED'
                            ? 'karya'
                            : q.status === 'REJECTED'
                              ? 'coral'
                              : q.status === 'SENT'
                                ? 'gold'
                                : 'neutral'
                        }
                      />
                      <p className="text-2xl font-semibold text-[#6B1D2A] tabular-nums mt-1">
                        {formatIdr(q.amountIdr)}
                      </p>
                    </div>
                  </div>

                  {q.items?.length > 0 && (
                    <div className="rounded-none border border-[#D8D2C8] divide-y divide-[#D8D2C8] text-xs">
                      {q.items.map((it: any) => (
                        <div
                          key={it.id}
                          className="flex items-center justify-between gap-2 px-4 py-2"
                        >
                          <span>
                            <span className="font-mono text-[10px] text-[#5C5855] mr-1.5">
                              [{it.itemType || 'SERVICE'}]
                            </span>
                            {it.description} &times; {it.quantity}
                          </span>
                          <span className="font-mono tabular-nums font-medium">
                            {formatIdr(it.subtotalIdr)}
                          </span>
                        </div>
                      ))}
                      {(q.discountIdr ?? 0) > 0 && (
                        <div className="flex items-center justify-between gap-2 px-4 py-2 text-[#6B1D2A]">
                          <span>
                            Diskon {q.discountNote ? `(${q.discountNote})` : ''}
                          </span>
                          <span className="font-mono tabular-nums">
                            -{formatIdr(q.discountIdr)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <p className="text-sm text-[#141414]">{q.scopeSummary}</p>
                  {q.adminNotes && (
                    <p className="text-xs text-[#5C5855] italic">
                      Catatan Admin: {q.adminNotes}
                    </p>
                  )}
                  <p className="text-xs text-[#5C5855] tabular-nums">
                    Estimasi {q.estimatedDays} hari kerja · Berlaku hingga {q.validUntil}
                  </p>

                  {q.status === 'SENT' && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-[#D8D2C8]">
                      <Button
                        size="sm"
                        variant="default"
                        disabled={respondQuotationMutation.isPending}
                        onClick={() =>
                          respondQuotationMutation.mutate({
                            quotationId: q.id,
                            decision: 'APPROVE',
                          })
                        }
                      >
                        <Check className="h-3.5 w-3.5" />
                        Setujui Penawaran
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setQuoNotes('');
                          setQuoActionTarget({
                            quotation: q,
                            decision: 'REQUEST_ADJUSTMENT',
                          });
                        }}
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" />
                        Minta Perubahan
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setQuoNotes('');
                          setQuoActionTarget({ quotation: q, decision: 'REJECT' });
                        }}
                      >
                        <X className="h-3.5 w-3.5" />
                        Tolak
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. KONTRAK & INVOICE */}
        {activeTab === 'contracts' && (
          <div className="space-y-10">
            <section className="space-y-4">
              <h2 className="font-editorial text-2xl font-normal text-[#141414]">
                Kontrak Digital &amp; Versi Kontrak
              </h2>
              {contractsQuery.isLoading && <LoadingState label="Memuat kontrak..." />}
              {contractsQuery.data?.contracts?.length === 0 && (
                <EmptyState
                  title="Belum ada kontrak"
                  description="Kontrak digital beserta riwayat versinya akan ditampilkan setelah quotation Anda disetujui."
                />
              )}
              <div className="space-y-4">
                {(contractsQuery.data?.contracts ?? []).map((c: any) => (
                  <div
                    key={c.id}
                    className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#5C5855]">
                          <span className="font-mono font-semibold text-[#141414]">
                            {c.code}
                          </span>{' '}
                          · Versi {c.versionNumber ?? 1}
                          {c.isGhostwriting ? ' · Ghostwriting' : ''}
                        </p>
                        <h3 className="font-editorial text-xl font-normal text-[#141414] mt-1">
                          {c.title}
                        </h3>
                        {c.totalValueIdr && (
                          <p className="text-sm font-semibold text-[#6B1D2A] tabular-nums mt-1">
                            Nilai Kontrak: {formatIdr(c.totalValueIdr)}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge
                          status={c.approvalStatus}
                          label={
                            c.approvalStatus === 'SIGNED'
                              ? 'Disetujui & Ditandatangani'
                              : c.approvalStatus === 'REVISION_REQUESTED'
                                ? 'Revisi Diminta'
                                : 'Menunggu Persetujuan'
                          }
                          tone={
                            c.approvalStatus === 'SIGNED'
                              ? 'karya'
                              : c.approvalStatus === 'REVISION_REQUESTED'
                                ? 'coral'
                                : 'gold'
                          }
                        />
                        {c.serviceRequestId && (
                          <Button
                            size="sm"
                            variant={c.approvalStatus === 'SIGNED' ? 'outline' : 'pustaka'}
                            onClick={() => {
                              setContractTarget(c);
                              setSignedName(dbUser?.name || '');
                              setTermsAccepted(false);
                              setCopyrightAgreed(Boolean(c.copyrightTransferAgreed));
                              setContractNotes('');
                            }}
                          >
                            <FileSignature className="h-3.5 w-3.5" />
                            {c.approvalStatus === 'SIGNED'
                              ? 'Lihat Kontrak'
                              : 'Tinjau & Tanda Tangan'}
                          </Button>
                        )}
                      </div>
                    </div>

                    {c.versions?.length > 0 && (
                      <div className="border-t border-[#D8D2C8] pt-3 space-y-1.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5C5855]">
                          Riwayat Versi Kontrak
                        </p>
                        {c.versions.map((v: any) => (
                          <p key={v.id} className="text-xs text-[#5C5855]">
                            <span className="font-mono font-semibold text-[#141414]">
                              v{v.versionNumber}
                            </span>{' '}
                            · {v.changeNote || 'Pembaruan kontrak'} ·{' '}
                            {new Date(v.createdAt).toLocaleString('id-ID')}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="font-editorial text-2xl font-normal text-[#141414]">
                Invoice &amp; Riwayat Pembayaran
              </h2>
              {invoicesQuery.isLoading && <LoadingState label="Memuat invoice..." />}
              {invoicesQuery.data?.invoices?.length === 0 && (
                <EmptyState
                  title="Belum ada invoice"
                  description="Invoice akan terbit setelah kontrak ditandatangani atau Anda menyelesaikan checkout buku."
                />
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(invoicesQuery.data?.invoices ?? []).map((inv: any) => {
                  const sourceLabel =
                    inv.sourceType === 'KARYA_SERVICE'
                      ? 'Layanan Limena Karya'
                      : inv.sourceType === 'BOOK_ORDER'
                        ? 'Pesanan Buku'
                        : inv.sourceType;
                  const paymentStatusLabel = (status: string) =>
                    status === 'VERIFIED'
                      ? 'Terverifikasi'
                      : status === 'AWAITING_VERIFICATION'
                        ? 'Menunggu Verifikasi'
                        : status === 'REJECTED'
                          ? 'Ditolak'
                          : status === 'PENDING'
                            ? 'Menunggu'
                            : status;
                  const paymentEventLabel = (evType: string) =>
                    evType === 'VERIFIED'
                      ? 'Diverifikasi'
                      : evType === 'PROOF_UPLOADED'
                        ? 'Bukti Diunggah'
                        : evType === 'REJECTED'
                          ? 'Ditolak'
                          : evType === 'CREATED'
                            ? 'Tagihan Dibuat'
                            : evType;
                  return (
                    <div
                      key={inv.id}
                      className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-xs text-[#5C5855]">
                            {inv.code} · {sourceLabel}
                          </p>
                          <p className="text-2xl font-semibold text-[#141414] tabular-nums mt-1">
                            {formatIdr(inv.amountIdr)}
                          </p>
                        </div>
                        <StatusBadge status={inv.status} />
                      </div>
                      <p className="text-xs text-[#5C5855]">
                        Jatuh tempo: <strong>{inv.dueDate}</strong>
                        {inv.paymentReference ? ` · Ref: ${inv.paymentReference}` : ''}
                      </p>
                      {(inv.status === 'UNPAID' || inv.status === 'REJECTED') && (
                        <Button size="sm" variant="default" onClick={() => setPayTarget(inv)}>
                          <CreditCard className="h-3.5 w-3.5" />
                          Konfirmasi Pembayaran
                        </Button>
                      )}

                      {inv.payments?.length > 0 && (
                        <div className="border-t border-[#D8D2C8] pt-3 space-y-2">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5C5855]">
                            Riwayat Pembayaran ({inv.payments.length})
                          </p>
                          {inv.payments.map((pay: any) => (
                            <div
                              key={pay.id}
                              className="rounded-none border border-[#D8D2C8] bg-[#F7F5F0] p-2.5 text-xs space-y-1"
                            >
                              <div className="flex justify-between gap-2">
                                <span className="font-mono font-semibold text-[#141414]">
                                  {pay.code}
                                </span>
                                <span className="font-semibold text-[#6B1D2A]">
                                  {paymentStatusLabel(pay.status)}
                                </span>
                              </div>
                              <p className="text-[#5C5855]">
                                {pay.method} · Ref: {pay.referenceCode || '-'} ·{' '}
                                {formatIdr(pay.amountIdr)}
                              </p>
                              {pay.events?.length > 0 && (
                                <div className="space-y-0.5 pt-1 border-t border-[#D8D2C8]">
                                  {pay.events.map((ev: any) => (
                                    <p key={ev.id} className="text-[10px] text-[#5C5855]">
                                      <strong className="text-[#141414]">
                                        {paymentEventLabel(ev.eventType)}
                                      </strong>{' '}
                                      · {ev.notes}
                                    </p>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* 6. DELIVERABLES */}
        {activeTab === 'deliverables' && (
          <div className="space-y-4">
            {deliverablesQuery.isLoading && (
              <LoadingState label="Memuat deliverables..." />
            )}
            {deliverablesQuery.data?.deliverables?.length === 0 && (
              <EmptyState
                title="Belum ada deliverables"
                description="Hasil pekerjaan yang diunggah tim Limena Karya akan tersedia di sini untuk diunduh secara aman, disetujui, atau diajukan revisi."
              />
            )}
            <div className="space-y-4">
              {(deliverablesQuery.data?.deliverables ?? []).map((del: any) => {
                const meta = getDeliverableStatusMeta(del.status);
                return (
                  <div
                    key={del.id}
                    className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-[#5C5855]">
                          <span className="font-mono font-semibold text-[#141414]">
                            {del.projectCode}
                          </span>{' '}
                          · {del.projectTitle}
                        </p>
                        <h3 className="font-editorial text-xl font-normal text-[#141414] mt-1">
                          {del.title}{' '}
                          <span className="font-mono text-xs text-[#5C5855]">
                            ({del.versionLabel})
                          </span>
                        </h3>
                        {del.description && (
                          <p className="text-xs text-[#5C5855] mt-1">{del.description}</p>
                        )}
                      </div>
                      <StatusBadge
                        status={del.status}
                        label={meta.label}
                        tone={meta.tone}
                      />
                    </div>
                    <p className="text-[11px] font-mono text-[#5C5855]">
                      Kuota revisi proyek: {del.revisionsUsed}/{del.revisionLimit} terpakai
                    </p>
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-[#D8D2C8]">
                      {del.downloadUrl && del.file && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            try {
                              await downloadSecureFile(
                                del.downloadUrl,
                                del.file.originalName,
                              );
                            } catch (err) {
                              toast.error(
                                err instanceof Error
                                  ? err.message
                                  : 'Gagal mengunduh berkas.',
                              );
                            }
                          }}
                        >
                          <Download className="h-3.5 w-3.5" />
                          Unduh {del.file.originalName}
                        </Button>
                      )}
                      {del.status !== 'APPROVED' && (
                        <>
                          <Button
                            size="sm"
                            variant="default"
                            disabled={respondDeliverableMutation.isPending}
                            onClick={() =>
                              respondDeliverableMutation.mutate({
                                deliverableId: del.id,
                                decision: 'APPROVE',
                              })
                            }
                          >
                            <Check className="h-3.5 w-3.5" />
                            Setujui Hasil
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={del.revisionsUsed >= del.revisionLimit}
                            onClick={() => {
                              setRevDelTarget(del);
                              setRevDelFeedback('');
                            }}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Ajukan Revisi
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* PENGAJUAN LAYANAN */}
        {activeTab === 'requests' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
            <div className="xl:col-span-5 rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-5">
              <div className="space-y-1">
                <h2 className="font-editorial text-2xl font-normal text-[#141414]">
                  Ajukan Layanan Baru
                </h2>
                <p className="text-xs text-[#5C5855]">
                  Pilih layanan Limena Karya (termasuk brief khusus Ghostwriting bila diperlukan).
                </p>
              </div>
              <ServiceRequestForm
                compact
                services={servicesQuery.data?.services ?? []}
                selectedServiceId={preselectedServiceId || undefined}
                onSuccess={() => invalidateAll()}
              />
            </div>

            <div className="xl:col-span-7 space-y-4">
              <h2 className="font-editorial text-2xl font-normal text-[#141414]">
                Riwayat Permintaan Layanan Saya
              </h2>
              {requestsQuery.isLoading && (
                <LoadingState label="Memuat permintaan layanan..." />
              )}
              {requestsQuery.data?.serviceRequests?.length === 0 && (
                <EmptyState
                  title="Belum ada permintaan layanan"
                  description="Gunakan formulir di sebelah kiri untuk mengajukan proyek bersama Limena Karya."
                />
              )}
              {(requestsQuery.data?.serviceRequests ?? []).map((sr: any) => {
                const statusMeta = getKaryaStatusMeta(sr.status);
                return (
                  <div
                    key={sr.id}
                    className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#5C5855]">
                          <span className="font-mono font-semibold text-[#141414]">
                            {sr.code}
                          </span>{' '}
                          · <span className="text-[#6B1D2A]">{sr.serviceName}</span>
                        </p>
                        <h3 className="font-editorial text-2xl font-normal text-[#141414] mt-1">
                          {sr.projectTitle}
                        </h3>
                      </div>
                      <StatusBadge
                        status={sr.status}
                        label={statusMeta.label}
                        tone={statusMeta.tone}
                      />
                    </div>
                    <KaryaWorkflowStepper status={sr.status} />
                    {sr.workflowLogs?.length > 0 && (
                      <div className="border-t border-[#D8D2C8] pt-3 space-y-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5C5855] inline-flex items-center gap-1">
                          <History className="h-3 w-3" />
                          Riwayat Alur
                        </p>
                        {sr.workflowLogs.slice(0, 3).map((log: any) => (
                          <p key={log.id} className="text-[11px] text-[#5C5855]">
                            <span className="font-mono text-[#141414]">{log.stage}</span> ·{' '}
                            {log.note}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ORDERS */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            {ordersQuery.isLoading && <LoadingState label="Memuat riwayat pesanan..." />}
            {ordersQuery.data?.orders?.length === 0 && (
              <EmptyState
                title="Belum ada pesanan buku"
                description="Pesanan buku Anda dari Toko Buku LIMENA akan ditampilkan di sini."
              />
            )}
            {ordersQuery.data?.orders?.map((order: any) => (
              <div
                key={order.id}
                className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4"
              >
                <div className="flex flex-wrap justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs text-[#5C5855]">{order.code}</p>
                    <p className="font-semibold text-[#141414]">
                      Penerima: {order.recipientName} ({order.phone})
                    </p>
                    <p className="text-xs text-[#5C5855]">{order.shippingAddress}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-semibold text-[#141414] tabular-nums">
                      {formatIdr(order.totalIdr)}
                    </p>
                    <p className="text-xs font-mono text-[#5C5855]">
                      Status: {order.status}
                    </p>
                  </div>
                </div>
                {order.invoice && order.invoice.status === 'UNPAID' && (
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => setPayTarget(order.invoice)}
                  >
                    Bayar Invoice {order.invoice.code}
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}

        {activeTab === 'security' && <AccountSecuritySection />}

        {/* Quotation Adjust/Reject Dialog */}
        <Dialog
          open={Boolean(quoActionTarget)}
          onOpenChange={(o) => !o && setQuoActionTarget(null)}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {quoActionTarget?.decision === 'REQUEST_ADJUSTMENT'
                  ? `Minta Perubahan: ${quoActionTarget.quotation.code}`
                  : `Tolak Quotation: ${quoActionTarget?.quotation.code}`}
              </DialogTitle>
              <DialogDescription>
                Tuliskan catatan atau alasan Anda minimal 5 karakter.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <Textarea
                rows={4}
                value={quoNotes}
                onChange={(e) => setQuoNotes(e.target.value)}
                placeholder="Tuliskan catatan Anda..."
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setQuoActionTarget(null)}>
                  Batal
                </Button>
                <Button
                  variant={quoActionTarget?.decision === 'REJECT' ? 'destructive' : 'karya'}
                  disabled={quoNotes.trim().length < 5 || respondQuotationMutation.isPending}
                  onClick={() =>
                    quoActionTarget &&
                    respondQuotationMutation.mutate({
                      quotationId: quoActionTarget.quotation.id,
                      decision: quoActionTarget.decision,
                      customerNotes: quoNotes,
                    })
                  }
                >
                  Kirim Respons
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Deliverable Revision Dialog */}
        <Dialog
          open={Boolean(revDelTarget)}
          onOpenChange={(o) => !o && setRevDelTarget(null)}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Ajukan Revisi: {revDelTarget?.title}</DialogTitle>
              <DialogDescription>
                Kuota revisi sesuai kontrak tersisa{' '}
                <strong>
                  {revDelTarget
                    ? Math.max(0, revDelTarget.revisionLimit - revDelTarget.revisionsUsed)
                    : 0}
                </strong>{' '}
                putaran.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <Textarea
                rows={4}
                value={revDelFeedback}
                onChange={(e) => setRevDelFeedback(e.target.value)}
                placeholder="Tuliskan rincian revisi yang diminta..."
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setRevDelTarget(null)}>
                  Batal
                </Button>
                <Button
                  variant="default"
                  disabled={
                    revDelFeedback.trim().length < 5 ||
                    respondDeliverableMutation.isPending
                  }
                  onClick={() =>
                    revDelTarget &&
                    respondDeliverableMutation.mutate({
                      deliverableId: revDelTarget.id,
                      decision: 'REQUEST_REVISION',
                      feedback: revDelFeedback,
                    })
                  }
                >
                  Kirim Revisi
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Digital Contract Viewer & Signing Dialog */}
        <Dialog
          open={Boolean(contractTarget)}
          onOpenChange={(o) => !o && setContractTarget(null)}
        >
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{contractTarget?.title}</DialogTitle>
              <DialogDescription>
                Nomor kontrak: <span className="font-mono">{contractTarget?.code}</span> ·
                Versi {contractTarget?.versionNumber ?? 1} · Status:{' '}
                {contractTarget?.approvalStatus}
              </DialogDescription>
            </DialogHeader>
            {contractTarget && (
              <div className="space-y-5">
                <DigitalContractViewer contract={contractTarget} />
                {contractTarget.approvalStatus !== 'SIGNED' && (
                  <div className="rounded-none border border-[#D8D2C8] bg-[#F7F5F0] p-4 space-y-3">
                    <div>
                      <Label htmlFor="ctr-signed-name">Nama Lengkap Penanda Tangan</Label>
                      <Input
                        id="ctr-signed-name"
                        value={signedName}
                        onChange={(e) => setSignedName(e.target.value)}
                      />
                    </div>
                    <label className="flex items-start gap-2 text-xs text-[#141414] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={termsAccepted}
                        onChange={(e) => setTermsAccepted(e.target.checked)}
                        className="mt-0.5"
                      />
                      <span>
                        Saya telah membaca dan menyetujui seluruh ketentuan kontrak di atas.
                      </span>
                    </label>
                    {contractTarget.isGhostwriting && (
                      <label className="flex items-start gap-2 text-xs font-semibold text-[#141414] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={copyrightAgreed}
                          onChange={(e) => setCopyrightAgreed(e.target.checked)}
                          className="mt-0.5"
                        />
                        <span>
                          Saya menyetujui secara tertulis ketentuan hak cipta, kepemilikan
                          naskah, dan kredit penulis pada klausul ghostwriting di atas.
                        </span>
                      </label>
                    )}
                    <Textarea
                      rows={2}
                      value={contractNotes}
                      onChange={(e) => setContractNotes(e.target.value)}
                      placeholder="Catatan revisi kontrak (opsional)..."
                    />
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        variant="outline"
                        disabled={
                          contractNotes.trim().length < 5 ||
                          respondContractMutation.isPending
                        }
                        onClick={() =>
                          respondContractMutation.mutate({
                            contractId: contractTarget.id,
                            decision: 'REQUEST_REVISION',
                          })
                        }
                      >
                        Minta Revisi Kontrak
                      </Button>
                      <Button
                        variant="default"
                        disabled={respondContractMutation.isPending}
                        onClick={() =>
                          respondContractMutation.mutate({
                            contractId: contractTarget.id,
                            decision: 'SIGN',
                          })
                        }
                      >
                        <FileSignature className="h-4 w-4" />
                        Tandatangani Kontrak Digital
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Payment Confirmation Dialog */}
        <Dialog
          open={Boolean(payTarget)}
          onOpenChange={(open) => !open && setPayTarget(null)}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Konfirmasi Pembayaran {payTarget?.code}</DialogTitle>
              <DialogDescription>
                Total tagihan:{' '}
                <strong className="tabular-nums">
                  {payTarget ? formatIdr(payTarget.amountIdr) : ''}
                </strong>
                . Setelah dikirim, Admin akan memverifikasi pembayaran Anda.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="pay-method">Metode Transfer</Label>
                <select
                  id="pay-method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="flex h-10 w-full rounded-none border border-[#D8D2C8] bg-[#FFFFFF] px-3 text-sm"
                >
                  <option value="Transfer Bank BCA">
                    Transfer Bank BCA (PT Lintas Menara Nalar)
                  </option>
                  <option value="Transfer Bank Mandiri">Transfer Bank Mandiri</option>
                  <option value="Virtual Account QRIS">Virtual Account / QRIS</option>
                </select>
              </div>
              <div>
                <Label htmlFor="pay-ref">Nomor Referensi / Berita Transfer</Label>
                <Input
                  id="pay-ref"
                  placeholder="Contoh: TRX-2026-88412"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="pay-proof">Unggah Bukti Transfer (Opsional, maks. 4 MB)</Label>
                <input
                  id="pay-proof"
                  type="file"
                  disabled={uploadingProof}
                  onChange={uploadProofFile}
                  className="text-xs text-[#5C5855]"
                />
                {proofName && (
                  <p className="text-[11px] text-[#6B1D2A] mt-1">
                    Terunggah: {proofName}
                  </p>
                )}
              </div>
              <Button
                variant="default"
                className="w-full"
                disabled={!paymentRef.trim() || uploadingProof || submitPaymentMutation.isPending}
                onClick={() => submitPaymentMutation.mutate()}
              >
                {submitPaymentMutation.isPending
                  ? 'Mengirim...'
                  : 'Kirim Konfirmasi Pembayaran'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </CustomerLayout>
  );
}
