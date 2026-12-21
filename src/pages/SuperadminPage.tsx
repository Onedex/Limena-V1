import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Activity,
  Bell,
  CheckCheck,
  CheckCircle2,
  DatabaseBackup,
  ExternalLink,
  History,
  KeyRound,
  LayoutDashboard,
  MailCheck,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Shield,
  ShieldAlert,
  UserCheck,
  UserCog,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../lib/firebase';
import { formatIdr } from '../lib/domain';
import {
  ACCOUNT_STATUS_LABELS,
  ADMIN_DEPARTMENTS,
  GRANULAR_ADMIN_PERMISSIONS,
  type AccountStatus,
  type AdminDepartmentCode,
} from '../lib/authDomain';
import { AdminLayout, PublicLayout } from '../layouts/Layouts';
import {
  AuthGate,
  ErrorState,
  LoadingState,
  PortalAccessDenied,
} from '../components/StateViews';
import { AccountSecuritySection } from '../components/auth/AccountSecuritySection';
import { DataTable, SearchBar, StatusBadge, type SidebarNavItem } from '../components/ds';
import { Button } from '../components/ui/button';
import { Input, Label, SelectInput, Textarea } from '../components/ui/primitives';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';

type SuperadminTab =
  | 'overview'
  | 'admins'
  | 'writers'
  | 'customers'
  | 'superadmins'
  | 'config'
  | 'monitoring'
  | 'notifications'
  | 'audit';

