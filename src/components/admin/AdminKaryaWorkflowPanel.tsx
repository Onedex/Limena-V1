import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { formatIdr } from '../../lib/domain';
import {
  buildDefaultContractClauses,
  calculateQuotationTotals,
  getKaryaStatusMeta,
  type QuotationLineItemInput,
  type ServiceContractClauses,
} from '../../lib/karyaDomain';
import { Button } from '../ui/button';
import { Input, Label, SelectInput, Textarea } from '../ui/primitives';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { DataTable, SearchBar, StatusBadge } from '../ds';
import { KaryaWorkflowStepper } from '../karya/WorkflowAndContract';
import { AdminClientProjectManagerDialog } from './AdminClientProjectManagerDialog';

function defaultValidUntil(): string {
  return new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
}

export function AdminKaryaWorkflowPanel() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  // Quotation Builder state
  const [quoTarget, setQuoTarget] = useState<any | null>(null);
  const [quoItems, setQuoItems] = useState<QuotationLineItemInput[]>([]);
  const [discountIdr, setDiscountIdr] = useState('0');
  const [discountNote, setDiscountNote] = useState('');
  const [validUntil, setValidUntil] = useState(defaultValidUntil());
  const [estimatedDays, setEstimatedDays] = useState('14');
  const [scopeSummary, setScopeSummary] = useState('');
  const [adminNotes, setAdminNotes] = useState('');

  // Contract Editor state
  const [ctrTarget, setCtrTarget] = useState<any | null>(null);
  const [ctrTitle, setCtrTitle] = useState('');
  const [clauses, setClauses] = useState<ServiceContractClauses | null>(null);

  // Invoice Modal state
  const [invTarget, setInvTarget] = useState<any | null>(null);
  const [invAmount, setInvAmount] = useState('');
  const [invDueDays, setInvDueDays] = useState('7');

  // Client Project 7-stage + deliverables manager
  const [manageProjectId, setManageProjectId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['admin-karya-requests'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/karya/requests');
      if (!res.ok) throw new Error('Gagal memuat permintaan layanan Limena Karya.');
      return res.json();
    },
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-karya-requests'] });
    queryClient.invalidateQueries({ queryKey: ['admin-projects-contracts'] });
    queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
  };

  const reviewMutation = useMutation({
    mutationFn: async (srId: number) => {
      const res = await authFetch(`/api/admin/karya/requests/${srId}/review`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      if (!res.ok) throw new Error('Gagal memulai review.');
    },
    onSuccess: () => {
      toast.success('Status permintaan diubah ke Sedang Ditinjau.');
      invalidate();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const sendQuoMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(`/api/admin/karya/requests/${quoTarget.id}/quotations`, {
        method: 'POST',
        body: JSON.stringify({
          scopeSummary,
          estimatedDays: Number(estimatedDays),
          validUntil,
          discountIdr: Number(discountIdr) || 0,
          discountNote: discountNote || null,
          adminNotes: adminNotes || null,
          items: quoItems.map((it) => ({
            ...it,
            quantity: Number(it.quantity) || 1,
            unitPriceIdr: Number(it.unitPriceIdr) || 0,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim quotation.');
      return data;
    },
    onSuccess: () => {
      toast.success('Quotation resmi terkirim ke Portal Pelanggan.');
      setQuoTarget(null);
      invalidate();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const issueContractMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(`/api/admin/karya/requests/${ctrTarget.id}/contract`, {
        method: 'POST',
        body: JSON.stringify({ title: ctrTitle, clauses }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menerbitkan kontrak digital.');
      return data;
    },
    onSuccess: () => {
      toast.success('Kontrak digital dikirim ke pelanggan untuk ditinjau & ditandatangani.');
      setCtrTarget(null);
      invalidate();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const issueInvoiceMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(`/api/admin/karya/requests/${invTarget.id}/invoice`, {
        method: 'POST',
        body: JSON.stringify({
          amountIdr: invAmount ? Number(invAmount) : undefined,
          dueDays: Number(invDueDays) || 7,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menerbitkan invoice.');
      return data;
    },
    onSuccess: () => {
      toast.success('Invoice resmi berhasil diterbitkan ke Portal Pelanggan.');
      setInvTarget(null);
      invalidate();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const workStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: 'IN_PROGRESS' | 'COMPLETED' }) => {
      const res = await authFetch(`/api/admin/karya/requests/${id}/work-status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui status pengerjaan.');
    },
    onSuccess: () => {
      toast.success('Status pengerjaan proyek diperbarui.');
      invalidate();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const openQuotationBuilder = (sr: any) => {
    setQuoTarget(sr);
    const items: QuotationLineItemInput[] = [];
    if (sr.selectedPackage) {
      items.push({
        itemType: 'PACKAGE',
        description: `Paket ${sr.selectedPackage.name}`,
        quantity: 1,
        unitPriceIdr: sr.selectedPackage.priceIdr,
      });
    } else {
      items.push({
        itemType: 'SERVICE',
        description: `${sr.serviceName} — ${sr.projectTitle}`,
        quantity: 1,
        unitPriceIdr: sr.basePriceIdr || 2500000,
      });
    }
    for (const addon of sr.selectedAddons ?? []) {
      items.push({
        itemType: 'ADDON',
        description: `Add-on: ${addon.name}`,
        quantity: 1,
        unitPriceIdr: addon.priceIdr,
      });
    }
    setQuoItems(items);
    setDiscountIdr('0');
    setDiscountNote('');
    setValidUntil(defaultValidUntil());
    setEstimatedDays(String(sr.selectedPackage?.turnaroundDays || sr.serviceEstimatedDays || 14));
    setScopeSummary(`Lingkup layanan ${sr.serviceName} untuk proyek "${sr.projectTitle}".`);
    setAdminNotes('');
  };

  const openContractEditor = (sr: any) => {
    const approvedQuo = sr.quotations?.find((q: any) => q.status === 'APPROVED') ?? sr.quotations?.[0];
    setCtrTarget(sr);
    setCtrTitle(
      sr.isGhostwriting
        ? `Kontrak Ghostwriting Limena Karya: ${sr.projectTitle}`
        : `Kontrak Layanan Limena Karya: ${sr.projectTitle}`,
    );
    setClauses(
      sr.contract?.contractClauses ??
        buildDefaultContractClauses({
          projectTitle: sr.projectTitle,
          serviceName: sr.serviceName,
          scopeSummary: approvedQuo?.scopeSummary || sr.requirements,
          estimatedDays: approvedQuo?.estimatedDays || sr.serviceEstimatedDays || 14,
          totalValueIdr: approvedQuo?.amountIdr || sr.basePriceIdr || 0,
          isGhostwriting: Boolean(sr.isGhostwriting),
        }),
    );
  };

  const calc = calculateQuotationTotals(quoItems, Number(discountIdr) || 0);

  const requests = (query.data?.serviceRequests ?? []).filter((r: any) =>
    `${r.code} ${r.projectTitle} ${r.customerName} ${r.serviceName}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Cari kode, judul proyek, layanan, atau pelanggan..."
          className="max-w-sm"
        />
        <p className="text-xs text-[#5C5855]">
          Alur: Request → Review → Quotation → Approval → Contract → Invoice → Payment → Production
        </p>
      </div>

      <DataTable
        loading={query.isLoading}
        data={requests}
        rowKey={(sr: any) => sr.id}
        emptyTitle="Belum ada permintaan layanan Limena Karya"
        columns={[
          {
            key: 'code',
            header: 'Kode',
            render: (sr: any) => (
              <div className="whitespace-nowrap">
                <p className="font-mono text-xs font-semibold text-[#141414]">{sr.code}</p>
                <p className="text-[11px] text-[#6B1D2A]">{sr.serviceName}</p>
              </div>
            ),
          },
          {
            key: 'project',
            header: 'Proyek & Progres Alur',
            render: (sr: any) => (
              <div className="space-y-1.5 min-w-[280px]">
                <div>
                  <p className="font-semibold text-[#141414]">{sr.projectTitle}</p>
                  <p className="text-xs text-[#5C5855]">
                    {sr.contactName || sr.customerName} ({sr.contactEmail || sr.customerEmail})
                    {sr.isGhostwriting ? ' · Ghostwriting' : ''}
                  </p>
                </div>
                <KaryaWorkflowStepper status={sr.status} />
                {sr.quotations?.[0]?.status === 'REVISION_REQUESTED' && sr.quotations[0].customerNotes && (
                  <p className="text-[11px] text-[#4A121C] bg-[#F7F5F0] border border-[#D8D2C8] rounded-none px-2 py-1">
                    Penyesuaian pelanggan: {sr.quotations[0].customerNotes}
                  </p>
                )}
              </div>
            ),
          },
          {
            key: 'quo',
            header: 'Nilai / Status',
            render: (sr: any) => {
              const latest = sr.quotations?.[0];
              const meta = getKaryaStatusMeta(sr.status);
              return (
                <div className="space-y-1 whitespace-nowrap">
                  <StatusBadge status={sr.status} label={meta.label} tone={meta.tone} />
                  {latest && (
                    <p className="font-mono text-xs font-semibold text-[#141414] tabular-nums">
                      {formatIdr(latest.amountIdr)}
                    </p>
                  )}
                </div>
              );
            },
          },
          {
            key: 'actions',
            header: 'Aksi',
            align: 'right',
            render: (sr: any) => (
              <div className="flex flex-wrap justify-end gap-1.5 whitespace-nowrap">
                {sr.status === 'REQUESTED' && (
                  <Button size="sm" variant="outline" onClick={() => reviewMutation.mutate(sr.id)}>
                    Mulai Review
                  </Button>
                )}
                {(sr.status === 'REQUESTED' ||
                  sr.status === 'UNDER_REVIEW' ||
                  sr.status === 'QUOTATION_REVISION_REQUESTED' ||
                  sr.status === 'QUOTATION_REJECTED') && (
                  <Button size="sm" variant="default" onClick={() => openQuotationBuilder(sr)}>
                    {sr.quotations?.length ? 'Revisi Quotation' : 'Buat Quotation'}
                  </Button>
                )}
                {(sr.status === 'QUOTATION_APPROVED' || sr.status === 'CONTRACT_DRAFT') && (
                  <Button size="sm" variant="default" onClick={() => openContractEditor(sr)}>
                    {sr.contract ? 'Edit Kontrak' : 'Susun Kontrak'}
                  </Button>
                )}
                {sr.status === 'CONTRACT_SIGNED' && (
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => {
                      setInvTarget(sr);
                      setInvAmount(String(sr.contract?.totalValueIdr || sr.quotations?.[0]?.amountIdr || ''));
                      setInvDueDays('7');
                    }}
                  >
                    Terbitkan Invoice
                  </Button>
                )}
                {sr.status === 'PAID' && (
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => workStatusMutation.mutate({ id: sr.id, status: 'IN_PROGRESS' })}
                  >
                    Mulai Produksi
                  </Button>
                )}
                {sr.status === 'IN_PROGRESS' && (
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => workStatusMutation.mutate({ id: sr.id, status: 'COMPLETED' })}
                  >
                    Tandai Selesai
                  </Button>
                )}
                {sr.project?.id && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setManageProjectId(sr.project.id)}
                  >
                    Kelola Proyek
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />

      {/* Quotation Builder Dialog */}
      <Dialog open={Boolean(quoTarget)} onOpenChange={(o) => !o && setQuoTarget(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Buat Quotation Resmi: {quoTarget?.projectTitle}</DialogTitle>
            <DialogDescription>
              Rincian item, biaya tambahan, diskon, masa berlaku, dan catatan akan dikirim ke Portal Pelanggan.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Item Pekerjaan &amp; Biaya</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setQuoItems((prev) => [
                      ...prev,
                      { itemType: 'FEE', description: '', quantity: 1, unitPriceIdr: 0 },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Item
                </Button>
              </div>
              {quoItems.map((it, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-2">
                    <SelectInput
                      value={it.itemType || 'SERVICE'}
                      onChange={(e) =>
                        setQuoItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, itemType: e.target.value as any } : x)),
                        )
                      }
                      className="h-9 text-xs"
                    >
                      <option value="SERVICE">Layanan</option>
                      <option value="PACKAGE">Paket</option>
                      <option value="ADDON">Add-on</option>
                      <option value="FEE">Biaya</option>
                    </SelectInput>
                  </div>
                  <div className="col-span-5">
                    <Input
                      className="h-9 text-xs"
                      placeholder="Deskripsi item pekerjaan"
                      value={it.description}
                      onChange={(e) =>
                        setQuoItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)),
                        )
                      }
                    />
                  </div>
                  <div className="col-span-1">
                    <Input
                      className="h-9 text-xs"
                      type="number"
                      min={1}
                      value={it.quantity}
                      onChange={(e) =>
                        setQuoItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x)),
                        )
                      }
                    />
                  </div>
                  <div className="col-span-3">
                    <Input
                      className="h-9 text-xs"
                      type="number"
                      min={0}
                      value={it.unitPriceIdr}
                      onChange={(e) =>
                        setQuoItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, unitPriceIdr: Number(e.target.value) } : x)),
                        )
                      }
                    />
                  </div>
                  <div className="col-span-1 text-right">
                    <button
                      type="button"
                      aria-label="Hapus item"
                      onClick={() => setQuoItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-[#5C5855] hover:text-[#6B1D2A] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label>Diskon (IDR)</Label>
                <Input type="number" min={0} value={discountIdr} onChange={(e) => setDiscountIdr(e.target.value)} />
              </div>
              <div>
                <Label>Catatan Diskon</Label>
                <Input value={discountNote} onChange={(e) => setDiscountNote(e.target.value)} placeholder="Mis: Promo paket perdana" />
              </div>
              <div>
                <Label>Berlaku Hingga</Label>
                <Input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
              </div>
            </div>

            <div className="rounded-none border border-[#D8D2C8] bg-[#F7F5F0] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>Subtotal: <strong className="tabular-nums">{formatIdr(calc.subtotalIdr)}</strong></span>
              <span>Diskon: <strong className="tabular-nums text-[#6B1D2A]">-{formatIdr(calc.discountIdr)}</strong></span>
              <span className="text-sm">Total Akhir: <strong className="tabular-nums text-[#6B1D2A]">{formatIdr(calc.totalIdr)}</strong></span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label>Estimasi Hari Kerja</Label>
                <Input type="number" min={1} value={estimatedDays} onChange={(e) => setEstimatedDays(e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <Label>Catatan Tambahan untuk Pelanggan</Label>
                <Input value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} placeholder="Opsional: keterangan termin atau syarat teknis" />
              </div>
            </div>

            <div>
              <Label>Ringkasan Lingkup Pekerjaan</Label>
              <Textarea rows={3} value={scopeSummary} onChange={(e) => setScopeSummary(e.target.value)} />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setQuoTarget(null)}>Batal</Button>
              <Button variant="default" disabled={sendQuoMutation.isPending} onClick={() => sendQuoMutation.mutate()}>
                {sendQuoMutation.isPending ? 'Mengirim...' : `Kirim Quotation (${formatIdr(calc.totalIdr)})`}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Contract Digital Editor Dialog */}
      <Dialog open={Boolean(ctrTarget)} onOpenChange={(o) => !o && setCtrTarget(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Susun Kontrak Digital {ctrTarget?.isGhostwriting ? '(Ghostwriting)' : ''}
            </DialogTitle>
            <DialogDescription>
              {ctrTarget?.isGhostwriting
                ? 'Kontrak ghostwriting wajib memuat klausul hak cipta tertulis eksplisit. Hak cipta tidak otomatis berpindah tanpa persetujuan tertulis.'
                : 'Lengkapi ketentuan kontrak untuk ditinjau dan ditandatangani secara digital oleh pelanggan.'}
            </DialogDescription>
          </DialogHeader>
          {clauses && (
            <div className="space-y-4">
              <div>
                <Label>Judul Kontrak</Label>
                <Input value={ctrTitle} onChange={(e) => setCtrTitle(e.target.value)} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <Label>Lingkup Pekerjaan</Label>
                  <Textarea rows={2} value={clauses.scope} onChange={(e) => setClauses({ ...clauses, scope: e.target.value })} />
                </div>
                <div>
                  <Label>Hak dan Kewajiban</Label>
                  <Textarea rows={2} value={clauses.rightsAndObligations} onChange={(e) => setClauses({ ...clauses, rightsAndObligations: e.target.value })} />
                </div>
                <div>
                  <Label>Timeline</Label>
                  <Textarea rows={2} value={clauses.timeline} onChange={(e) => setClauses({ ...clauses, timeline: e.target.value })} />
                </div>
                <div>
                  <Label>Biaya</Label>
                  <Textarea rows={2} value={clauses.fees} onChange={(e) => setClauses({ ...clauses, fees: e.target.value })} />
                </div>
                <div>
                  <Label>Ketentuan Pembayaran</Label>
                  <Textarea rows={2} value={clauses.paymentTerms} onChange={(e) => setClauses({ ...clauses, paymentTerms: e.target.value })} />
                </div>
                <div>
                  <Label>Ketentuan Revisi</Label>
                  <Textarea rows={2} value={clauses.revisionTerms} onChange={(e) => setClauses({ ...clauses, revisionTerms: e.target.value })} />
                </div>
                <div>
                  <Label>Kerahasiaan</Label>
                  <Textarea rows={2} value={clauses.confidentiality} onChange={(e) => setClauses({ ...clauses, confidentiality: e.target.value })} />
                </div>
                <div>
                  <Label>Pengakhiran Kontrak</Label>
                  <Textarea rows={2} value={clauses.termination} onChange={(e) => setClauses({ ...clauses, termination: e.target.value })} />
                </div>
              </div>

              {ctrTarget?.isGhostwriting && clauses.ghostwriting && (
                <div className="rounded-none border border-[#6B1D2A]/50 bg-[#F7F5F0] p-4 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#141414]">
                    Klausul Wajib Khusus Ghostwriting
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <Label>Mekanisme Hak Cipta</Label>
                      <SelectInput
                        value={clauses.ghostwriting.copyrightTransferMode}
                        onChange={(e) =>
                          setClauses({
                            ...clauses,
                            ghostwriting: {
                              ...clauses.ghostwriting!,
                              copyrightTransferMode: e.target.value as any,
                            },
                          })
                        }
                      >
                        <option value="EXPLICIT_WRITTEN_TRANSFER_AFTER_FULL_PAYMENT">
                          Dialihkan tertulis setelah lunas penuh
                        </option>
                        <option value="SHARED_LICENSE_NEGOTIATED">
                          Lisensi bersama tertulis
                        </option>
                        <option value="RETAINED_BY_WRITER_UNTIL_AGREED">
                          Dipegang penulis sampai ada kesepakatan
                        </option>
                      </SelectInput>
                    </div>
                    <div>
                      <Label>Hak Cipta (Tertulis)</Label>
                      <Textarea
                        rows={2}
                        value={clauses.ghostwriting.copyrightHolder}
                        onChange={(e) =>
                          setClauses({
                            ...clauses,
                            ghostwriting: { ...clauses.ghostwriting!, copyrightHolder: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label>Kepemilikan Naskah</Label>
                      <Textarea
                        rows={2}
                        value={clauses.ghostwriting.manuscriptOwnership}
                        onChange={(e) =>
                          setClauses({
                            ...clauses,
                            ghostwriting: { ...clauses.ghostwriting!, manuscriptOwnership: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label>Kredit / Nama Penulis</Label>
                      <Textarea
                        rows={2}
                        value={clauses.ghostwriting.authorCredit}
                        onChange={(e) =>
                          setClauses({
                            ...clauses,
                            ghostwriting: { ...clauses.ghostwriting!, authorCredit: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label>Kerahasiaan (NDA)</Label>
                      <Textarea
                        rows={2}
                        value={clauses.ghostwriting.confidentialityDetail}
                        onChange={(e) =>
                          setClauses({
                            ...clauses,
                            ghostwriting: { ...clauses.ghostwriting!, confidentialityDetail: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label>Penggunaan Materi Pelanggan</Label>
                      <Textarea
                        rows={2}
                        value={clauses.ghostwriting.clientMaterialUsage}
                        onChange={(e) =>
                          setClauses({
                            ...clauses,
                            ghostwriting: { ...clauses.ghostwriting!, clientMaterialUsage: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label>Batas Revisi</Label>
                      <Textarea
                        rows={2}
                        value={clauses.ghostwriting.revisionLimit}
                        onChange={(e) =>
                          setClauses({
                            ...clauses,
                            ghostwriting: { ...clauses.ghostwriting!, revisionLimit: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label>Pembayaran</Label>
                      <Textarea
                        rows={2}
                        value={clauses.ghostwriting.paymentSchedule}
                        onChange={(e) =>
                          setClauses({
                            ...clauses,
                            ghostwriting: { ...clauses.ghostwriting!, paymentSchedule: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div className="md:col-span-2">
                      <Label>Pengakhiran Kerja Sama</Label>
                      <Textarea
                        rows={2}
                        value={clauses.ghostwriting.terminationTerms}
                        onChange={(e) =>
                          setClauses({
                            ...clauses,
                            ghostwriting: { ...clauses.ghostwriting!, terminationTerms: e.target.value },
                          })
                        }
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setCtrTarget(null)}>Batal</Button>
                <Button variant="default" disabled={issueContractMutation.isPending} onClick={() => issueContractMutation.mutate()}>
                  {issueContractMutation.isPending ? 'Mengirim...' : 'Kirim Kontrak ke Pelanggan'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Invoice Dialog */}
      <Dialog open={Boolean(invTarget)} onOpenChange={(o) => !o && setInvTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Terbitkan Invoice: {invTarget?.projectTitle}</DialogTitle>
            <DialogDescription>Invoice akan muncul di Portal Pelanggan untuk konfirmasi pembayaran.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Nominal Tagihan (IDR)</Label>
              <Input type="number" min={100000} value={invAmount} onChange={(e) => setInvAmount(e.target.value)} />
            </div>
            <div>
              <Label>Jatuh Tempo (Hari ke depan)</Label>
              <Input type="number" min={1} max={90} value={invDueDays} onChange={(e) => setInvDueDays(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setInvTarget(null)}>Batal</Button>
              <Button variant="default" disabled={issueInvoiceMutation.isPending} onClick={() => issueInvoiceMutation.mutate()}>
                Terbitkan Invoice Resmi
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AdminClientProjectManagerDialog
        projectId={manageProjectId}
        open={Boolean(manageProjectId)}
        onOpenChange={(o) => !o && setManageProjectId(null)}
        onUpdated={invalidate}
      />
    </div>
  );
}
