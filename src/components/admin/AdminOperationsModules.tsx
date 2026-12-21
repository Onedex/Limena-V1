import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Award,
  Check,
  Download,
  Eye,
  FilePlus2,
  LifeBuoy,
  MessageSquare,
  Plus,
  Send,
  ShieldAlert,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authFetch } from '../../lib/firebase';
import { formatIdr } from '../../lib/domain';
import {
  CERTIFICATE_TEMPLATES,
  CERTIFICATE_TYPES,
  SCOUTING_STATUSES,
  SCOUTING_STATUS_LABELS,
  validateSeparateWriterEmail,
  type ScoutingStatus,
} from '../../lib/operationsDomain';
import { DataTable, SearchBar, StatusBadge } from '../ds';
import { Button } from '../ui/button';
import { Input, Label, SelectInput, Textarea } from '../ui/primitives';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { EmptyState, ErrorState, LoadingState } from '../StateViews';

function formatShortDate(value: string | Date | null | undefined) {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

async function downloadSecureFile(url: string, filename: string) {
  const res = await authFetch(url);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Gagal mengunduh berkas.');
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

// ============================================================
// 1. ADMIN: PELANGGAN, KONSULTASI, BANTUAN & PESANAN MANUAL
// ============================================================
export function AdminCustomersModule() {
  const queryClient = useQueryClient();
  const { permissions } = useAuth();
  const canIssueOrders = permissions.includes('quotations:issue');

  const [subTab, setSubTab] = useState<'customers' | 'consultations' | 'support'>(
    'customers',
  );
  const [search, setSearch] = useState('');
  const [detailCustomerId, setDetailCustomerId] = useState<number | null>(null);

  // Reply consultation
  const [replyConsultTarget, setReplyConsultTarget] = useState<any | null>(null);
  const [consultReply, setConsultReply] = useState('');
  const [consultStatus, setConsultStatus] = useState<
    'IN_REVIEW' | 'REPLIED' | 'CONVERTED' | 'CLOSED'
  >('REPLIED');

  // Reply support
  const [replySupportTarget, setReplySupportTarget] = useState<any | null>(null);
  const [supportReply, setSupportReply] = useState('');
  const [supportStatus, setSupportStatus] = useState<'REPLIED' | 'CLOSED'>('REPLIED');

  // Manual Service Order
  const [manualCustomer, setManualCustomer] = useState<any | null>(null);
  const [manualServiceId, setManualServiceId] = useState('');
  const [manualPackageId, setManualPackageId] = useState('');
  const [manualProjectTitle, setManualProjectTitle] = useState('');
  const [manualRequirements, setManualRequirements] = useState('');
  const [manualAmountIdr, setManualAmountIdr] = useState('');
  const [manualWordCount, setManualWordCount] = useState('');
  const [manualPageCount, setManualPageCount] = useState('');
  const [manualDeadline, setManualDeadline] = useState('');

  const customersQuery = useQuery({
    queryKey: ['admin-customers-summary'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/customers');
      if (!res.ok) throw new Error('Gagal memuat data pelanggan & konsultasi.');
      return res.json();
    },
  });

  const detailQuery = useQuery({
    queryKey: ['admin-customer-detail', detailCustomerId],
    enabled: Boolean(detailCustomerId),
    queryFn: async () => {
      const res = await authFetch(`/api/admin/customers/${detailCustomerId}`);
      if (!res.ok) throw new Error('Gagal memuat detail pelanggan.');
      return res.json();
    },
  });

  const servicesCatalogQuery = useQuery({
    queryKey: ['public-services-catalog-admin'],
    enabled: Boolean(manualCustomer),
    queryFn: async () => {
      const res = await fetch('/api/services');
      if (!res.ok) throw new Error('Gagal memuat katalog layanan.');
      return res.json();
    },
  });

  const statusMutation = useMutation({
    mutationFn: async (payload: { userId: number; status: 'ACTIVE' | 'SUSPENDED' }) => {
      const res = await authFetch(`/api/v1/admin/users/${payload.userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: payload.status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui status.');
      return data;
    },
    onSuccess: () => {
      toast.success('Status akun pelanggan diperbarui.');
      queryClient.invalidateQueries({ queryKey: ['admin-customers-summary'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const replyConsultMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(
        `/api/admin/consultations/${replyConsultTarget.id}/reply`,
        {
          method: 'POST',
          body: JSON.stringify({
            adminReply: consultReply,
            status: consultStatus,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal membalas konsultasi.');
      return data;
    },
    onSuccess: () => {
      toast.success('Tanggapan konsultasi dikirim ke Portal Pelanggan.');
      setReplyConsultTarget(null);
      setConsultReply('');
      queryClient.invalidateQueries({ queryKey: ['admin-customers-summary'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const replySupportMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(
        `/api/admin/support-messages/${replySupportTarget.id}/reply`,
        {
          method: 'POST',
          body: JSON.stringify({
            adminReply: supportReply,
            status: supportStatus,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal membalas tiket bantuan.');
      return data;
    },
    onSuccess: () => {
      toast.success('Balasan tiket bantuan dikirim ke pelanggan.');
      setReplySupportTarget(null);
      setSupportReply('');
      queryClient.invalidateQueries({ queryKey: ['admin-customers-summary'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const manualOrderMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch('/api/admin/orders/manual', {
        method: 'POST',
        body: JSON.stringify({
          customerUserId: manualCustomer.id,
          serviceId: Number(manualServiceId),
          packageId: manualPackageId || null,
          projectTitle: manualProjectTitle,
          requirements: manualRequirements,
          agreedAmountIdr: Number(manualAmountIdr),
          wordCountEstimate: manualWordCount ? Number(manualWordCount) : null,
          pageCountEstimate: manualPageCount ? Number(manualPageCount) : null,
          targetDeadline: manualDeadline || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal membuat pesanan manual.');
      return data;
    },
    onSuccess: (data) => {
      toast.success(
        `Pesanan manual ${data.serviceRequest.code}, kontrak, dan invoice berhasil dibuat.`,
      );
      setManualCustomer(null);
      queryClient.invalidateQueries({ queryKey: ['admin-customers-summary'] });
      queryClient.invalidateQueries({ queryKey: ['admin-karya-requests'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const customers: any[] = customersQuery.data?.customers ?? [];
  const consultations: any[] = customersQuery.data?.consultations ?? [];
  const supportTickets: any[] = customersQuery.data?.supportTickets ?? [];

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        String(c.name).toLowerCase().includes(q) ||
        String(c.email).toLowerCase().includes(q) ||
        String(c.profile?.customerCode || '').toLowerCase().includes(q),
    );
  }, [customers, search]);

  const servicesList: any[] = servicesCatalogQuery.data?.services ?? [];
  const selectedService = servicesList.find(
    (s) => String(s.id) === String(manualServiceId),
  );

  if (customersQuery.isError) {
    return (
      <ErrorState
        message={(customersQuery.error as Error).message}
        onRetry={() => customersQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8D2C8] pb-3">
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={subTab === 'customers' ? 'default' : 'outline'}
            onClick={() => setSubTab('customers')}
          >
            <Users className="h-4 w-4" />
            Daftar Pelanggan ({customers.length})
          </Button>
          <Button
            size="sm"
            variant={subTab === 'consultations' ? 'default' : 'outline'}
            onClick={() => setSubTab('consultations')}
          >
            <MessageSquare className="h-4 w-4" />
            Konsultasi ({consultations.length})
          </Button>
          <Button
            size="sm"
            variant={subTab === 'support' ? 'default' : 'outline'}
            onClick={() => setSubTab('support')}
          >
            <LifeBuoy className="h-4 w-4" />
            Tiket Bantuan ({supportTickets.length})
          </Button>
        </div>

        {subTab === 'customers' && (
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Cari nama, email, kode pelanggan..."
            className="sm:w-72"
          />
        )}
      </div>

      {subTab === 'customers' && (
        <DataTable
          loading={customersQuery.isLoading}
          data={filteredCustomers}
          rowKey={(c: any) => c.id}
          emptyTitle="Belum ada pelanggan terdaftar"
          columns={[
            {
              key: 'customer',
              header: 'Pelanggan',
              render: (c: any) => (
                <div>
                  <p className="font-semibold text-[#141414]">{c.name}</p>
                  <p className="font-mono text-xs text-[#5C5855]">
                    {c.email} · {c.profile?.customerCode || `CUST-${c.id}`}
                  </p>
                  {c.phone && <p className="text-xs text-[#5C5855]">{c.phone}</p>}
                </div>
              ),
            },
            {
              key: 'activity',
              header: 'Aktivitas',
              render: (c: any) => (
                <div className="text-xs text-[#5C5855] tabular-nums space-y-0.5">
                  <p>
                    {c.stats.serviceRequestsCount} layanan · {c.stats.bookOrdersCount} buku
                  </p>
                  <p>
                    {c.stats.consultationsCount} konsultasi · {c.stats.openSupportCount} tiket
                  </p>
                </div>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (c: any) => (
                <StatusBadge
                  status={c.accountStatus}
                  tone={c.accountStatus === 'ACTIVE' ? 'karya' : 'coral'}
                />
              ),
            },
            {
              key: 'actions',
              header: 'Aksi',
              align: 'right',
              render: (c: any) => (
                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setDetailCustomerId(c.id)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Detail
                  </Button>
                  {canIssueOrders && (
                    <Button
                      size="sm"
                      variant="default"
                      onClick={() => {
                        setManualCustomer(c);
                        setManualServiceId('');
                        setManualPackageId('');
                        setManualProjectTitle('');
                        setManualRequirements('');
                        setManualAmountIdr('129000');
                      }}
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      Order Manual
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant={c.accountStatus === 'ACTIVE' ? 'destructive' : 'karya'}
                    onClick={() =>
                      statusMutation.mutate({
                        userId: c.id,
                        status: c.accountStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                      })
                    }
                  >
                    {c.accountStatus === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'}
                  </Button>
                </div>
              ),
            },
          ]}
        />
      )}

      {subTab === 'consultations' && (
        <div className="space-y-4">
          {consultations.length === 0 ? (
            <EmptyState
              title="Belum ada konsultasi pelanggan"
              description="Konsultasi penerbitan yang dikirim pelanggan akan tampil di daftar ini."
            />
          ) : (
            consultations.map((c: any) => (
              <div
                key={c.id}
                className="border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs text-[#6B1D2A]">
                      {c.code} · {c.customerName} ({c.customerEmail})
                    </p>
                    <h3 className="font-editorial text-lg text-[#141414]">
                      {c.publishingNeed} — {c.manuscriptType}
                    </h3>
                    <p className="text-xs text-[#5C5855]">
                      {formatShortDate(c.createdAt)}
                      {c.pageCountEstimate ? ` · Estimasi ${c.pageCountEstimate} hlm` : ''}
                    </p>
                  </div>
                  <StatusBadge status={c.status} tone={c.adminReply ? 'karya' : 'gold'} />
                </div>
                <p className="text-sm text-[#141414] whitespace-pre-wrap">{c.message}</p>
                {c.adminReply && (
                  <div className="bg-[#F7F5F0] border border-[#D8D2C8] p-3 text-xs">
                    <p className="font-semibold text-[#6B1D2A]">Balasan Admin:</p>
                    <p className="mt-1 whitespace-pre-wrap">{c.adminReply}</p>
                  </div>
                )}
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setReplyConsultTarget(c);
                      setConsultReply(c.adminReply || '');
                      setConsultStatus('REPLIED');
                    }}
                  >
                    <Send className="h-3.5 w-3.5" />
                    {c.adminReply ? 'Perbarui Balasan' : 'Balas Konsultasi'}
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'support' && (
        <div className="space-y-4">
          {supportTickets.length === 0 ? (
            <EmptyState
              title="Belum ada tiket bantuan pelanggan"
              description="Tiket bantuan atau pertanyaan pembayaran dari pelanggan akan tampil di sini."
            />
          ) : (
            supportTickets.map((t: any) => (
              <div
                key={t.id}
                className="border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs text-[#6B1D2A]">
                      {t.code} · {t.category} · {t.customerName}
                    </p>
                    <h3 className="font-editorial text-lg text-[#141414]">{t.subject}</h3>
                  </div>
                  <StatusBadge status={t.status} tone={t.adminReply ? 'karya' : 'gold'} />
                </div>
                <p className="text-sm text-[#141414] whitespace-pre-wrap">{t.message}</p>
                {t.adminReply && (
                  <div className="bg-[#F7F5F0] border border-[#D8D2C8] p-3 text-xs">
                    <p className="font-semibold text-[#6B1D2A]">Balasan Admin:</p>
                    <p className="mt-1 whitespace-pre-wrap">{t.adminReply}</p>
                  </div>
                )}
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setReplySupportTarget(t);
                      setSupportReply(t.adminReply || '');
                      setSupportStatus('REPLIED');
                    }}
                  >
                    <Send className="h-3.5 w-3.5" />
                    Balas Tiket
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Detail Customer Dialog */}
      <Dialog
        open={Boolean(detailCustomerId)}
        onOpenChange={(o) => !o && setDetailCustomerId(null)}
      >
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Detail Profil &amp; Riwayat Pelanggan</DialogTitle>
            <DialogDescription>
              Ringkasan pesanan layanan, proyek, buku, konsultasi, dan sertifikat pelanggan.
            </DialogDescription>
          </DialogHeader>
          {detailQuery.isLoading ? (
            <LoadingState label="Memuat detail..." />
          ) : detailQuery.data ? (
            <div className="space-y-4 text-xs">
              <div className="border border-[#D8D2C8] bg-[#F7F5F0] p-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <p>
                  <strong>Nama:</strong> {detailQuery.data.customer.name}
                </p>
                <p>
                  <strong>Email:</strong> {detailQuery.data.customer.email}
                </p>
                <p>
                  <strong>WhatsApp:</strong> {detailQuery.data.customer.phone || '-'}
                </p>
                <p>
                  <strong>Instansi:</strong>{' '}
                  {detailQuery.data.profile?.organizationName || '-'}
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="border border-[#D8D2C8] p-3">
                  <p className="text-[#5C5855]">Pesanan Layanan</p>
                  <p className="text-xl font-semibold tabular-nums">
                    {detailQuery.data.serviceRequests.length}
                  </p>
                </div>
                <div className="border border-[#D8D2C8] p-3">
                  <p className="text-[#5C5855]">Proyek Aktif</p>
                  <p className="text-xl font-semibold tabular-nums">
                    {detailQuery.data.clientProjects.length}
                  </p>
                </div>
                <div className="border border-[#D8D2C8] p-3">
                  <p className="text-[#5C5855]">Pesanan Buku</p>
                  <p className="text-xl font-semibold tabular-nums">
                    {detailQuery.data.orders.length}
                  </p>
                </div>
                <div className="border border-[#D8D2C8] p-3">
                  <p className="text-[#5C5855]">Sertifikat</p>
                  <p className="text-xl font-semibold tabular-nums">
                    {detailQuery.data.certificates.length}
                  </p>
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Reply Consultation Dialog */}
      <Dialog
        open={Boolean(replyConsultTarget)}
        onOpenChange={(o) => !o && setReplyConsultTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Balas Konsultasi ({replyConsultTarget?.code})</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Status Konsultasi</Label>
              <SelectInput
                value={consultStatus}
                onChange={(e) => setConsultStatus(e.target.value as any)}
              >
                <option value="IN_REVIEW">IN_REVIEW</option>
                <option value="REPLIED">REPLIED</option>
                <option value="CONVERTED">CONVERTED (Jadi Pesanan)</option>
                <option value="CLOSED">CLOSED</option>
              </SelectInput>
            </div>
            <div>
              <Label>Tanggapan untuk Pelanggan</Label>
              <Textarea
                rows={4}
                value={consultReply}
                onChange={(e) => setConsultReply(e.target.value)}
              />
            </div>
            <Button
              variant="default"
              className="w-full"
              disabled={consultReply.trim().length < 3 || replyConsultMutation.isPending}
              onClick={() => replyConsultMutation.mutate()}
            >
              Kirim Tanggapan
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reply Support Dialog */}
      <Dialog
        open={Boolean(replySupportTarget)}
        onOpenChange={(o) => !o && setReplySupportTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Balas Tiket Bantuan ({replySupportTarget?.code})</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Status Tiket</Label>
              <SelectInput
                value={supportStatus}
                onChange={(e) => setSupportStatus(e.target.value as any)}
              >
                <option value="REPLIED">REPLIED</option>
                <option value="CLOSED">CLOSED</option>
              </SelectInput>
            </div>
            <div>
              <Label>Balasan Admin</Label>
              <Textarea
                rows={4}
                value={supportReply}
                onChange={(e) => setSupportReply(e.target.value)}
              />
            </div>
            <Button
              variant="default"
              className="w-full"
              disabled={supportReply.trim().length < 3 || replySupportMutation.isPending}
              onClick={() => replySupportMutation.mutate()}
            >
              Kirim Balasan
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Manual Service Order Dialog */}
      <Dialog
        open={Boolean(manualCustomer)}
        onOpenChange={(o) => !o && setManualCustomer(null)}
      >
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Buat Pesanan Layanan Manual</DialogTitle>
            <DialogDescription>
              Pesanan resmi Limena Karya untuk <strong>{manualCustomer?.name}</strong> (otomatis menerbitkan Kontrak, Invoice, &amp; Proyek 10-Tahap).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => manualOrderMutation.mutate(e)} className="space-y-3">
            <div>
              <Label>Layanan Limena Karya</Label>
              <SelectInput
                required
                value={manualServiceId}
                onChange={(e) => {
                  const id = e.target.value;
                  setManualServiceId(id);
                  setManualPackageId('');
                  const svc = servicesList.find((s) => String(s.id) === id);
                  if (svc) setManualAmountIdr(String(svc.basePriceIdr || 49000));
                }}
              >
                <option value="">Pilih layanan...</option>
                {servicesList.map((svc: any) => (
                  <option key={svc.id} value={svc.id}>
                    {svc.code} — {svc.name} ({formatIdr(svc.basePriceIdr)})
                  </option>
                ))}
              </SelectInput>
            </div>
            {(selectedService?.packages?.length ?? 0) > 0 && (
              <div>
                <Label>Paket Layanan (Opsional)</Label>
                <SelectInput
                  value={manualPackageId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setManualPackageId(pid);
                    const pkg = selectedService.packages.find((p: any) => p.id === pid);
                    if (pkg) setManualAmountIdr(String(pkg.priceIdr));
                  }}
                >
                  <option value="">Harga Dasar Layanan</option>
                  {selectedService.packages.map((p: any) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatIdr(p.priceIdr)})
                    </option>
                  ))}
                </SelectInput>
              </div>
            )}
            <div>
              <Label>Judul Proyek / Buku</Label>
              <Input
                required
                minLength={3}
                value={manualProjectTitle}
                onChange={(e) => setManualProjectTitle(e.target.value)}
              />
            </div>
            <div>
              <Label>Lingkup &amp; Kebutuhan</Label>
              <Textarea
                required
                rows={3}
                value={manualRequirements}
                onChange={(e) => setManualRequirements(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label>Nominal Disepakati (IDR)</Label>
                <Input
                  type="number"
                  required
                  min={10000}
                  value={manualAmountIdr}
                  onChange={(e) => setManualAmountIdr(e.target.value)}
                />
              </div>
              <div>
                <Label>Estimasi Halaman</Label>
                <Input
                  type="number"
                  value={manualPageCount}
                  onChange={(e) => setManualPageCount(e.target.value)}
                />
              </div>
              <div>
                <Label>Tenggat</Label>
                <Input
                  type="date"
                  value={manualDeadline}
                  onChange={(e) => setManualDeadline(e.target.value)}
                />
              </div>
            </div>
            <Button
              type="submit"
              variant="default"
              className="w-full"
              disabled={manualOrderMutation.isPending}
            >
              {manualOrderMutation.isPending
                ? 'Membuat Pesanan...'
                : 'Buat Pesanan, Kontrak & Invoice'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ============================================================
// 2. ADMIN: WRITER SCOUTING & BUAT AKUN WRITER TERPISAH
// ============================================================
export function AdminScoutingModule() {
  const queryClient = useQueryClient();
  const [openCreate, setOpenCreate] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [sourceProject, setSourceProject] = useState('');
  const [sampleNotes, setSampleNotes] = useState('');

  const [stageTarget, setStageTarget] = useState<any | null>(null);
  const [nextStage, setNextStage] = useState<ScoutingStatus>('UNDER_REVIEW');
  const [evalScore, setEvalScore] = useState('85');
  const [evalNotes, setEvalNotes] = useState('');
  const [offerTitle, setOfferTitle] = useState('');
  const [offerSummary, setOfferSummary] = useState('');

  const [provisionTarget, setProvisionTarget] = useState<any | null>(null);
  const [writerName, setWriterName] = useState('');
  const [writerEmail, setWriterEmail] = useState('');
  const [writerPenName, setWriterPenName] = useState('');
  const [writerExpertise, setWriterExpertise] = useState('');
  const [writerGenre, setWriterGenre] = useState('');
  const [provisionError, setProvisionError] = useState<string | null>(null);
  const [activationBanner, setActivationBanner] = useState<{
    email: string;
    url: string;
  } | null>(null);

  const scoutingQuery = useQuery({
    queryKey: ['admin-scouting'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/scouting');
      if (!res.ok) throw new Error('Gagal memuat daftar scouting.');
      return res.json();
    },
  });

  const customersQuery = useQuery({
    queryKey: ['admin-customers-for-scouting'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/admin/users?accountType=CUSTOMER');
      if (!res.ok) return { users: [] };
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch('/api/admin/scouting', {
        method: 'POST',
        body: JSON.stringify({
          customerUserId: Number(customerId),
          sourceProjectTitle: sourceProject,
          writingSampleNotes: sampleNotes || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menambah kandidat.');
      return data;
    },
    onSuccess: () => {
      toast.success('Kandidat penulis ditambahkan ke pipeline scouting.');
      setOpenCreate(false);
      setCustomerId('');
      setSourceProject('');
      setSampleNotes('');
      queryClient.invalidateQueries({ queryKey: ['admin-scouting'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const stageMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(`/api/admin/scouting/${stageTarget.id}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStage,
          evaluationScore: evalScore ? Number(evalScore) : null,
          evaluationNotes: evalNotes || null,
          offerTitle: offerTitle || null,
          offerSummary: offerSummary || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui status scouting.');
      return data;
    },
    onSuccess: () => {
      toast.success('Status pipeline scouting diperbarui.');
      setStageTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin-scouting'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const provisionMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      setProvisionError(null);
      const check = validateSeparateWriterEmail(
        provisionTarget?.customer?.email || '',
        writerEmail,
      );
      if (!check.valid) {
        throw new Error(check.error || 'Email Writer harus berbeda.');
      }
      const res = await authFetch(
        `/api/admin/scouting/${provisionTarget.id}/provision-writer`,
        {
          method: 'POST',
          body: JSON.stringify({
            name: writerName,
            writerEmail,
            penName: writerPenName || writerName,
            expertise: writerExpertise || null,
            genreFocus: writerGenre || null,
            cooperationStatus: 'ACTIVE',
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal membuat akun Writer terpisah.');
      return data;
    },
    onSuccess: (data) => {
      toast.success(
        `Akun Writer terpisah (${data.writerAccount.user.email}) berhasil diterbitkan!`,
      );
      setActivationBanner({
        email: data.writerAccount.user.email,
        url: data.writerAccount.invitation.activationUrlPreview,
      });
      setProvisionTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin-scouting'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (err: Error) => {
      setProvisionError(err.message);
      toast.error(err.message);
    },
  });

  const candidates: any[] = scoutingQuery.data?.scouting ?? [];
  const customers: any[] = (customersQuery.data?.users ?? []).filter(
    (u: any) => u.accountType === 'CUSTOMER',
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#5C5855] max-w-2xl">
          Identifikasi pelanggan potensial dari karya layanan, evaluasi naskahnya, kirim penawaran kemitraan, dan buatkan <strong>akun Writer terpisah</strong> dengan email berbeda (Customer &amp; Writer tidak pernah digabung).
        </p>
        <Button variant="default" onClick={() => setOpenCreate(true)}>
          <Plus className="h-4 w-4" />
          Tambah Kandidat Scouting
        </Button>
      </div>

      {activationBanner && (
        <div className="border border-[#6B1D2A] bg-[#F7F5F0] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <p className="font-semibold text-[#6B1D2A]">
              Akun Writer Terpisah Diterbitkan: {activationBanner.email}
            </p>
            <p className="font-mono mt-1 break-all">{activationBanner.url}</p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              navigator.clipboard?.writeText(
                `${window.location.origin}${activationBanner.url}`,
              );
              toast.success('Link aktivasi disalin.');
            }}
          >
            Salin Link Aktivasi
          </Button>
        </div>
      )}

      <DataTable
        loading={scoutingQuery.isLoading}
        data={candidates}
        rowKey={(c: any) => c.id}
        emptyTitle="Belum ada kandidat dalam pipeline scouting"
        columns={[
          {
            key: 'code',
            header: 'Kode',
            render: (c: any) => <span className="font-mono text-xs">{c.code}</span>,
          },
          {
            key: 'candidate',
            header: 'Pelanggan & Karya Sumber',
            render: (c: any) => (
              <div>
                <p className="font-semibold text-[#141414]">
                  {c.customer?.name || `Pelanggan #${c.customerUserId}`}
                </p>
                <p className="text-xs text-[#5C5855]">
                  {c.customer?.email} · Karya: {c.sourceProjectTitle}
                </p>
                {c.convertedWriter && (
                  <p className="font-mono text-[11px] text-[#6B1D2A] mt-0.5">
                    Akun Writer Terpisah: {c.convertedWriter.email}
                  </p>
                )}
              </div>
            ),
          },
          {
            key: 'score',
            header: 'Skor',
            render: (c: any) => (
              <span className="font-mono text-xs tabular-nums">
                {c.evaluationScore ?? '-'}/100
              </span>
            ),
          },
          {
            key: 'status',
            header: 'Tahap Scouting',
            render: (c: any) => (
              <StatusBadge
                status={c.status}
                label={SCOUTING_STATUS_LABELS[c.status as ScoutingStatus] || c.status}
                tone={
                  c.status === 'ACTIVE_WRITER' || c.status === 'ACCEPTED'
                    ? 'karya'
                    : c.status === 'REJECTED'
                      ? 'coral'
                      : 'gold'
                }
              />
            ),
          },
          {
            key: 'actions',
            header: 'Aksi',
            align: 'right',
            render: (c: any) => (
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setStageTarget(c);
                    setNextStage(c.status);
                    setEvalScore(String(c.evaluationScore ?? 85));
                    setEvalNotes(c.evaluationNotes || '');
                    setOfferTitle(c.offerTitle || 'Undangan Kemitraan Penulis Limena');
                    setOfferSummary(c.offerSummary || '');
                  }}
                >
                  Ubah Tahap
                </Button>
                {!c.convertedWriterUserId &&
                  ['EVALUATED', 'OFFERED', 'ACCEPTED'].includes(c.status) && (
                    <Button
                      size="sm"
                      variant="default"
                      onClick={() => {
                        setProvisionTarget(c);
                        setWriterName(c.customer?.name || '');
                        setWriterEmail('');
                        setWriterPenName(c.customer?.name || '');
                        setProvisionError(null);
                      }}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Buat Akun Writer
                    </Button>
                  )}
              </div>
            ),
          },
        ]}
      />

      {/* Add Candidate Modal */}
      <Dialog open={openCreate} onOpenChange={setOpenCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Daftarkan Kandidat Scouting</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => createMutation.mutate(e)} className="space-y-3">
            <div>
              <Label>Pilih Akun Customer</Label>
              <SelectInput
                required
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
              >
                <option value="">Pilih pelanggan...</option>
                {customers.map((u: any) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </SelectInput>
            </div>
            <div>
              <Label>Judul Proyek / Naskah Sumber</Label>
              <Input
                required
                value={sourceProject}
                onChange={(e) => setSourceProject(e.target.value)}
              />
            </div>
            <div>
              <Label>Catatan Potensi Penulisan</Label>
              <Textarea
                rows={3}
                value={sampleNotes}
                onChange={(e) => setSampleNotes(e.target.value)}
              />
            </div>
            <Button type="submit" variant="default" className="w-full">
              Simpan Kandidat
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Update Stage Modal */}
      <Dialog open={Boolean(stageTarget)} onOpenChange={(o) => !o && setStageTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Evaluasi &amp; Tahap Scouting ({stageTarget?.code})</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Tahap Berikutnya</Label>
              <SelectInput
                value={nextStage}
                onChange={(e) => setNextStage(e.target.value as ScoutingStatus)}
              >
                {SCOUTING_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {SCOUTING_STATUS_LABELS[s]}
                  </option>
                ))}
              </SelectInput>
            </div>
            <div>
              <Label>Skor Evaluasi (0–100)</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={evalScore}
                onChange={(e) => setEvalScore(e.target.value)}
              />
            </div>
            <div>
              <Label>Catatan Evaluasi Editorial</Label>
              <Textarea
                rows={2}
                value={evalNotes}
                onChange={(e) => setEvalNotes(e.target.value)}
              />
            </div>
            <div>
              <Label>Ringkasan Penawaran Kemitraan (Opsional)</Label>
              <Textarea
                rows={2}
                value={offerSummary}
                onChange={(e) => setOfferSummary(e.target.value)}
              />
            </div>
            <Button
              variant="default"
              className="w-full"
              disabled={stageMutation.isPending}
              onClick={() => stageMutation.mutate()}
            >
              Simpan Tahap Scouting
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Provision Separate Writer Account Modal */}
      <Dialog
        open={Boolean(provisionTarget)}
        onOpenChange={(o) => !o && setProvisionTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Terbitkan Akun Writer Terpisah</DialogTitle>
            <DialogDescription>
              Customer sumber: <strong>{provisionTarget?.customer?.email}</strong>. Wajib masukkan email login berbeda untuk akun Writer baru.
            </DialogDescription>
          </DialogHeader>
          {provisionError && (
            <div className="border border-[#6B1D2A] bg-[#F7F5F0] p-3 text-xs text-[#6B1D2A] flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{provisionError}</span>
            </div>
          )}
          <form onSubmit={(e) => provisionMutation.mutate(e)} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Nama Lengkap</Label>
                <Input
                  required
                  value={writerName}
                  onChange={(e) => setWriterName(e.target.value)}
                />
              </div>
              <div>
                <Label>Nama Pena</Label>
                <Input
                  value={writerPenName}
                  onChange={(e) => setWriterPenName(e.target.value)}
                />
              </div>
            </div>
            <div>
              <Label>Email Login Akun Writer Baru (Harus Berbeda)</Label>
              <Input
                type="email"
                required
                placeholder="penulis.baru@domain.id"
                value={writerEmail}
                onChange={(e) => setWriterEmail(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Bidang Keahlian</Label>
                <Input
                  value={writerExpertise}
                  onChange={(e) => setWriterExpertise(e.target.value)}
                />
              </div>
              <div>
                <Label>Fokus Genre</Label>
                <Input
                  value={writerGenre}
                  onChange={(e) => setWriterGenre(e.target.value)}
                />
              </div>
            </div>
            <Button
              type="submit"
              variant="default"
              className="w-full"
              disabled={provisionMutation.isPending}
            >
              {provisionMutation.isPending
                ? 'Menerbitkan...'
                : 'Buat Akun Writer Terpisah'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ============================================================
// 3. ADMIN: PENUGASAN PENULIS, REVIEW DRAF & HONORARIUM
// ============================================================
export function AdminWriterAssignmentsModule() {
  const queryClient = useQueryClient();
  const { permissions } = useAuth();
  const canPay = permissions.includes('payments:verify');

  const [openCreate, setOpenCreate] = useState(false);
  const [writerUserId, setWriterUserId] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('GHOSTWRITING');
  const [brief, setBrief] = useState('');
  const [targetWords, setTargetWords] = useState('15000');
  const [targetPages, setTargetPages] = useState('120');
  const [deadline, setDeadline] = useState('');
  const [honorarium, setHonorarium] = useState('1500000');
  const [commission, setCommission] = useState('0');

  const [reviewTarget, setReviewTarget] = useState<{
    assignment: any;
    submission: any;
  } | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'APPROVE' | 'REQUEST_REVISION'>(
    'APPROVE',
  );
  const [reviewFeedback, setReviewFeedback] = useState('');

  const [payTarget, setPayTarget] = useState<any | null>(null);
  const [payMethod, setPayMethod] = useState('Transfer Bank BCA');
  const [payRef, setPayRef] = useState('');

  const query = useQuery({
    queryKey: ['admin-writer-assignments'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/writer-assignments');
      if (!res.ok) throw new Error('Gagal memuat daftar penugasan penulis.');
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch('/api/admin/writer-assignments', {
        method: 'POST',
        body: JSON.stringify({
          writerUserId: Number(writerUserId),
          title,
          projectCategory: category,
          brief,
          targetWordCount: targetWords ? Number(targetWords) : null,
          targetPageCount: targetPages ? Number(targetPages) : null,
          deadline: deadline || null,
          honorariumIdr: Number(honorarium) || 0,
          commissionAmountIdr: Number(commission) || 0,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal membuat penugasan.');
      return data;
    },
    onSuccess: () => {
      toast.success('Penugasan penulis baru diterbitkan & notifikasi dikirim.');
      setOpenCreate(false);
      setTitle('');
      setBrief('');
      queryClient.invalidateQueries({ queryKey: ['admin-writer-assignments'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const reviewMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(
        `/api/admin/writer-assignments/${reviewTarget!.assignment.id}/submissions/${reviewTarget!.submission.id}/review`,
        {
          method: 'POST',
          body: JSON.stringify({
            decision: reviewDecision,
            feedback: reviewFeedback,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan hasil review.');
      return data;
    },
    onSuccess: () => {
      toast.success('Hasil review draf dikirim ke Portal Penulis.');
      setReviewTarget(null);
      setReviewFeedback('');
      queryClient.invalidateQueries({ queryKey: ['admin-writer-assignments'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const payMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(`/api/admin/writer-assignments/${payTarget.id}/pay`, {
        method: 'POST',
        body: JSON.stringify({
          paymentMethod: payMethod,
          paymentReference: payRef || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mencairkan honorarium.');
      return data;
    },
    onSuccess: () => {
      toast.success('Honorarium penugasan dicairkan dan dicatat ke buku besar keuangan.');
      setPayTarget(null);
      setPayRef('');
      queryClient.invalidateQueries({ queryKey: ['admin-writer-assignments'] });
      queryClient.invalidateQueries({ queryKey: ['admin-finance-ledger'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const assignments: any[] = query.data?.assignments ?? [];
  const writers: any[] = query.data?.writers ?? [];

  if (query.isLoading) {
    return <LoadingState label="Memuat penugasan penulis..." rows={4} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button variant="default" onClick={() => setOpenCreate(true)}>
          <Plus className="h-4 w-4" />
          Buat Penugasan Penulis
        </Button>
      </div>

      {assignments.length === 0 ? (
        <EmptyState
          title="Belum ada penugasan penulis aktif"
          description="Buat penugasan baru kepada akun Writer untuk memulai kolaborasi penulisan."
        />
      ) : (
        <div className="space-y-4">
          {assignments.map((a) => (
            <div key={a.id} className="border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-[#6B1D2A]">
                    {a.code} · {a.projectCategory} · Tenggat {a.deadline || '-'}
                  </p>
                  <h3 className="font-editorial text-xl text-[#141414]">{a.title}</h3>
                  <p className="text-xs text-[#5C5855]">
                    Penulis: <strong>{a.writer?.name}</strong> ({a.writer?.email})
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={a.status} />
                  <StatusBadge
                    status={a.honorariumStatus}
                    label={
                      a.honorariumStatus === 'PAID'
                        ? 'Honor Lunas'
                        : `Honor ${formatIdr(Number(a.honorariumIdr || 0) + Number(a.commissionAmountIdr || 0))}`
                    }
                    tone={a.honorariumStatus === 'PAID' ? 'karya' : 'gold'}
                  />
                  {canPay && a.honorariumStatus !== 'PAID' && (
                    <Button
                      size="sm"
                      variant="default"
                      onClick={() => setPayTarget(a)}
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      Cairkan Honor
                    </Button>
                  )}
                </div>
              </div>

              {(a.submissions?.length ?? 0) > 0 && (
                <div className="border-t border-[#D8D2C8] pt-3 space-y-2">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#5C5855]">
                    Draf Terkirim dari Penulis
                  </p>
                  {a.submissions.map((sub: any) => (
                    <div
                      key={sub.id}
                      className="bg-[#F7F5F0] border border-[#D8D2C8] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#141414]">
                          v{sub.versionNumber} · {sub.title}
                        </p>
                        {sub.writerNote && (
                          <p className="text-[#5C5855]">Catatan: {sub.writerNote}</p>
                        )}
                        {sub.editorFeedback && (
                          <p className="text-[#6B1D2A]">Review: {sub.editorFeedback}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {sub.fileAsset && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              downloadSecureFile(
                                sub.fileAsset.url,
                                sub.fileAsset.originalName,
                              ).catch((e) => toast.error(e.message))
                            }
                          >
                            <Download className="h-3.5 w-3.5" />
                            Unduh
                          </Button>
                        )}
                        {sub.status === 'SUBMITTED' && (
                          <>
                            <Button
                              size="sm"
                              variant="karya"
                              onClick={() => {
                                setReviewTarget({ assignment: a, submission: sub });
                                setReviewDecision('APPROVE');
                                setReviewFeedback('');
                              }}
                            >
                              <Check className="h-3.5 w-3.5" />
                              Setujui
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setReviewTarget({ assignment: a, submission: sub });
                                setReviewDecision('REQUEST_REVISION');
                                setReviewFeedback('');
                              }}
                            >
                              <X className="h-3.5 w-3.5" />
                              Minta Revisi
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create Assignment Dialog */}
      <Dialog open={openCreate} onOpenChange={setOpenCreate}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Buat Penugasan Penulis Baru</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => createMutation.mutate(e)} className="space-y-3">
            <div>
              <Label>Pilih Penulis (WRITER)</Label>
              <SelectInput
                required
                value={writerUserId}
                onChange={(e) => setWriterUserId(e.target.value)}
              >
                <option value="">Pilih penulis...</option>
                {writers.map((w: any) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.email})
                  </option>
                ))}
              </SelectInput>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Judul Penugasan</Label>
                <Input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div>
                <Label>Kategori</Label>
                <SelectInput value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="GHOSTWRITING">GHOSTWRITING</option>
                  <option value="EDITORIAL">EDITORIAL</option>
                  <option value="BOOK_PROJECT">BOOK_PROJECT</option>
                  <option value="ARTICLE">ARTICLE</option>
                </SelectInput>
              </div>
            </div>
            <div>
              <Label>Brief &amp; Instruksi</Label>
              <Textarea
                required
                rows={3}
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <Label>Target Kata</Label>
                <Input
                  type="number"
                  value={targetWords}
                  onChange={(e) => setTargetWords(e.target.value)}
                />
              </div>
              <div>
                <Label>Target Halaman</Label>
                <Input
                  type="number"
                  value={targetPages}
                  onChange={(e) => setTargetPages(e.target.value)}
                />
              </div>
              <div>
                <Label>Deadline</Label>
                <Input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Honorarium (IDR)</Label>
                <Input
                  type="number"
                  required
                  value={honorarium}
                  onChange={(e) => setHonorarium(e.target.value)}
                />
              </div>
              <div>
                <Label>Komisi Tambahan (IDR)</Label>
                <Input
                  type="number"
                  value={commission}
                  onChange={(e) => setCommission(e.target.value)}
                />
              </div>
            </div>
            <Button type="submit" variant="default" className="w-full">
              Terbitkan Penugasan
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Review Submission Dialog */}
      <Dialog
        open={Boolean(reviewTarget)}
        onOpenChange={(o) => !o && setReviewTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {reviewDecision === 'APPROVE'
                ? 'Setujui Draf Penugasan'
                : 'Minta Revisi Draf'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Catatan Review untuk Penulis</Label>
              <Textarea
                rows={4}
                required
                value={reviewFeedback}
                onChange={(e) => setReviewFeedback(e.target.value)}
              />
            </div>
            <Button
              variant="default"
              className="w-full"
              disabled={reviewFeedback.trim().length < 5 || reviewMutation.isPending}
              onClick={() => reviewMutation.mutate()}
            >
              Simpan Keputusan Review
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Pay Honorarium Dialog */}
      <Dialog open={Boolean(payTarget)} onOpenChange={(o) => !o && setPayTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cairkan Honorarium ({payTarget?.code})</DialogTitle>
            <DialogDescription>
              Nominal:{' '}
              {formatIdr(
                Number(payTarget?.honorariumIdr || 0) +
                  Number(payTarget?.commissionAmountIdr || 0),
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Metode Transfer</Label>
              <Input value={payMethod} onChange={(e) => setPayMethod(e.target.value)} />
            </div>
            <div>
              <Label>Referensi / No. Bukti Transfer</Label>
              <Input value={payRef} onChange={(e) => setPayRef(e.target.value)} />
            </div>
            <Button
              variant="default"
              className="w-full"
              disabled={payMutation.isPending}
              onClick={() => payMutation.mutate()}
            >
              Konfirmasi Pencairan Honorarium
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ============================================================
// 4. ADMIN: BUKU BESAR KEUANGAN & HONORARIUM
// ============================================================
export function AdminFinanceLedgerModule() {
  const queryClient = useQueryClient();
  const [openAdd, setOpenAdd] = useState(false);
  const [direction, setDirection] = useState<'INCOME' | 'EXPENSE'>('EXPENSE');
  const [category, setCategory] = useState<string>('PRINTING_COST');
  const [title, setTitle] = useState('');
  const [amountIdr, setAmountIdr] = useState('500000');
  const [notes, setNotes] = useState('');

  const query = useQuery({
    queryKey: ['admin-finance-ledger'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/finance-ledger');
      if (!res.ok) throw new Error('Gagal memuat buku besar keuangan.');
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch('/api/admin/finance-ledger', {
        method: 'POST',
        body: JSON.stringify({
          direction,
          category,
          title,
          amountIdr: Number(amountIdr),
          notes: notes || null,
          status: 'RECORDED',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mencatat transaksi.');
      return data;
    },
    onSuccess: () => {
      toast.success('Transaksi keuangan dicatat.');
      setOpenAdd(false);
      setTitle('');
      setNotes('');
      queryClient.invalidateQueries({ queryKey: ['admin-finance-ledger'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'APPROVED' | 'PAID' }) => {
      const res = await authFetch(`/api/admin/finance-ledger/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Gagal memperbarui status transaksi.');
      return res.json();
    },
    onSuccess: () => {
      toast.success('Status transaksi keuangan diperbarui.');
      queryClient.invalidateQueries({ queryKey: ['admin-finance-ledger'] });
    },
  });

  const summary = query.data?.summary;
  const transactions: any[] = query.data?.transactions ?? [];

  if (query.isLoading) {
    return <LoadingState label="Memuat buku besar keuangan..." rows={4} />;
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Pemasukan Terverifikasi',
            value: formatIdr(summary?.combinedRevenueIdr ?? 0),
          },
          {
            label: 'Total Pengeluaran Operasional',
            value: formatIdr(summary?.totalExpenseIdr ?? 0),
          },
          {
            label: 'Honorarium Penulis Dibayarkan',
            value: formatIdr(summary?.writerHonorariumPaidIdr ?? 0),
          },
          {
            label: 'Biaya Produksi & Percetakan',
            value: formatIdr(summary?.productionAndPrintingIdr ?? 0),
          },
        ].map((card) => (
          <div key={card.label} className="border border-[#D8D2C8] bg-[#FFFFFF] p-5">
            <p className="text-xs text-[#5C5855]">{card.label}</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-[#141414]">
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <Button variant="default" onClick={() => setOpenAdd(true)}>
          <Plus className="h-4 w-4" />
          Catat Transaksi Keuangan
        </Button>
      </div>

      <DataTable
        loading={query.isLoading}
        data={transactions}
        rowKey={(t: any) => t.id}
        emptyTitle="Belum ada catatan transaksi buku besar"
        columns={[
          {
            key: 'code',
            header: 'Kode & Tanggal',
            render: (t: any) => (
              <div className="font-mono text-xs">
                <p className="text-[#141414]">{t.code}</p>
                <p className="text-[#5C5855]">{t.transactionDate}</p>
              </div>
            ),
          },
          {
            key: 'title',
            header: 'Keterangan',
            render: (t: any) => (
              <div>
                <p className="font-semibold text-[#141414]">{t.title}</p>
                <p className="text-xs text-[#5C5855]">{t.category}</p>
              </div>
            ),
          },
          {
            key: 'amount',
            header: 'Nominal',
            align: 'right',
            render: (t: any) => (
              <span
                className={`font-mono text-xs font-semibold tabular-nums ${
                  t.direction === 'INCOME' ? 'text-[#1E4D3B]' : 'text-[#6B1D2A]'
                }`}
              >
                {t.direction === 'INCOME' ? '+' : '-'}
                {formatIdr(t.amountIdr)}
              </span>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (t: any) => (
              <StatusBadge
                status={t.status}
                tone={t.status === 'PAID' ? 'karya' : 'gold'}
              />
            ),
          },
          {
            key: 'actions',
            header: 'Aksi',
            align: 'right',
            render: (t: any) => (
              <div className="flex justify-end gap-2">
                {t.status === 'RECORDED' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => statusMutation.mutate({ id: t.id, status: 'APPROVED' })}
                  >
                    Setujui
                  </Button>
                )}
                {t.status !== 'PAID' && (
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => statusMutation.mutate({ id: t.id, status: 'PAID' })}
                  >
                    Tandai Lunas
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />

      <Dialog open={openAdd} onOpenChange={setOpenAdd}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Catat Transaksi Keuangan Baru</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => createMutation.mutate(e)} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Arah Arus Kas</Label>
                <SelectInput
                  value={direction}
                  onChange={(e) => setDirection(e.target.value as any)}
                >
                  <option value="EXPENSE">Pengeluaran (EXPENSE)</option>
                  <option value="INCOME">Pemasukan (INCOME)</option>
                </SelectInput>
              </div>
              <div>
                <Label>Kategori</Label>
                <SelectInput
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="PRINTING_COST">PRINTING_COST</option>
                  <option value="PRODUCTION_COST">PRODUCTION_COST</option>
                  <option value="WRITER_HONORARIUM">WRITER_HONORARIUM</option>
                  <option value="EDITOR_COMMISSION">EDITOR_COMMISSION</option>
                  <option value="OPERATIONAL_FEE">OPERATIONAL_FEE</option>
                  <option value="SERVICE_PAYMENT">SERVICE_PAYMENT</option>
                  <option value="ORDER_PAYMENT">ORDER_PAYMENT</option>
                </SelectInput>
              </div>
            </div>
            <div>
              <Label>Uraian Transaksi</Label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div>
              <Label>Nominal (IDR)</Label>
              <Input
                type="number"
                required
                min={1000}
                value={amountIdr}
                onChange={(e) => setAmountIdr(e.target.value)}
              />
            </div>
            <div>
              <Label>Catatan (Opsional)</Label>
              <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <Button type="submit" variant="default" className="w-full">
              Simpan Transaksi
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ============================================================
// 5. ADMIN: PENERBITAN SERTIFIKAT RESMI (DIGITAL, FISIK, HKI)
// ============================================================
export function AdminCertificatesModule() {
  const queryClient = useQueryClient();
  const [openCreate, setOpenCreate] = useState(false);
  const [recipientUserId, setRecipientUserId] = useState('');
  const [certType, setCertType] = useState('PUBLICATION_DIGITAL');
  const [imprint, setImprint] = useState<'KARYA' | 'PUSTAKA'>('KARYA');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [isbnOrHki, setIsbnOrHki] = useState('');
  const [templateStyle, setTemplateStyle] = useState('CLASSIC_OBSIDIAN');

  const [trackTarget, setTrackTarget] = useState<any | null>(null);
  const [trackStatus, setTrackStatus] = useState<'ISSUED' | 'SHIPPED' | 'REVOKED'>(
    'SHIPPED',
  );
  const [trackResi, setTrackResi] = useState('');

  const query = useQuery({
    queryKey: ['admin-certificates'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/certificates');
      if (!res.ok) throw new Error('Gagal memuat daftar sertifikat.');
      return res.json();
    },
  });

  const issueMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch('/api/admin/certificates', {
        method: 'POST',
        body: JSON.stringify({
          recipientUserId: Number(recipientUserId),
          certificateType: certType,
          imprint,
          title,
          subtitle: subtitle || null,
          isbnOrHkiNumber: isbnOrHki || null,
          templateStyle,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menerbitkan sertifikat.');
      return data;
    },
    onSuccess: (data) => {
      toast.success(
        `Sertifikat ${data.certificate.certificateNumber} diterbitkan dan dikirim ke portal penerima.`,
      );
      setOpenCreate(false);
      setTitle('');
      setSubtitle('');
      setIsbnOrHki('');
      queryClient.invalidateQueries({ queryKey: ['admin-certificates'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(`/api/admin/certificates/${trackTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: trackStatus,
          shippingTracking: trackResi || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui sertifikat.');
      return data;
    },
    onSuccess: () => {
      toast.success('Status sertifikat diperbarui.');
      setTrackTarget(null);
      setTrackResi('');
      queryClient.invalidateQueries({ queryKey: ['admin-certificates'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const certs: any[] = query.data?.certificates ?? [];
  const recipients: any[] = query.data?.recipients ?? [];

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button variant="default" onClick={() => setOpenCreate(true)}>
          <Award className="h-4 w-4" />
          Terbitkan Sertifikat Resmi
        </Button>
      </div>

      <DataTable
        loading={query.isLoading}
        data={certs}
        rowKey={(c: any) => c.id}
        emptyTitle="Belum ada sertifikat diterbitkan"
        columns={[
          {
            key: 'number',
            header: 'Nomor Sertifikat',
            render: (c: any) => (
              <span className="font-mono text-xs text-[#6B1D2A]">
                {c.certificateNumber}
              </span>
            ),
          },
          {
            key: 'title',
            header: 'Judul & Penerima',
            render: (c: any) => (
              <div>
                <p className="font-semibold text-[#141414]">{c.title}</p>
                <p className="text-xs text-[#5C5855]">
                  {c.recipientName} ({c.recipient?.accountType}) · Limena {c.imprint}
                </p>
              </div>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (c: any) => (
              <StatusBadge
                status={c.status}
                tone={c.status === 'REVOKED' ? 'coral' : 'karya'}
              />
            ),
          },
          {
            key: 'actions',
            header: 'Aksi',
            align: 'right',
            render: (c: any) => (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setTrackTarget(c);
                  setTrackStatus(c.status);
                  setTrackResi(c.shippingTracking || '');
                }}
              >
                Perbarui / Resi
              </Button>
            ),
          },
        ]}
      />

      <Dialog open={openCreate} onOpenChange={setOpenCreate}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Terbitkan Sertifikat Penerbitan / HKI</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => issueMutation.mutate(e)} className="space-y-3">
            <div>
              <Label>Penerima Sertifikat (Pelanggan atau Penulis)</Label>
              <SelectInput
                required
                value={recipientUserId}
                onChange={(e) => setRecipientUserId(e.target.value)}
              >
                <option value="">Pilih penerima...</option>
                {recipients.map((r: any) => (
                  <option key={r.id} value={r.id}>
                    {r.name} [{r.accountType}] — {r.email}
                  </option>
                ))}
              </SelectInput>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Jenis Sertifikat</Label>
                <SelectInput
                  value={certType}
                  onChange={(e) => setCertType(e.target.value)}
                >
                  {CERTIFICATE_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </SelectInput>
              </div>
              <div>
                <Label>Imprint</Label>
                <SelectInput
                  value={imprint}
                  onChange={(e) => setImprint(e.target.value as any)}
                >
                  <option value="KARYA">Limena Karya</option>
                  <option value="PUSTAKA">Limena Pustaka</option>
                </SelectInput>
              </div>
            </div>
            <div>
              <Label>Judul Sertifikat / Karya</Label>
              <Input
                required
                placeholder="Sertifikat Penerbitan Buku: ..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div>
              <Label>Subjudul / Keterangan</Label>
              <Input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Nomor ISBN / HKI (Opsional)</Label>
                <Input
                  value={isbnOrHki}
                  onChange={(e) => setIsbnOrHki(e.target.value)}
                />
              </div>
              <div>
                <Label>Template Desain</Label>
                <SelectInput
                  value={templateStyle}
                  onChange={(e) => setTemplateStyle(e.target.value)}
                >
                  {CERTIFICATE_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </SelectInput>
              </div>
            </div>
            <Button type="submit" variant="default" className="w-full">
              Terbitkan Sertifikat
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(trackTarget)} onOpenChange={(o) => !o && setTrackTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Perbarui Status Sertifikat</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Status Sertifikat</Label>
              <SelectInput
                value={trackStatus}
                onChange={(e) => setTrackStatus(e.target.value as any)}
              >
                <option value="ISSUED">ISSUED</option>
                <option value="SHIPPED">SHIPPED (Fisik Terkirim)</option>
                <option value="REVOKED">REVOKED</option>
              </SelectInput>
            </div>
            <div>
              <Label>Nomor Resi Pengiriman Fisik (Opsional)</Label>
              <Input
                value={trackResi}
                onChange={(e) => setTrackResi(e.target.value)}
              />
            </div>
            <Button
              variant="default"
              className="w-full"
              disabled={updateMutation.isPending}
              onClick={() => updateMutation.mutate()}
            >
              Simpan Pembaruan
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