export function SuperadminPage() {
  const {
    isAuthenticated,
    dbUser,
    accountType,
    loading: authLoading,
    reauthenticate,
  } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<SuperadminTab>('overview');
  const [search, setSearch] = useState('');

  // Latest invitation preview banner
  const [invitePreview, setInvitePreview] = useState<{
    email: string;
    role: string;
    url: string;
  } | null>(null);

  // Create Admin Modal
  const [openCreateAdmin, setOpenCreateAdmin] = useState(false);
  const [admName, setAdmName] = useState('');
  const [admEmail, setAdmEmail] = useState('');
  const [admPhone, setAdmPhone] = useState('');
  const [admTitle, setAdmTitle] = useState('');
  const [admDept, setAdmDept] = useState<AdminDepartmentCode>('ADMIN_OPERASIONAL');
  const [admPerms, setAdmPerms] = useState<string[]>(
    ADMIN_DEPARTMENTS[0].defaultPermissions,
  );

  // Edit Admin Permissions + Reauth Modal
  const [editAdminTarget, setEditAdminTarget] = useState<any | null>(null);
  const [editDept, setEditDept] = useState<AdminDepartmentCode>('ADMIN_OPERASIONAL');
  const [editPerms, setEditPerms] = useState<string[]>([]);
  const [reauthPassword, setReauthPassword] = useState('');
  const [reauthTotp, setReauthTotp] = useState('');

  // Create Writer Modal
  const [openCreateWriter, setOpenCreateWriter] = useState(false);
  const [wrtName, setWrtName] = useState('');
  const [wrtEmail, setWrtEmail] = useState('');
  const [wrtPenName, setWrtPenName] = useState('');
  const [wrtPhone, setWrtPhone] = useState('');
  const [wrtExpertise, setWrtExpertise] = useState('');
  const [wrtGenre, setWrtGenre] = useState('');
  const [wrtAffiliation, setWrtAffiliation] = useState('');
  const [wrtBio, setWrtBio] = useState('');
  const [wrtCoop, setWrtCoop] = useState<'CANDIDATE' | 'ACTIVE' | 'CONTRACTED'>(
    'CANDIDATE',
  );
  const [writerError, setWriterError] = useState<string | null>(null);

  // Create Superadmin Modal
  const [openCreateSuper, setOpenCreateSuper] = useState(false);
  const [supName, setSupName] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supTitle, setSupTitle] = useState('Superadmin LIMENA');
  const [supPassword, setSupPassword] = useState('');
  const [supReauthPass, setSupReauthPass] = useState('');
  const [supReauthTotp, setSupReauthTotp] = useState('');

  // System Config state + Reauth
  const [cfgAllowReg, setCfgAllowReg] = useState(true);
  const [cfgReqAdmin2fa, setCfgReqAdmin2fa] = useState(true);
  const [cfgMaintenance, setCfgMaintenance] = useState(false);
  const [cfgRoyaltyPct, setCfgRoyaltyPct] = useState('15');
  const [cfgRevisionLimit, setCfgRevisionLimit] = useState('2');
  const [cfgSupportEmail, setCfgSupportEmail] = useState('');
  const [cfgSupportWa, setCfgSupportWa] = useState('');
  const [cfgBanner, setCfgBanner] = useState('');
  const [cfgReauthOpen, setCfgReauthOpen] = useState(false);
  const [cfgReauthPass, setCfgReauthPass] = useState('');
  const [cfgReauthTotp, setCfgReauthTotp] = useState('');

  // Backup Export Reauth Modal
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [backupPass, setBackupPass] = useState('');
  const [backupTotp, setBackupTotp] = useState('');

  const isSuperadmin = Boolean(isAuthenticated && accountType === 'SUPERADMIN');

  const usersQuery = useQuery<{ users: any[] }>({
    queryKey: ['superadmin-managed-users'],
    enabled: isSuperadmin,
    queryFn: async () => {
      const res = await authFetch('/api/v1/admin/users');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memuat direktori akun.');
      return data;
    },
  });

  const executiveQuery = useQuery<any>({
    queryKey: ['superadmin-executive-overview'],
    enabled: isSuperadmin && activeTab === 'overview',
    queryFn: async () => {
      const res = await authFetch('/api/v1/superadmin/overview');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memuat ringkasan eksekutif.');
      return data;
    },
  });

  const configQuery = useQuery<any>({
    queryKey: ['superadmin-system-config'],
    enabled: isSuperadmin && activeTab === 'config',
    queryFn: async () => {
      const res = await authFetch('/api/v1/superadmin/config');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memuat konfigurasi sistem.');
      return data;
    },
  });

  useEffect(() => {
    const c = configQuery.data?.config;
    if (!c) return;
    setCfgAllowReg(Boolean(c.allowCustomerRegistration));
    setCfgReqAdmin2fa(Boolean(c.requireAdminTwoFactor));
    setCfgMaintenance(Boolean(c.maintenanceMode));
    setCfgRoyaltyPct(String(c.defaultPustakaRoyaltyPct ?? 15));
    setCfgRevisionLimit(String(c.defaultKaryaRevisionLimit ?? 2));
    setCfgSupportEmail(c.supportEmail || '');
    setCfgSupportWa(c.supportWhatsapp || '');
    setCfgBanner(c.announcementBanner || '');
  }, [configQuery.data]);

  const monitoringQuery = useQuery<any>({
    queryKey: ['superadmin-monitoring'],
    enabled: isSuperadmin && activeTab === 'monitoring',
    queryFn: async () => {
      const res = await authFetch('/api/v1/superadmin/monitoring');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memuat monitoring sistem.');
      return data;
    },
  });

  const notificationsQuery = useQuery<any>({
    queryKey: ['v1-notifications'],
    enabled: isSuperadmin,
    queryFn: async () => {
      const res = await authFetch('/api/v1/notifications');
      if (!res.ok) return { notifications: [], unreadCount: 0 };
      return res.json();
    },
  });

  const catalogQuery = useQuery<{ departments: any[]; permissions: any[] }>({
    queryKey: ['superadmin-rbac-catalog'],
    enabled: isSuperadmin,
    queryFn: async () => {
      const res = await authFetch('/api/v1/admin/departments');
      if (!res.ok) throw new Error('Gagal memuat daftar divisi & permission.');
      return res.json();
    },
  });

  const statusQuery = useQuery<{ initialized: boolean; superadminCount: number }>({
    queryKey: ['superadmin-setup-status'],
    enabled: isSuperadmin,
    queryFn: async () => {
      const res = await fetch('/api/v1/auth/superadmin-status');
      return res.json();
    },
  });

  const auditQuery = useQuery<{ auditLogs: any[] }>({
    queryKey: ['superadmin-audit-logs'],
    enabled: isSuperadmin && activeTab === 'audit',
    queryFn: async () => {
      const res = await authFetch('/api/v1/audit-logs?limit=100');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memuat audit log.');
      return data;
    },
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['superadmin-managed-users'] });
    queryClient.invalidateQueries({ queryKey: ['superadmin-audit-logs'] });
    queryClient.invalidateQueries({ queryKey: ['superadmin-setup-status'] });
    queryClient.invalidateQueries({ queryKey: ['superadmin-executive-overview'] });
    queryClient.invalidateQueries({ queryKey: ['superadmin-system-config'] });
    queryClient.invalidateQueries({ queryKey: ['superadmin-monitoring'] });
    queryClient.invalidateQueries({ queryKey: ['v1-notifications'] });
  };

  const createAdminMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch('/api/v1/superadmin/admins', {
        method: 'POST',
        body: JSON.stringify({
          name: admName,
          email: admEmail,
          phone: admPhone || undefined,
          jobTitle: admTitle || undefined,
          departmentCode: admDept,
          permissionCodes: admPerms,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal membuat akun Admin.');
      return data;
    },
    onSuccess: (data) => {
      toast.success(`Akun Admin ${data.user.email} dibuat & undangan aktivasi diterbitkan.`);
      setInvitePreview({
        email: data.user.email,
        role: `ADMIN (${admDept})`,
        url: data.invitation.activationUrlPreview,
      });
      setOpenCreateAdmin(false);
      setAdmName('');
      setAdmEmail('');
      setAdmPhone('');
      setAdmTitle('');
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateAdminPermsMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editAdminTarget) return;
      const reauthToken = await reauthenticate(
        reauthPassword,
        reauthTotp.trim() || undefined,
      );
      const res = await authFetch(
        `/api/v1/superadmin/admins/${editAdminTarget.id}/permissions`,
        {
          method: 'PATCH',
          headers: { 'X-Reauth-Token': reauthToken },
          body: JSON.stringify({
            departmentCode: editDept,
            permissionCodes: editPerms,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui permission Admin.');
      return data;
    },
    onSuccess: () => {
      toast.success('Divisi dan matriks permission Admin diperbarui.');
      setEditAdminTarget(null);
      setReauthPassword('');
      setReauthTotp('');
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createWriterMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      setWriterError(null);
      const res = await authFetch('/api/v1/admin/writers', {
        method: 'POST',
        body: JSON.stringify({
          name: wrtName,
          email: wrtEmail,
          penName: wrtPenName || undefined,
          phone: wrtPhone || undefined,
          expertise: wrtExpertise || undefined,
          genreFocus: wrtGenre || undefined,
          affiliation: wrtAffiliation || undefined,
          biography: wrtBio || undefined,
          cooperationStatus: wrtCoop,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal membuat akun Writer.');
      return data;
    },
    onSuccess: (data) => {
      toast.success(`Akun Writer ${data.user.email} dibuat & undangan aktivasi dikirim.`);
      setInvitePreview({
        email: data.user.email,
        role: 'WRITER',
        url: data.invitation.activationUrlPreview,
      });
      setOpenCreateWriter(false);
      setWrtName('');
      setWrtEmail('');
      setWrtPenName('');
      setWrtPhone('');
      setWrtExpertise('');
      setWrtGenre('');
      setWrtAffiliation('');
      setWrtBio('');
      setWriterError(null);
      invalidateAll();
    },
    onError: (err: Error) => {
      setWriterError(err.message);
      toast.error(err.message);
    },
  });

  const createSuperadminMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const reauthToken = await reauthenticate(
        supReauthPass,
        supReauthTotp.trim() || undefined,
      );
      const res = await authFetch('/api/v1/superadmin/superadmins', {
        method: 'POST',
        headers: { 'X-Reauth-Token': reauthToken },
        body: JSON.stringify({
          name: supName,
          email: supEmail,
          phone: supPhone || undefined,
          title: supTitle || undefined,
          password: supPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menambah Superadmin.');
      return data;
    },
    onSuccess: (data) => {
      toast.success(`Akun Superadmin ${data.user.email} berhasil ditambahkan.`);
      setOpenCreateSuper(false);
      setSupName('');
      setSupEmail('');
      setSupPhone('');
      setSupPassword('');
      setSupReauthPass('');
      setSupReauthTotp('');
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const resendInviteMutation = useMutation({
    mutationFn: async (user: any) => {
      const res = await authFetch(`/api/v1/admin/users/${user.id}/resend-invitation`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim ulang undangan.');
      return { user, data };
    },
    onSuccess: ({ user, data }) => {
      toast.success(`Undangan aktivasi baru diterbitkan untuk ${user.email}.`);
      setInvitePreview({
        email: user.email,
        role: user.accountType,
        url: data.invitation.activationUrlPreview,
      });
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const statusMutation = useMutation({
    mutationFn: async ({
      userId,
      status,
    }: {
      userId: number;
      status: Extract<AccountStatus, 'ACTIVE' | 'SUSPENDED' | 'INACTIVE'>;
    }) => {
      const res = await authFetch(`/api/v1/admin/users/${userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui status akun.');
      return data;
    },
    onSuccess: () => {
      toast.success('Status akun diperbarui.');
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const resolveReviewMutation = useMutation({
    mutationFn: async (userId: number) => {
      const res = await authFetch(`/api/v1/superadmin/migration-review/${userId}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ note: 'Ditinjau & diverifikasi dari Console Superadmin' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menandai review migrasi.');
      return data;
    },
    onSuccess: () => {
      toast.success('Status peninjauan migrasi akun ditandai selesai.');
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const saveConfigMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const reauthToken = await reauthenticate(
        cfgReauthPass,
        cfgReauthTotp.trim() || undefined,
      );
      const res = await authFetch('/api/v1/superadmin/config', {
        method: 'PATCH',
        headers: { 'X-Reauth-Token': reauthToken },
        body: JSON.stringify({
          allowCustomerRegistration: cfgAllowReg,
          requireAdminTwoFactor: cfgReqAdmin2fa,
          maintenanceMode: cfgMaintenance,
          defaultPustakaRoyaltyPct: Number(cfgRoyaltyPct) || 15,
          defaultKaryaRevisionLimit: Number(cfgRevisionLimit) || 2,
          supportEmail: cfgSupportEmail,
          supportWhatsapp: cfgSupportWa,
          announcementBanner: cfgBanner,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan konfigurasi sistem.');
      return data;
    },
    onSuccess: () => {
      toast.success('Konfigurasi sistem LIMENA diperbarui & dicatat ke audit log.');
      setCfgReauthOpen(false);
      setCfgReauthPass('');
      setCfgReauthTotp('');
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const exportBackupMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const reauthToken = await reauthenticate(
        backupPass,
        backupTotp.trim() || undefined,
      );
      const res = await authFetch('/api/v1/superadmin/backup', {
        headers: { 'X-Reauth-Token': reauthToken },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengekspor backup database.');
      return data;
    },
    onSuccess: (payload) => {
      const blob = new Blob([JSON.stringify(payload.backup, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `limena-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Snapshot backup JSON berhasil diunduh.');
      setBackupModalOpen(false);
      setBackupPass('');
      setBackupTotp('');
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const markAllNotifReadMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/v1/notifications/read-all', { method: 'POST' });
      if (!res.ok) throw new Error('Gagal menandai notifikasi.');
      return res.json();
    },
    onSuccess: () => {
      toast.success('Semua notifikasi ditandai sudah dibaca.');
      invalidateAll();
    },
  });

  const allUsers = usersQuery.data?.users ?? [];
  const counts = useMemo(
    () => ({
      CUSTOMER: allUsers.filter((u) => u.accountType === 'CUSTOMER').length,
      WRITER: allUsers.filter((u) => u.accountType === 'WRITER').length,
      ADMIN: allUsers.filter((u) => u.accountType === 'ADMIN').length,
      SUPERADMIN: allUsers.filter((u) => u.accountType === 'SUPERADMIN').length,
      REVIEW: allUsers.filter((u) => u.requiresReview).length,
    }),
    [allUsers],
  );

  const filterBySearch = (list: any[]) => {
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (u) =>
        String(u.name).toLowerCase().includes(q) ||
        String(u.email).toLowerCase().includes(q) ||
        String(u.departmentCode || '').toLowerCase().includes(q),
    );
  };

  if (authLoading) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-6xl px-4 py-12">
          <LoadingState label="Memverifikasi otoritas Superadmin..." />
        </div>
      </PublicLayout>
    );
  }

  if (!isAuthenticated) {
    return (
      <PublicLayout>
        <div className="px-4">
          <AuthGate
            title="Console Superadmin LIMENA"
            description="Halaman ini hanya dapat diakses oleh otoritas Superadmin PT Lintas Menara Nalar."
          />
        </div>
      </PublicLayout>
    );
  }

  if (accountType !== 'SUPERADMIN') {
    return (
      <PublicLayout>
        <div className="px-4">
          <PortalAccessDenied
            requiredAccountTypes={['SUPERADMIN']}
            portalName="Console Superadmin"
          />
        </div>
      </PublicLayout>
    );
  }

  const unreadNotifCount = Number(notificationsQuery.data?.unreadCount ?? 0);

  const navItems: SidebarNavItem[] = [
    {
      id: 'overview',
      group: 'Otoritas Utama',
      label: 'Ringkasan Eksekutif',
      icon: <LayoutDashboard className="h-4 w-4 shrink-0" />,
      badge: counts.REVIEW > 0 ? counts.REVIEW : undefined,
    },
    {
      id: 'admins',
      group: 'Manajemen Akun',
      label: 'Akun Admin & RBAC',
      icon: <UserCog className="h-4 w-4 shrink-0" />,
      badge: counts.ADMIN,
    },
    {
      id: 'writers',
      group: 'Manajemen Akun',
      label: 'Akun Writer (Penulis)',
      icon: <Users className="h-4 w-4 shrink-0" />,
      badge: counts.WRITER,
    },
    {
      id: 'customers',
      group: 'Manajemen Akun',
      label: 'Akun Customer',
      icon: <UserCheck className="h-4 w-4 shrink-0" />,
      badge: counts.CUSTOMER,
    },
    {
      id: 'superadmins',
      group: 'Sistem & Keamanan',
      label: 'Superadmin & 2FA',
      icon: <Shield className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'config',
      group: 'Sistem & Keamanan',
      label: 'Konfigurasi Sistem',
      icon: <Settings className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'monitoring',
      group: 'Sistem & Keamanan',
      label: 'Monitoring & Backup',
      icon: <Activity className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'notifications',
      group: 'Sistem & Keamanan',
      label: 'Notifikasi Sistem',
      icon: <Bell className="h-4 w-4 shrink-0" />,
      badge: unreadNotifCount > 0 ? unreadNotifCount : undefined,
    },
    {
      id: 'audit',
      group: 'Sistem & Keamanan',
      label: 'Audit Log Sistem',
      icon: <History className="h-4 w-4 shrink-0" />,
    },
  ];

  const departments = catalogQuery.data?.departments?.length
    ? catalogQuery.data.departments
    : ADMIN_DEPARTMENTS;

  const permModules = Array.from(
    new Set(GRANULAR_ADMIN_PERMISSIONS.map((p) => p.module)),
  );

  return (
    <AdminLayout
      navItems={navItems}
      activeNavId={activeTab}
      onNavSelect={(id) => {
        setActiveTab(id as SuperadminTab);
        setSearch('');
      }}
      title="Console Superadmin LIMENA"
      subtitle="Manajemen Identitas Akun, Departemen Admin, RBAC Granular & Keamanan Sistem"
      userLabel={`${dbUser?.name} (SUPERADMIN)`}
      breadcrumbs={[
        { label: 'LIMENA', to: '/' },
        { label: 'Superadmin', to: '/superadmin' },
      ]}
      actions={
        <Button size="sm" variant="outline" asChild>
          <Link to="/admin">
            <ExternalLink className="h-3.5 w-3.5" />
            Buka Dashboard Operasional
          </Link>
        </Button>
      }
    >
      <div className="space-y-6">
        {invitePreview && (
          <div className="border border-[#6B1D2A] bg-[#FFFFFF] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6B1D2A]">
                Undangan Aktivasi Terbit ({invitePreview.role})
              </p>
              <p className="text-sm text-[#141414]">
                Tautan aktivasi untuk <strong>{invitePreview.email}</strong>:
              </p>
              <p className="font-mono text-xs text-[#141414] break-all bg-[#F7F5F0] px-2.5 py-1.5 border border-[#D8D2C8]">
                {invitePreview.url}
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  navigator.clipboard?.writeText(
                    `${window.location.origin}${invitePreview.url}`,
                  );
                  toast.success('Tautan aktivasi disalin ke clipboard.');
                }}
              >
                Salin Tautan
              </Button>
              <Button size="sm" variant="default" asChild>
                <Link to={invitePreview.url}>Buka Halaman Aktivasi</Link>
              </Button>
            </div>
          </div>
        )}

        {/* TAB 1: EXECUTIVE OVERVIEW & MIGRATION */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#D8D2C8] border border-[#141414]">
              {[
                { label: 'Akun Customer', value: counts.CUSTOMER, hint: 'Registrasi mandiri / Pembeli' },
                { label: 'Akun Writer', value: counts.WRITER, hint: 'Undangan resmi penulis' },
                { label: 'Akun Admin', value: counts.ADMIN, hint: 'Operasional berbasis divisi' },
                { label: 'Akun Superadmin', value: counts.SUPERADMIN, hint: statusQuery.data?.initialized ? 'Setup Awal Terkunci' : 'Belum terkunci' },
              ].map((card) => (
                <div key={card.label} className="bg-[#FFFFFF] p-5">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5C5855]">
                    {card.label}
                  </p>
                  <p className="mt-2 font-editorial text-3xl font-normal text-[#141414] tabular-nums">
                    {card.value}
                  </p>
                  <p className="mt-1 text-[11px] text-[#5C5855]">{card.hint}</p>
                </div>
              ))}
            </div>

            {executiveQuery.data && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-5">
                  <p className="text-xs text-[#5C5855]">Pesanan Layanan &amp; Buku</p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums text-[#141414]">
                    {executiveQuery.data.serviceOrdersCount} layanan · {executiveQuery.data.booksOrdersCount} buku
                  </p>
                  <p className="mt-1 text-xs text-[#5C5855]">
                    {executiveQuery.data.activeProjectsCount} proyek aktif · {executiveQuery.data.completedProjectsCount} selesai
                  </p>
                </div>
                <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-5">
                  <p className="text-xs text-[#5C5855]">Naskah, Produksi &amp; Sertifikat</p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums text-[#141414]">
                    {executiveQuery.data.manuscriptsCount} naskah · {executiveQuery.data.certificatesIssuedCount} sertifikat
                  </p>
                  <p className="mt-1 text-xs text-[#5C5855]">
                    {executiveQuery.data.scoutingCount} scouting · {executiveQuery.data.writerAssignmentsCount} penugasan
                  </p>
                </div>
                <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-5">
                  <p className="text-xs text-[#5C5855]">Pendapatan Lunas (Bruto)</p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums text-[#6B1D2A]">
                    {formatIdr(executiveQuery.data.finance?.paidRevenueIdr ?? 0)}
                  </p>
                  <p className="mt-1 text-xs text-[#5C5855] tabular-nums">
                    Tagihan tertunda: {formatIdr(executiveQuery.data.finance?.unpaidInvoicesIdr ?? 0)}
                  </p>
                </div>
                <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-5">
                  <p className="text-xs text-[#5C5855]">Arus Kas Bersih &amp; Antrean</p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums text-[#141414]">
                    {formatIdr(executiveQuery.data.finance?.netRevenueIdr ?? 0)}
                  </p>
                  <p className="mt-1 text-xs text-[#5C5855]">
                    {executiveQuery.data.openConsultationsCount} konsultasi baru · {executiveQuery.data.openSupportCount} tiket aktif
                  </p>
                </div>
              </div>
            )}

            <section className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-editorial text-xl font-normal text-[#141414]">
                    Akun Hasil Migrasi Memerlukan Tinjauan ({counts.REVIEW})
                  </h2>
                  <p className="text-xs text-[#5C5855]">
                    Akun lama yang dimigrasikan secara otomatis dan ditandai{' '}
                    <span className="font-mono">requiresReview</span> agar hak aksesnya dapat diverifikasi ulang.
                  </p>
                </div>
              </div>

              {counts.REVIEW === 0 ? (
                <div className="border border-[#D8D2C8] bg-[#F7F5F0] p-4 flex items-center gap-3 text-xs text-[#141414]">
                  <CheckCircle2 className="h-4 w-4 text-[#1E4D3B]" />
                  <span>Seluruh akun migrasi telah ditinjau.</span>
                </div>
              ) : (
                <div className="divide-y divide-[#D8D2C8] border border-[#D8D2C8]">
                  {allUsers
                    .filter((u) => u.requiresReview)
                    .map((u) => (
                      <div
                        key={u.id}
                        className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5">
                          <p className="font-semibold text-[#141414]">
                            {u.name}{' '}
                            <span className="font-mono text-[#6B1D2A]">
                              [{u.accountType}]
                            </span>
                          </p>
                          <p className="text-[#5C5855]">{u.email}</p>
                          {u.migrationNote && (
                            <p className="text-[#5C5855]">{u.migrationNote}</p>
                          )}
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={resolveReviewMutation.isPending}
                          onClick={() => resolveReviewMutation.mutate(u.id)}
                        >
                          Tandai Selesai Tinjau
                        </Button>
                      </div>
                    ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: ADMINS & GRANULAR RBAC */}
        {activeTab === 'admins' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <SearchBar
                value={search}
                onChange={setSearch}
                placeholder="Cari Admin berdasarkan nama, email, atau divisi..."
                className="sm:max-w-sm"
              />
              <Button
                variant="default"
                onClick={() => {
                  const defaultDept = ADMIN_DEPARTMENTS[0];
                  setAdmDept(defaultDept.code);
                  setAdmPerms(defaultDept.defaultPermissions);
                  setOpenCreateAdmin(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Buat Akun Admin Baru
              </Button>
            </div>

            {usersQuery.isError ? (
              <ErrorState message={(usersQuery.error as Error).message} />
            ) : (
              <DataTable
                loading={usersQuery.isLoading}
                data={filterBySearch(allUsers.filter((u) => u.accountType === 'ADMIN'))}
                rowKey={(u: any) => u.id}
                emptyTitle="Belum ada akun Admin"
                columns={[
                  {
                    key: 'admin',
                    header: 'Identitas Admin',
                    render: (u: any) => (
                      <div>
                        <p className="font-semibold text-[#141414]">{u.name}</p>
                        <p className="text-xs text-[#5C5855] font-mono">{u.email}</p>
                      </div>
                    ),
                  },
                  {
                    key: 'dept',
                    header: 'Divisi & Jabatan',
                    render: (u: any) => (
                      <div className="text-xs">
                        <p className="font-mono font-semibold text-[#141414]">
                          {u.departmentCode || u.adminProfile?.departmentCode || '-'}
                        </p>
                        <p className="text-[#5C5855]">
                          {u.adminProfile?.jobTitle || 'Admin Operasional'}
                        </p>
                      </div>
                    ),
                  },
                  {
                    key: 'perms',
                    header: 'Izin Aktif',
                    render: (u: any) => (
                      <span className="font-mono text-xs text-[#141414]">
                        {(u.granularPermissions ?? []).length} permission
                      </span>
                    ),
                  },
                  {
                    key: 'status',
                    header: 'Status',
                    render: (u: any) => (
                      <StatusBadge
                        status={u.accountStatus}
                        label={ACCOUNT_STATUS_LABELS[u.accountStatus as AccountStatus] || u.accountStatus}
                        tone={
                          u.accountStatus === 'ACTIVE'
                            ? 'karya'
                            : u.accountStatus === 'INVITATION_SENT'
                              ? 'gold'
                              : 'coral'
                        }
                      />
                    ),
                  },
                  {
                    key: 'actions',
                    header: 'Aksi',
                    align: 'right',
                    render: (u: any) => (
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditAdminTarget(u);
                            setEditDept(
                              (u.departmentCode ||
                                u.adminProfile?.departmentCode ||
                                'ADMIN_OPERASIONAL') as AdminDepartmentCode,
                            );
                            setEditPerms(u.granularPermissions ?? []);
                            setReauthPassword('');
                            setReauthTotp('');
                          }}
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Atur Izin
                        </Button>
                        {u.accountStatus === 'INVITATION_SENT' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => resendInviteMutation.mutate(u)}
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Kirim Ulang
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant={u.accountStatus === 'ACTIVE' ? 'destructive' : 'karya'}
                          onClick={() =>
                            statusMutation.mutate({
                              userId: u.id,
                              status: u.accountStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                            })
                          }
                        >
                          {u.accountStatus === 'ACTIVE' ? 'Tangguhkan' : 'Aktifkan'}
                        </Button>
                      </div>
                    ),
                  },
                ]}
              />
            )}
          </div>
        )}

        {/* TAB 3: WRITERS */}
        {activeTab === 'writers' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <SearchBar
                value={search}
                onChange={setSearch}
                placeholder="Cari Writer berdasarkan nama atau email..."
                className="sm:max-w-sm"
              />
              <Button
                variant="default"
                onClick={() => {
                  setWriterError(null);
                  setOpenCreateWriter(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Buat &amp; Undang Akun Writer
              </Button>
            </div>

            <DataTable
              loading={usersQuery.isLoading}
              data={filterBySearch(allUsers.filter((u) => u.accountType === 'WRITER'))}
              rowKey={(u: any) => u.id}
              emptyTitle="Belum ada akun Writer"
              columns={[
                {
                  key: 'writer',
                  header: 'Identitas Penulis',
                  render: (u: any) => (
                    <div>
                      <p className="font-semibold text-[#141414]">
                        {u.writerProfile?.penName || u.name}
                      </p>
                      <p className="text-xs text-[#5C5855] font-mono">
                        {u.email} · {u.writerProfile?.writerCode || `WRT-${u.id}`}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'coop',
                  header: 'Kerja Sama',
                  render: (u: any) => (
                    <span className="font-mono text-xs text-[#141414]">
                      {u.writerProfile?.cooperationStatus || 'CANDIDATE'}
                    </span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status Aktivasi',
                  render: (u: any) => (
                    <StatusBadge
                      status={u.accountStatus}
                      label={ACCOUNT_STATUS_LABELS[u.accountStatus as AccountStatus] || u.accountStatus}
                      tone={
                        u.accountStatus === 'ACTIVE'
                          ? 'karya'
                          : u.accountStatus === 'INVITATION_SENT'
                            ? 'gold'
                            : 'coral'
                      }
                    />
                  ),
                },
                {
                  key: 'actions',
                  header: 'Aksi',
                  align: 'right',
                  render: (u: any) => (
                    <div className="flex flex-wrap justify-end gap-2">
                      {(u.accountStatus === 'INVITATION_SENT' ||
                        u.accountStatus === 'PENDING_INVITATION') && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => resendInviteMutation.mutate(u)}
                        >
                          <MailCheck className="h-3.5 w-3.5" />
                          Kirim Ulang Undangan
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant={u.accountStatus === 'ACTIVE' ? 'destructive' : 'karya'}
                        onClick={() =>
                          statusMutation.mutate({
                            userId: u.id,
                            status: u.accountStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                          })
                        }
                      >
                        {u.accountStatus === 'ACTIVE' ? 'Tangguhkan' : 'Aktifkan'}
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          </div>
        )}

        {/* TAB 4: CUSTOMERS */}
        {activeTab === 'customers' && (
          <div className="space-y-5">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Cari Customer berdasarkan nama atau email..."
              className="sm:max-w-sm"
            />
            <DataTable
              loading={usersQuery.isLoading}
              data={filterBySearch(allUsers.filter((u) => u.accountType === 'CUSTOMER'))}
              rowKey={(u: any) => u.id}
              emptyTitle="Belum ada akun Customer"
              columns={[
                {
                  key: 'cust',
                  header: 'Identitas Pelanggan',
                  render: (u: any) => (
                    <div>
                      <p className="font-semibold text-[#141414]">{u.name}</p>
                      <p className="text-xs text-[#5C5855] font-mono">
                        {u.email} · {u.customerProfile?.customerCode || `CUST-${u.id}`}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status Akun',
                  render: (u: any) => (
                    <StatusBadge
                      status={u.accountStatus}
                      label={ACCOUNT_STATUS_LABELS[u.accountStatus as AccountStatus] || u.accountStatus}
                      tone={u.accountStatus === 'ACTIVE' ? 'karya' : 'gold'}
                    />
                  ),
                },
                {
                  key: 'actions',
                  header: 'Aksi',
                  align: 'right',
                  render: (u: any) => (
                    <Button
                      size="sm"
                      variant={u.accountStatus === 'ACTIVE' ? 'destructive' : 'karya'}
                      onClick={() =>
                        statusMutation.mutate({
                          userId: u.id,
                          status: u.accountStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                        })
                      }
                    >
                      {u.accountStatus === 'ACTIVE' ? 'Tangguhkan' : 'Aktifkan'}
                    </Button>
                  ),
                },
              ]}
            />
          </div>
        )}

        {/* TAB 5: SUPERADMINS & 2FA/SESSIONS */}
        {activeTab === 'superadmins' && (
          <div className="space-y-8">
            <section className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-editorial text-xl font-normal text-[#141414]">
                    Otoritas Superadmin Terdaftar
                  </h2>
                  <p className="text-xs text-[#5C5855]">
                    Pembuatan Superadmin tambahan wajib melewati verifikasi ulang kata sandi (Re-Auth) dan dicatat di audit log.
                  </p>
                </div>
                <Button size="sm" variant="default" onClick={() => setOpenCreateSuper(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Superadmin
                </Button>
              </div>
              <div className="divide-y divide-[#D8D2C8] border border-[#D8D2C8]">
                {allUsers
                  .filter((u) => u.accountType === 'SUPERADMIN')
                  .map((s) => (
                    <div
                      key={s.id}
                      className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#141414]">
                          {s.name}{' '}
                          {s.id === dbUser?.id && (
                            <span className="font-mono text-[#6B1D2A]">(Anda)</span>
                          )}
                        </p>
                        <p className="font-mono text-[#5C5855]">
                          {s.email} · {s.superadminProfile?.superadminCode || `SUP-${s.id}`} ·
                          2FA: {s.twoFactorEnabled ? 'Aktif' : 'Belum Aktif'}
                        </p>
                      </div>
                      <StatusBadge
                        status={s.accountStatus}
                        label={s.accountStatus}
                        tone="karya"
                      />
                    </div>
                  ))}
              </div>
            </section>

            <AccountSecuritySection />
          </div>
        )}

        {/* TAB 6: SYSTEM CONFIGURATION (RE-AUTH PROTECTED) */}
        {activeTab === 'config' && (
          <div className="space-y-6">
            {configQuery.isLoading ? (
              <LoadingState label="Memuat konfigurasi sistem..." rows={4} />
            ) : (
              <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-5 max-w-3xl">
                <div className="border-b border-[#D8D2C8] pb-3">
                  <h2 className="font-editorial text-xl text-[#141414]">
                    Konfigurasi Global Platform LIMENA
                  </h2>
                  <p className="text-xs text-[#5C5855]">
                    Setiap perubahan konfigurasi kritikal memerlukan verifikasi ulang kata sandi Superadmin.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>Royalti Default Limena Pustaka (%)</Label>
                    <Input
                      type="number"
                      min={1}
                      max={80}
                      value={cfgRoyaltyPct}
                      onChange={(e) => setCfgRoyaltyPct(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Batas Revisi Default Limena Karya</Label>
                    <Input
                      type="number"
                      min={0}
                      max={20}
                      value={cfgRevisionLimit}
                      onChange={(e) => setCfgRevisionLimit(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Email Dukungan Resmi</Label>
                    <Input
                      type="email"
                      value={cfgSupportEmail}
                      onChange={(e) => setCfgSupportEmail(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>WhatsApp Dukungan Resmi</Label>
                    <Input
                      value={cfgSupportWa}
                      onChange={(e) => setCfgSupportWa(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <Label>Pesan Pengumuman Banner Sistem (Opsional)</Label>
                  <Input
                    value={cfgBanner}
                    placeholder="Kosongkan bila tidak ada pengumuman aktif"
                    onChange={(e) => setCfgBanner(e.target.value)}
                  />
                </div>

                <div className="space-y-3 border-t border-[#D8D2C8] pt-4 text-sm">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cfgAllowReg}
                      onChange={(e) => setCfgAllowReg(e.target.checked)}
                      className="accent-[#6B1D2A]"
                    />
                    <span>Izinkan registrasi mandiri akun Customer di halaman publik</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cfgReqAdmin2fa}
                      onChange={(e) => setCfgReqAdmin2fa(e.target.checked)}
                      className="accent-[#6B1D2A]"
                    />
                    <span>Wajibkan kebijakan 2FA untuk akun Admin &amp; Superadmin</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cfgMaintenance}
                      onChange={(e) => setCfgMaintenance(e.target.checked)}
                      className="accent-[#6B1D2A]"
                    />
                    <span className="text-[#6B1D2A] font-medium">
                      Mode Pemeliharaan Sistem (Maintenance Mode)
                    </span>
                  </label>
                </div>

                <div className="flex justify-end">
                  <Button
                    variant="default"
                    onClick={() => {
                      setCfgReauthPass('');
                      setCfgReauthTotp('');
                      setCfgReauthOpen(true);
                    }}
                  >
                    <Save className="h-4 w-4" />
                    Simpan Konfigurasi (Re-Auth)
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 7: MONITORING & BACKUP */}
        {activeTab === 'monitoring' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-[#D8D2C8] bg-[#FFFFFF] p-5">
              <div>
                <h2 className="font-editorial text-xl text-[#141414]">
                  Kesehatan Sistem, Sesi Aktif &amp; Backup Data
                </h2>
                <p className="text-xs text-[#5C5855]">
                  Unduh snapshot lengkap seluruh tabel operasional dalam format JSON teraudit.
                </p>
              </div>
              <Button
                variant="default"
                onClick={() => {
                  setBackupPass('');
                  setBackupTotp('');
                  setBackupModalOpen(true);
                }}
              >
                <DatabaseBackup className="h-4 w-4" />
                Ekspor Backup JSON (Re-Auth)
              </Button>
            </div>

            {monitoringQuery.isLoading ? (
              <LoadingState label="Memuat telemetri keamanan & sesi..." rows={4} />
            ) : monitoringQuery.data ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-4">
                    <p className="text-xs text-[#5C5855]">Status Basis Data</p>
                    <p className="mt-1 font-mono text-sm font-semibold text-[#1E4D3B]">
                      {monitoringQuery.data.health.databaseConnected ? 'TERHUBUNG' : 'TERPUTUS'}
                    </p>
                  </div>
                  <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-4">
                    <p className="text-xs text-[#5C5855]">Penyimpanan Berkas</p>
                    <p className="mt-1 font-mono text-sm font-semibold text-[#141414]">
                      {monitoringQuery.data.health.storageMode}
                    </p>
                  </div>
                  <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-4">
                    <p className="text-xs text-[#5C5855]">Sesi Masuk Aktif</p>
                    <p className="mt-1 font-editorial text-2xl tabular-nums text-[#141414]">
                      {monitoringQuery.data.health.activeSessionCount}
                    </p>
                  </div>
                  <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-4">
                    <p className="text-xs text-[#5C5855]">Peringatan Keamanan Terbaru</p>
                    <p className="mt-1 font-editorial text-2xl tabular-nums text-[#6B1D2A]">
                      {monitoringQuery.data.health.recentSecurityAlertsCount}
                    </p>
                  </div>
                </div>

                <DataTable
                  loading={false}
                  data={monitoringQuery.data.sessions ?? []}
                  rowKey={(s: any) => s.id}
                  emptyTitle="Belum ada sesi login tercatat"
                  columns={[
                    {
                      key: 'user',
                      header: 'Akun & Jenis',
                      render: (s: any) => (
                        <div>
                          <p className="font-semibold text-[#141414]">
                            {s.user?.name || `User #${s.userId}`}
                          </p>
                          <p className="font-mono text-xs text-[#5C5855]">
                            {s.user?.email} [{s.user?.accountType}]
                          </p>
                        </div>
                      ),
                    },
                    {
                      key: 'ip',
                      header: 'Alamat IP & Agen',
                      render: (s: any) => (
                        <div className="text-xs text-[#5C5855]">
                          <p className="font-mono">{s.ipAddress || '-'}</p>
                          <p className="truncate max-w-xs">{s.userAgent || '-'}</p>
                        </div>
                      ),
                    },
                    {
                      key: 'status',
                      header: 'Status Sesi',
                      render: (s: any) => (
                        <StatusBadge
                          status={s.isActive ? 'AKTIF' : 'BERAKHIR'}
                          tone={s.isActive ? 'karya' : 'neutral'}
                        />
                      ),
                    },
                  ]}
                />
              </>
            ) : null}
          </div>
        )}

        {/* TAB 8: SYSTEM NOTIFICATIONS */}
        {activeTab === 'notifications' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-[#141414] tabular-nums">
                {unreadNotifCount} notifikasi belum dibaca
              </p>
              {unreadNotifCount > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => markAllNotifReadMutation.mutate()}
                >
                  <CheckCheck className="h-4 w-4" />
                  Tandai Semua Dibaca
                </Button>
              )}
            </div>
            {(notificationsQuery.data?.notifications ?? []).length === 0 ? (
              <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-6 text-center text-xs text-[#5C5855]">
                Belum ada notifikasi sistem.
              </div>
            ) : (
              <div className="divide-y divide-[#D8D2C8] border border-[#D8D2C8] bg-[#FFFFFF]">
                {notificationsQuery.data.notifications.map((n: any) => (
                  <div
                    key={n.id}
                    className={`p-4 space-y-1 text-xs ${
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
        )}

        {/* TAB 9: IMMUTABLE AUDIT LOG */}
        {activeTab === 'audit' && (
          <div className="space-y-4">
            <div className="border border-[#D8D2C8] bg-[#F7F5F0] px-4 py-3 text-xs text-[#5C5855]">
              Catatan Audit Log bersifat <strong>permanen dan tidak dapat dihapus atau dimodifikasi (immutable)</strong> untuk kepatuhan keamanan.
            </div>
            <DataTable
              loading={auditQuery.isLoading}
              data={auditQuery.data?.auditLogs ?? []}
              rowKey={(l: any) => l.id}
              emptyTitle="Belum ada catatan audit log"
              columns={[
                {
                  key: 'time',
                  header: 'Waktu',
                  render: (l: any) => (
                    <span className="font-mono text-xs text-[#5C5855] tabular-nums">
                      {new Date(l.createdAt).toLocaleString('id-ID')}
                    </span>
                  ),
                },
                {
                  key: 'action',
                  header: 'Aksi',
                  render: (l: any) => (
                    <span className="font-mono text-xs font-semibold text-[#141414]">
                      {l.action}
                    </span>
                  ),
                },
                {
                  key: 'entity',
                  header: 'Entitas & Aktor',
                  render: (l: any) => (
                    <span className="text-xs text-[#5C5855]">
                      {l.entityType} #{l.entityId} · Actor #{l.actorUserId ?? 'System'}
                    </span>
                  ),
                },
              ]}
            />
          </div>
        )}

        {/* DIALOG: CREATE ADMIN */}
        <Dialog open={openCreateAdmin} onOpenChange={setOpenCreateAdmin}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Buat Akun Admin &amp; Tetapkan Divisi RBAC</DialogTitle>
              <DialogDescription>
                Admin baru akan menerima tautan aktivasi sekali pakai untuk menetapkan kata sandi pribadinya.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={(e) => createAdminMutation.mutate(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Nama Lengkap</Label>
                  <Input
                    required
                    value={admName}
                    onChange={(e) => setAdmName(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Email Login Resmi</Label>
                  <Input
                    type="email"
                    required
                    value={admEmail}
                    onChange={(e) => setAdmEmail(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Divisi / Departemen</Label>
                  <SelectInput
                    value={admDept}
                    onChange={(e) => {
                      const code = e.target.value as AdminDepartmentCode;
                      setAdmDept(code);
                      const found = ADMIN_DEPARTMENTS.find((d) => d.code === code);
                      if (found) setAdmPerms(found.defaultPermissions);
                    }}
                  >
                    {departments.map((d: any) => (
                      <option key={d.code} value={d.code}>
                        {d.name} ({d.code})
                      </option>
                    ))}
                  </SelectInput>
                </div>
                <div>
                  <Label>Jabatan / Peran</Label>
                  <Input
                    placeholder="Contoh: Kepala Kurasi Naskah"
                    value={admTitle}
                    onChange={(e) => setAdmTitle(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <Label>Telepon (Opsional)</Label>
                <Input value={admPhone} onChange={(e) => setAdmPhone(e.target.value)} />
              </div>

              <div className="space-y-3 border border-[#D8D2C8] p-4 bg-[#F7F5F0]">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6B1D2A]">
                  Izin Granular Akun Admin ({admPerms.length} dipilih)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-64 overflow-y-auto pr-1">
                  {permModules.map((mod) => (
                    <div key={mod} className="bg-[#FFFFFF] border border-[#D8D2C8] p-3 space-y-1.5">
                      <p className="text-xs font-semibold text-[#141414]">{mod}</p>
                      {GRANULAR_ADMIN_PERMISSIONS.filter((p) => p.module === mod).map(
                        (perm) => {
                          const checked = admPerms.includes(perm.code);
                          return (
                            <label
                              key={perm.code}
                              className="flex items-start gap-2 text-[11px] text-[#5C5855] cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setAdmPerms((prev) =>
                                    checked
                                      ? prev.filter((c) => c !== perm.code)
                                      : [...prev, perm.code],
                                  )
                                }
                                className="mt-0.5 accent-[#6B1D2A]"
                              />
                              <span>
                                <strong className="font-mono text-[#141414]">{perm.code}</strong>
                              </span>
                            </label>
                          );
                        },
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <Button
                type="submit"
                variant="default"
                className="w-full"
                disabled={createAdminMutation.isPending}
              >
                {createAdminMutation.isPending
                  ? 'Memproses...'
                  : 'Buat Akun Admin & Terbitkan Undangan'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* DIALOG: EDIT ADMIN PERMISSIONS (WITH REAUTH) */}
        <Dialog
          open={Boolean(editAdminTarget)}
          onOpenChange={(o) => !o && setEditAdminTarget(null)}
        >
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                Ubah Divisi &amp; Permission: {editAdminTarget?.name}
              </DialogTitle>
              <DialogDescription>
                Perubahan hak akses Admin memerlukan verifikasi ulang kata sandi Superadmin (Re-Authentication).
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={(e) => updateAdminPermsMutation.mutate(e)} className="space-y-4">
              <div>
                <Label>Divisi</Label>
                <SelectInput
                  value={editDept}
                  onChange={(e) => setEditDept(e.target.value as AdminDepartmentCode)}
                >
                  {departments.map((d: any) => (
                    <option key={d.code} value={d.code}>
                      {d.name}
                    </option>
                  ))}
                </SelectInput>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-60 overflow-y-auto border border-[#D8D2C8] p-3 bg-[#F7F5F0]">
                {permModules.map((mod) => (
                  <div key={mod} className="bg-[#FFFFFF] border border-[#D8D2C8] p-3 space-y-1.5">
                    <p className="text-xs font-semibold text-[#141414]">{mod}</p>
                    {GRANULAR_ADMIN_PERMISSIONS.filter((p) => p.module === mod).map(
                      (perm) => {
                        const checked = editPerms.includes(perm.code);
                        return (
                          <label
                            key={perm.code}
                            className="flex items-start gap-2 text-[11px] text-[#5C5855] cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setEditPerms((prev) =>
                                  checked
                                    ? prev.filter((c) => c !== perm.code)
                                    : [...prev, perm.code],
                                )
                              }
                              className="mt-0.5 accent-[#6B1D2A]"
                            />
                            <span className="font-mono text-[#141414]">{perm.code}</span>
                          </label>
                        );
                      },
                    )}
                  </div>
                ))}
              </div>

              <div className="border-t border-[#D8D2C8] pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Konfirmasi Kata Sandi Superadmin Anda</Label>
                  <Input
                    type="password"
                    required
                    value={reauthPassword}
                    onChange={(e) => setReauthPassword(e.target.value)}
                    placeholder="Kata sandi Superadmin"
                  />
                </div>
                {dbUser?.twoFactorEnabled && (
                  <div>
                    <Label>Kode 2FA (6 Digit)</Label>
                    <Input
                      required
                      maxLength={6}
                      value={reauthTotp}
                      onChange={(e) => setReauthTotp(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                    />
                  </div>
                )}
              </div>

              <Button
                type="submit"
                variant="default"
                className="w-full"
                disabled={updateAdminPermsMutation.isPending}
              >
                {updateAdminPermsMutation.isPending
                  ? 'Memvalidasi & Menyimpan...'
                  : 'Simpan Perubahan Hak Akses'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* DIALOG: CREATE WRITER */}
        <Dialog open={openCreateWriter} onOpenChange={setOpenCreateWriter}>
          <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Buat &amp; Undang Akun Writer Baru</DialogTitle>
              <DialogDescription>
                Email Writer harus unik secara global dan tidak boleh sama dengan email akun Customer.
              </DialogDescription>
            </DialogHeader>
            {writerError && (
              <div className="border border-[#6B1D2A] bg-[#F7F5F0] p-3 text-xs text-[#6B1D2A] flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{writerError}</span>
              </div>
            )}
            <form onSubmit={(e) => createWriterMutation.mutate(e)} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Nama Lengkap</Label>
                  <Input
                    required
                    value={wrtName}
                    onChange={(e) => setWrtName(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Nama Pena (Pen Name)</Label>
                  <Input
                    value={wrtPenName}
                    onChange={(e) => setWrtPenName(e.target.value)}
                    placeholder="Opsional (default nama lengkap)"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Email Login Writer</Label>
                  <Input
                    type="email"
                    required
                    value={wrtEmail}
                    onChange={(e) => setWrtEmail(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Status Kerja Sama</Label>
                  <SelectInput
                    value={wrtCoop}
                    onChange={(e) => setWrtCoop(e.target.value as any)}
                  >
                    <option value="CANDIDATE">CANDIDATE (Calon Penulis)</option>
                    <option value="ACTIVE">ACTIVE (Penulis Aktif)</option>
                    <option value="CONTRACTED">CONTRACTED (Kontrak Terbit)</option>
                  </SelectInput>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label>Telepon</Label>
                  <Input value={wrtPhone} onChange={(e) => setWrtPhone(e.target.value)} />
                </div>
                <div>
                  <Label>Bidang Keahlian</Label>
                  <Input
                    value={wrtExpertise}
                    onChange={(e) => setWrtExpertise(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Fokus Genre</Label>
                  <Input value={wrtGenre} onChange={(e) => setWrtGenre(e.target.value)} />
                </div>
              </div>
              <div>
                <Label>Afiliasi / Institusi</Label>
                <Input
                  value={wrtAffiliation}
                  onChange={(e) => setWrtAffiliation(e.target.value)}
                />
              </div>
              <div>
                <Label>Biografi Singkat</Label>
                <Textarea
                  rows={2}
                  value={wrtBio}
                  onChange={(e) => setWrtBio(e.target.value)}
                />
              </div>
              <Button
                type="submit"
                variant="default"
                className="w-full"
                disabled={createWriterMutation.isPending}
              >
                {createWriterMutation.isPending
                  ? 'Mengirim Undangan...'
                  : 'Buat Akun Writer & Terbitkan Link Aktivasi'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* DIALOG: CREATE ADDITIONAL SUPERADMIN */}
        <Dialog open={openCreateSuper} onOpenChange={setOpenCreateSuper}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Tambah Akun Superadmin Baru</DialogTitle>
              <DialogDescription>
                Tindakan kritikal: memerlukan verifikasi ulang kata sandi Anda dan dicatat pada Audit Log.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={(e) => createSuperadminMutation.mutate(e)} className="space-y-3">
              <div>
                <Label>Nama Lengkap</Label>
                <Input
                  required
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                />
              </div>
              <div>
                <Label>Email Login Superadmin</Label>
                <Input
                  type="email"
                  required
                  value={supEmail}
                  onChange={(e) => setSupEmail(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Jabatan</Label>
                  <Input value={supTitle} onChange={(e) => setSupTitle(e.target.value)} />
                </div>
                <div>
                  <Label>Telepon</Label>
                  <Input value={supPhone} onChange={(e) => setSupPhone(e.target.value)} />
                </div>
              </div>
              <div>
                <Label>Kata Sandi Superadmin Baru</Label>
                <Input
                  type="password"
                  required
                  placeholder="Min. 8 karakter (huruf + angka)"
                  value={supPassword}
                  onChange={(e) => setSupPassword(e.target.value)}
                />
              </div>
              <div className="border-t border-[#D8D2C8] pt-3 space-y-2">
                <div>
                  <Label>Konfirmasi Kata Sandi Anda (Re-Auth)</Label>
                  <Input
                    type="password"
                    required
                    value={supReauthPass}
                    onChange={(e) => setSupReauthPass(e.target.value)}
                  />
                </div>
                {dbUser?.twoFactorEnabled && (
                  <div>
                    <Label>Kode 2FA (6 Digit)</Label>
                    <Input
                      required
                      maxLength={6}
                      value={supReauthTotp}
                      onChange={(e) => setSupReauthTotp(e.target.value.replace(/\D/g, ''))}
                    />
                  </div>
                )}
              </div>
              <Button
                type="submit"
                variant="default"
                className="w-full"
                disabled={createSuperadminMutation.isPending}
              >
                {createSuperadminMutation.isPending
                  ? 'Membuat Superadmin...'
                  : 'Tambahkan Superadmin'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* DIALOG: REAUTH FOR SYSTEM CONFIG */}
        <Dialog open={cfgReauthOpen} onOpenChange={setCfgReauthOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Konfirmasi Perubahan Konfigurasi Sistem</DialogTitle>
              <DialogDescription>
                Masukkan kata sandi Superadmin Anda untuk menyimpan perubahan kebijakan global.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={(e) => saveConfigMutation.mutate(e)} className="space-y-3">
              <div>
                <Label>Kata Sandi Superadmin Anda</Label>
                <Input
                  type="password"
                  required
                  value={cfgReauthPass}
                  onChange={(e) => setCfgReauthPass(e.target.value)}
                />
              </div>
              {dbUser?.twoFactorEnabled && (
                <div>
                  <Label>Kode 2FA (6 Digit)</Label>
                  <Input
                    required
                    maxLength={6}
                    value={cfgReauthTotp}
                    onChange={(e) => setCfgReauthTotp(e.target.value.replace(/\D/g, ''))}
                  />
                </div>
              )}
              <Button
                type="submit"
                variant="default"
                className="w-full"
                disabled={saveConfigMutation.isPending}
              >
                {saveConfigMutation.isPending ? 'Menyimpan...' : 'Verifikasi & Simpan'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* DIALOG: REAUTH FOR BACKUP JSON EXPORT */}
        <Dialog open={backupModalOpen} onOpenChange={setBackupModalOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Ekspor Backup Database (JSON)</DialogTitle>
              <DialogDescription>
                Snapshot berisi data pengguna (disanitasi tanpa password hash), pesanan, proyek, naskah, dan transaksi keuangan.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={(e) => exportBackupMutation.mutate(e)} className="space-y-3">
              <div>
                <Label>Kata Sandi Superadmin Anda</Label>
                <Input
                  type="password"
                  required
                  value={backupPass}
                  onChange={(e) => setBackupPass(e.target.value)}
                />
              </div>
              {dbUser?.twoFactorEnabled && (
                <div>
                  <Label>Kode 2FA (6 Digit)</Label>
                  <Input
                    required
                    maxLength={6}
                    value={backupTotp}
                    onChange={(e) => setBackupTotp(e.target.value.replace(/\D/g, ''))}
                  />
                </div>
              )}
              <Button
                type="submit"
                variant="default"
                className="w-full"
                disabled={exportBackupMutation.isPending}
              >
                {exportBackupMutation.isPending
                  ? 'Menyiapkan Backup...'
                  : 'Verifikasi & Unduh JSON'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}
