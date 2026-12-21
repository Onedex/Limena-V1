import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Award,
  Bell,
  BookOpen,
  Check,
  CheckCheck,
  ClipboardCheck,
  Download,
  FileText,
  FolderKanban,
  Send,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { formatIdr } from '../../lib/domain';
import { getAuthorFacingStatusMeta } from '../../lib/authorPortalDomain';
import { Button } from '../ui/button';
import { Input, Textarea } from '../ui/primitives';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { FileUploader, FormField, StatusBadge } from '../ds';
import { EmptyState, ErrorState, LoadingState } from '../StateViews';
import { CustomerCertificatesSection } from '../customer/CustomerPortalSections';
import { AuthorRoyaltiesSection } from './AuthorContractsRoyalties';
import {
  downloadAuthorFile,
  uploadAuthorFile,
  type UploadedAuthorFile,
} from './authorUpload';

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

function getAssignmentTone(status: string): 'karya' | 'gold' | 'coral' | 'sky' {
  if (status === 'COMPLETED' || status === 'APPROVED') return 'karya';
  if (status === 'REVISION_REQUESTED') return 'gold';
  if (status === 'CANCELLED' || status === 'DECLINED') return 'coral';
  return 'sky';
}

// ============================================================
// 1. PENUGASAN PENULIS + PENGIRIMAN DRAF PENUGASAN
// ============================================================
export function WriterAssignmentsSection({
  initialSubmitModalOpen = false,
}: {
  initialSubmitModalOpen?: boolean;
}) {
  const queryClient = useQueryClient();
  const [submitTarget, setSubmitTarget] = useState<any | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [writerNote, setWriterNote] = useState('');
  const [draftFile, setDraftFile] = useState<UploadedAuthorFile | null>(null);
  const [uploading, setUploading] = useState(false);

  const [declineTarget, setDeclineTarget] = useState<any | null>(null);
  const [declineNotes, setDeclineNotes] = useState('');

  const query = useQuery({
    queryKey: ['writer-assignments'],
    queryFn: async () => {
      const res = await authFetch('/api/author-portal/assignments');
      if (!res.ok) throw new Error('Gagal memuat daftar penugasan.');
      return res.json();
    },
  });

  const respondMutation = useMutation({
    mutationFn: async (payload: {
      id: string;
      decision: 'ACCEPT' | 'START' | 'DECLINE';
      notes?: string;
    }) => {
      const res = await authFetch(`/api/author-portal/assignments/${payload.id}/respond`, {
        method: 'POST',
        body: JSON.stringify({ decision: payload.decision, notes: payload.notes }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui status penugasan.');
      return data;
    },
    onSuccess: (_d, vars) => {
      toast.success(
        vars.decision === 'DECLINE'
          ? 'Penugasan ditolak.'
          : 'Penugasan diterima dan berstatus Dalam Pengerjaan.',
      );
      setDeclineTarget(null);
      setDeclineNotes('');
      queryClient.invalidateQueries({ queryKey: ['writer-assignments'] });
      queryClient.invalidateQueries({ queryKey: ['author-portal-dashboard'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const submitWorkMutation = useMutation({
    mutationFn: async () => {
      if (!submitTarget || !draftFile) {
        throw new Error('Pilih berkas draf terlebih dahulu.');
      }
      const res = await authFetch(
        `/api/author-portal/assignments/${submitTarget.id}/submissions`,
        {
          method: 'POST',
          body: JSON.stringify({
            title: draftTitle,
            fileAssetId: draftFile.id,
            writerNote: writerNote || null,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim draf penugasan.');
      return data;
    },
    onSuccess: () => {
      toast.success('Draf penugasan berhasil dikirim untuk review editor.');
      setSubmitTarget(null);
      setDraftTitle('');
      setWriterNote('');
      setDraftFile(null);
      queryClient.invalidateQueries({ queryKey: ['writer-assignments'] });
      queryClient.invalidateQueries({ queryKey: ['author-portal-dashboard'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (query.isLoading) {
    return <LoadingState label="Memuat penugasan penulis..." rows={4} />;
  }
  if (query.isError) {
    return (
      <ErrorState
        message="Gagal memuat daftar penugasan."
        onRetry={() => query.refetch()}
      />
    );
  }

  const assignments: any[] = query.data?.assignments ?? [];

  return (
    <div className="space-y-5">
      {initialSubmitModalOpen && assignments.length > 0 && (
        <div className="border border-[#6B1D2A]/30 bg-[#F7F5F0] p-4 text-xs text-[#141414]">
          Pilih penugasan aktif di bawah lalu klik <strong>Kirim Draf Tugas</strong> untuk mengunggah berkas PDF/DOCX Anda.
        </div>
      )}

      {assignments.length === 0 ? (
        <EmptyState
          title="Belum ada penugasan penulisan"
          description="Penugasan resmi dari tim editorial atau manajemen Limena akan muncul di sini."
        />
      ) : (
        <div className="space-y-4">
          {assignments.map((a) => {
            const totalFee =
              Number(a.honorariumIdr || 0) + Number(a.commissionAmountIdr || 0);
            const canSubmitDraft = ['ASSIGNED', 'IN_PROGRESS', 'SUBMITTED', 'REVISION_REQUESTED'].includes(
              a.status,
            );
            return (
              <div
                key={a.id}
                className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C5855]">
                      <span className="font-mono font-semibold text-[#141414]">
                        {a.code}
                      </span>
                      <span>·</span>
                      <span>{a.category}</span>
                      <span>·</span>
                      <span className="tabular-nums">
                        Tenggat: {a.deadline || 'Fleksibel'}
                      </span>
                    </div>
                    <h3 className="font-editorial text-2xl font-normal text-[#141414]">
                      {a.title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={a.status} tone={getAssignmentTone(a.status)} />
                    <StatusBadge
                      status={a.honorariumStatus}
                      label={a.honorariumStatus === 'PAID' ? 'Honor Lunas' : 'Honor Terjadwal'}
                      tone={a.honorariumStatus === 'PAID' ? 'karya' : 'neutral'}
                    />
                  </div>
                </div>

                <div className="border border-[#D8D2C8] bg-[#F7F5F0] p-4 text-xs text-[#141414] space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#6B1D2A]">
                    Brief &amp; Instruksi Redaksi
                  </p>
                  <p className="leading-relaxed whitespace-pre-wrap">{a.brief}</p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="border border-[#D8D2C8] p-3">
                    <p className="text-[#5C5855]">Target Kata</p>
                    <p className="font-semibold text-[#141414] tabular-nums mt-0.5">
                      {a.targetWordCount
                        ? `${Number(a.targetWordCount).toLocaleString('id-ID')} kata`
                        : '-'}
                    </p>
                  </div>
                  <div className="border border-[#D8D2C8] p-3">
                    <p className="text-[#5C5855]">Target Halaman</p>
                    <p className="font-semibold text-[#141414] tabular-nums mt-0.5">
                      {a.targetPageCount ? `${a.targetPageCount} hlm` : '-'}
                    </p>
                  </div>
                  <div className="border border-[#D8D2C8] p-3">
                    <p className="text-[#5C5855]">Honorarium Pokok</p>
                    <p className="font-semibold text-[#141414] tabular-nums mt-0.5">
                      {formatIdr(Number(a.honorariumIdr || 0))}
                    </p>
                  </div>
                  <div className="border border-[#D8D2C8] p-3">
                    <p className="text-[#5C5855]">Total (+ Komisi)</p>
                    <p className="font-semibold text-[#6B1D2A] tabular-nums mt-0.5">
                      {formatIdr(totalFee)}
                    </p>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#D8D2C8]">
                  {a.status === 'ASSIGNED' && (
                    <>
                      <Button
                        size="sm"
                        variant="default"
                        disabled={respondMutation.isPending}
                        onClick={() =>
                          respondMutation.mutate({ id: a.id, decision: 'ACCEPT' })
                        }
                      >
                        <Check className="h-3.5 w-3.5" />
                        Terima &amp; Mulai
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={respondMutation.isPending}
                        onClick={() => {
                          setDeclineTarget(a);
                          setDeclineNotes('');
                        }}
                      >
                        <X className="h-3.5 w-3.5" />
                        Tolak Tugas
                      </Button>
                    </>
                  )}

                  {canSubmitDraft && (
                    <Button
                      size="sm"
                      variant={a.status === 'ASSIGNED' ? 'outline' : 'default'}
                      onClick={() => {
                        setSubmitTarget(a);
                        setDraftTitle(`${a.title} — Draf v${(a.submissions?.length || 0) + 1}`);
                        setWriterNote('');
                        setDraftFile(null);
                      }}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Kirim Draf Tugas
                    </Button>
                  )}
                </div>

                {/* Submitted drafts */}
                {(a.submissions?.length ?? 0) > 0 && (
                  <div className="pt-3 border-t border-[#D8D2C8] space-y-2">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#5C5855]">
                      Riwayat Draf Terkirim ({a.submissions.length})
                    </p>
                    <div className="space-y-2">
                      {a.submissions.map((sub: any) => (
                        <div
                          key={sub.id}
                          className="border border-[#D8D2C8] bg-[#F7F5F0] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <p className="font-semibold text-[#141414]">
                              v{sub.versionNumber} · {sub.title}
                            </p>
                            <p className="text-[#5C5855]">
                              Dikirim {formatShortDate(sub.createdAt)}
                              {sub.writerNote ? ` · "${sub.writerNote}"` : ''}
                            </p>
                            {sub.editorFeedback && (
                              <p className="text-[#6B1D2A] mt-1">
                                <strong>Feedback Editor:</strong> {sub.editorFeedback}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {sub.fileAsset && (
                              <button
                                type="button"
                                onClick={() =>
                                  downloadAuthorFile(
                                    sub.fileAsset.url,
                                    sub.fileAsset.originalName,
                                  ).catch((e) => toast.error(e.message))
                                }
                                className="inline-flex items-center gap-1 border border-[#D8D2C8] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#141414] hover:bg-[#E8E3DA] cursor-pointer"
                              >
                                <Download className="h-3.5 w-3.5" />
                                Unduh
                              </button>
                            )}
                            <StatusBadge
                              status={sub.status}
                              tone={
                                sub.status === 'APPROVED'
                                  ? 'karya'
                                  : sub.status === 'REVISION_REQUESTED'
                                    ? 'gold'
                                    : 'sky'
                              }
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Draft Modal */}
      <Dialog open={Boolean(submitTarget)} onOpenChange={(o) => !o && setSubmitTarget(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Kirim Draf Penugasan</DialogTitle>
            <DialogDescription>
              Unggah naskah untuk penugasan <strong>{submitTarget?.title}</strong> (PDF / DOCX).
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitWorkMutation.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Judul / Label Draf" htmlFor="wa-draft-title" required>
              <Input
                id="wa-draft-title"
                required
                minLength={3}
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
              />
            </FormField>

            <FileUploader
              label="File Draf Naskah (PDF / DOCX)"
              accept=".pdf,.docx,.doc"
              maxSizeMb={4}
              fileName={draftFile?.originalName}
              fileSizeBytes={draftFile?.sizeBytes}
              uploading={uploading}
              helperText="PDF atau DOCX · maks. 4 MB"
              onFileSelect={async (file) => {
                setUploading(true);
                try {
                  const uploaded = await uploadAuthorFile(file, 'WRITER_SUBMISSION');
                  setDraftFile(uploaded);
                  toast.success(`Berkas "${uploaded.originalName}" siap dikirim.`);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : 'Gagal mengunggah.');
                } finally {
                  setUploading(false);
                }
              }}
              onClear={() => setDraftFile(null)}
            />

            <FormField label="Catatan Penulis untuk Editor (Opsional)" htmlFor="wa-note">
              <Textarea
                id="wa-note"
                rows={3}
                placeholder="Ringkasan bagian yang selesai atau pertanyaan untuk editor..."
                value={writerNote}
                onChange={(e) => setWriterNote(e.target.value)}
              />
            </FormField>

            <Button
              type="submit"
              variant="default"
              className="w-full"
              disabled={!draftFile || draftTitle.trim().length < 3 || submitWorkMutation.isPending}
            >
              <Send className="h-4 w-4" />
              {submitWorkMutation.isPending ? 'Mengirim...' : 'Kirim Draf Penugasan'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Decline Modal */}
      <Dialog open={Boolean(declineTarget)} onOpenChange={(o) => !o && setDeclineTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Tolak Penugasan</DialogTitle>
            <DialogDescription>
              Berikan alasan singkat agar tim editorial dapat menjadwalkan ulang penugasan{' '}
              <strong>{declineTarget?.code}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Textarea
              rows={3}
              placeholder="Contoh: Jadwal saat ini bentrok dengan tenggat riset lain..."
              value={declineNotes}
              onChange={(e) => setDeclineNotes(e.target.value)}
            />
            <Button
              variant="destructive"
              className="w-full"
              disabled={respondMutation.isPending}
              onClick={() =>
                declineTarget &&
                respondMutation.mutate({
                  id: declineTarget.id,
                  decision: 'DECLINE',
                  notes: declineNotes,
                })
              }
            >
              Konfirmasi Penolakan
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ============================================================
// 2. PROYEK PENULISAN (AKTIF, TERTUNDA/REVISI, SELESAI, RIWAYAT)
// ============================================================
export function WriterProjectsSection({
  onGoToAssignments,
}: {
  onGoToAssignments: () => void;
}) {
  const [filter, setFilter] = useState<'ACTIVE' | 'REVISION' | 'COMPLETED' | 'ALL'>('ACTIVE');

  const assignQuery = useQuery({
    queryKey: ['writer-assignments'],
    queryFn: async () => {
      const res = await authFetch('/api/author-portal/assignments');
      if (!res.ok) throw new Error('Gagal memuat penugasan.');
      return res.json();
    },
  });

  const subQuery = useQuery({
    queryKey: ['author-portal-submissions'],
    queryFn: async () => {
      const res = await authFetch('/api/author-portal/submissions');
      if (!res.ok) throw new Error('Gagal memuat riwayat naskah.');
      return res.json();
    },
  });

  const combined = useMemo(() => {
    const assignments = (assignQuery.data?.assignments ?? []).map((a: any) => ({
      key: `A-${a.id}`,
      type: 'PENUGASAN',
      code: a.code,
      title: a.title,
      category: a.category,
      status: a.status,
      updatedAt: a.updatedAt,
      deadline: a.deadline,
      isRevision: a.status === 'REVISION_REQUESTED',
      isCompleted: ['APPROVED', 'COMPLETED', 'CANCELLED'].includes(a.status),
      isActive: ['ASSIGNED', 'IN_PROGRESS', 'SUBMITTED'].includes(a.status),
    }));

    const manuscripts = (subQuery.data?.submissions ?? []).map((m: any) => ({
      key: `M-${m.id}`,
      type: 'NASKAH',
      code: m.trackingNumber,
      title: m.title,
      category: m.genre,
      status: m.status,
      updatedAt: m.updatedAt,
      deadline: null,
      isRevision: m.status === 'REVISION_REQUESTED',
      isCompleted: ['COMPLETED', 'REJECTED'].includes(m.status),
      isActive: ![
        'REVISION_REQUESTED',
        'COMPLETED',
        'REJECTED',
      ].includes(m.status),
    }));

    return [...assignments, ...manuscripts];
  }, [assignQuery.data, subQuery.data]);

  const filtered = useMemo(() => {
    if (filter === 'ACTIVE') return combined.filter((item) => item.isActive);
    if (filter === 'REVISION') return combined.filter((item) => item.isRevision);
    if (filter === 'COMPLETED') return combined.filter((item) => item.isCompleted);
    return combined;
  }, [combined, filter]);

  if (assignQuery.isLoading || subQuery.isLoading) {
    return <LoadingState label="Memuat proyek penulisan..." rows={4} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2 border-b border-[#D8D2C8] pb-3">
        {[
          { id: 'ACTIVE', label: 'Proyek Aktif' },
          { id: 'REVISION', label: 'Tertunda / Revisi' },
          { id: 'COMPLETED', label: 'Proyek Selesai' },
          { id: 'ALL', label: 'Semua Riwayat Proyek' },
        ].map((tab) => (
          <Button
            key={tab.id}
            size="sm"
            variant={filter === tab.id ? 'default' : 'outline'}
            onClick={() => setFilter(tab.id as any)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Tidak ada proyek pada kategori ini"
          description="Proyek penugasan maupun naskah editorial Anda pada status ini akan tampil di sini."
        />
      ) : (
        <div className="divide-y divide-[#D8D2C8] border border-[#D8D2C8] bg-[#FFFFFF]">
          {filtered.map((item) => {
            const label =
              item.type === 'NASKAH'
                ? getAuthorFacingStatusMeta(item.status).label
                : item.status;
            return (
              <div
                key={item.key}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C5855]">
                    <span className="font-mono font-semibold text-[#6B1D2A]">
                      {item.type}
                    </span>
                    <span>·</span>
                    <span className="font-mono">{item.code}</span>
                    <span>·</span>
                    <span>{item.category}</span>
                    {item.deadline && (
                      <>
                        <span>·</span>
                        <span className="tabular-nums">Tenggat {item.deadline}</span>
                      </>
                    )}
                  </div>
                  <p className="font-editorial text-lg text-[#141414] truncate">
                    {item.title}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge
                    status={item.status}
                    label={label}
                    tone={
                      item.isCompleted
                        ? 'karya'
                        : item.isRevision
                          ? 'gold'
                          : 'sky'
                    }
                  />
                  {item.type === 'PENUGASAN' && (
                    <Button size="sm" variant="outline" onClick={onGoToAssignments}>
                      Buka Tugas
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================
// 3. HONORARIUM, KOMISI & ROYALTI PENULIS
// ============================================================
export function WriterFinanceSection() {
  const [subTab, setSubTab] = useState<'honorarium' | 'royalties'>('honorarium');

  const query = useQuery({
    queryKey: ['writer-finance'],
    queryFn: async () => {
      const res = await authFetch('/api/author-portal/finance');
      if (!res.ok) throw new Error('Gagal memuat rincian honorarium & komisi.');
      return res.json();
    },
  });

  if (query.isLoading) {
    return <LoadingState label="Memuat data keuangan penulis..." rows={4} />;
  }
  if (query.isError) {
    return (
      <ErrorState
        message="Gagal memuat data keuangan penulis."
        onRetry={() => query.refetch()}
      />
    );
  }

  const summary = query.data?.summary ?? {
    totalHonorariumIdr: 0,
    paidHonorariumIdr: 0,
    pendingHonorariumIdr: 0,
    totalRoyaltyIdr: 0,
    paidRoyaltyIdr: 0,
    pendingRoyaltyIdr: 0,
    grandTotalEarnedIdr: 0,
  };
  const assignments: any[] = query.data?.assignments ?? [];

  return (
    <div className="space-y-6">
      {/* Combined KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Pendapatan Penulis',
            value: formatIdr(summary.grandTotalEarnedIdr),
            hint: 'Honorarium + Komisi + Royalti',
            accent: 'text-[#6B1D2A]',
          },
          {
            label: 'Honorarium & Komisi Diterima',
            value: formatIdr(summary.paidHonorariumIdr),
            hint: `Total hak tugas: ${formatIdr(summary.totalHonorariumIdr)}`,
            accent: 'text-[#141414]',
          },
          {
            label: 'Honorarium Menunggu Pencairan',
            value: formatIdr(summary.pendingHonorariumIdr),
            hint: 'Akan dicairkan setelah persetujuan',
            accent: 'text-[#4A121C]',
          },
          {
            label: 'Royalti Buku Terhimpun',
            value: formatIdr(summary.totalRoyaltyIdr),
            hint: `Dibayarkan: ${formatIdr(summary.paidRoyaltyIdr)}`,
            accent: 'text-[#141414]',
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5"
          >
            <p className="text-xs text-[#5C5855]">{card.label}</p>
            <p className={`mt-2 text-2xl font-semibold tabular-nums ${card.accent}`}>
              {card.value}
            </p>
            <p className="mt-1 text-xs text-[#5C5855] tabular-nums">{card.hint}</p>
          </div>
        ))}
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#D8D2C8] pb-3">
        <Button
          size="sm"
          variant={subTab === 'honorarium' ? 'default' : 'outline'}
          onClick={() => setSubTab('honorarium')}
        >
          <Wallet className="h-4 w-4" />
          Honorarium &amp; Komisi Penugasan
        </Button>
        <Button
          size="sm"
          variant={subTab === 'royalties' ? 'default' : 'outline'}
          onClick={() => setSubTab('royalties')}
        >
          <FolderKanban className="h-4 w-4" />
          Royalti Penjualan Buku
        </Button>
      </div>

      {subTab === 'honorarium' ? (
        assignments.length === 0 ? (
          <EmptyState
            title="Belum ada rincian honorarium penugasan"
            description="Honorarium dan komisi untuk setiap penugasan penulisan Anda akan tercatat di sini."
          />
        ) : (
          <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[680px]">
              <thead className="border-b border-[#D8D2C8] bg-[#F7F5F0] text-xs text-[#5C5855]">
                <tr>
                  <th className="py-3 px-4">Kode</th>
                  <th className="py-3 px-4">Penugasan</th>
                  <th className="py-3 px-4 text-right">Honorarium</th>
                  <th className="py-3 px-4 text-right">Komisi</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4">Status Pembayaran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8D2C8]">
                {assignments.map((a) => (
                  <tr key={a.id}>
                    <td className="py-3 px-4 font-mono text-xs">{a.code}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#141414]">{a.title}</p>
                      <p className="text-xs text-[#5C5855]">{a.category}</p>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      {formatIdr(Number(a.honorariumIdr || 0))}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      {formatIdr(Number(a.commissionAmountIdr || 0))}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums">
                      {formatIdr(
                        Number(a.honorariumIdr || 0) +
                          Number(a.commissionAmountIdr || 0),
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge
                        status={a.honorariumStatus}
                        label={a.honorariumStatus === 'PAID' ? 'Sudah Cair' : 'Menunggu'}
                        tone={a.honorariumStatus === 'PAID' ? 'karya' : 'gold'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <AuthorRoyaltiesSection />
      )}
    </div>
  );
}

// ============================================================
// 4. PORTOFOLIO & SERTIFIKAT PENULIS
// ============================================================
export function WriterPortfolioSection() {
  const query = useQuery({
    queryKey: ['writer-portfolio'],
    queryFn: async () => {
      const res = await authFetch('/api/author-portal/portfolio');
      if (!res.ok) throw new Error('Gagal memuat portofolio penulis.');
      return res.json();
    },
  });

  if (query.isLoading) {
    return <LoadingState label="Memuat portofolio & karya penulis..." rows={4} />;
  }
  if (query.isError) {
    return (
      <ErrorState
        message="Gagal memuat portofolio penulis."
        onRetry={() => query.refetch()}
      />
    );
  }

  const { publishedBooks = [], completedAssignments = [], articles = [] } =
    query.data ?? {};

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-[#6B1D2A]" />
          <h2 className="font-editorial text-2xl font-normal text-[#141414]">
            Buku Telah Terbit ({publishedBooks.length})
          </h2>
        </div>
        {publishedBooks.length === 0 ? (
          <EmptyState
            title="Belum ada buku terbit di katalog"
            description="Buku Anda yang telah diterbitkan melalui Limena Pustaka maupun Limena Karya akan tercatat otomatis."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {publishedBooks.map((book: any) => (
              <div
                key={book.id}
                className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-4 flex items-center gap-4"
              >
                <div className="h-16 w-12 bg-[#6B1D2A]/10 text-[#6B1D2A] flex items-center justify-center font-display font-semibold overflow-hidden shrink-0">
                  {book.coverUrl ? (
                    <img
                      src={book.coverUrl}
                      alt={book.title}
                      className="h-full w-full object-cover"
                    />
                  ) : book.imprint === 'KARYA' ? (
                    'LK'
                  ) : (
                    'LP'
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#141414] truncate">
                    {book.title}
                  </p>
                  <p className="font-mono text-xs text-[#5C5855]">
                    {book.isbn || 'ISBN -'} · {book.publishYear}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-5 w-5 text-[#6B1D2A]" />
          <h2 className="font-editorial text-2xl font-normal text-[#141414]">
            Karya Penugasan Selesai ({completedAssignments.length})
          </h2>
        </div>
        {completedAssignments.length === 0 ? (
          <p className="text-xs text-[#5C5855]">
            Belum ada penugasan penulisan yang berstatus selesai.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {completedAssignments.map((a: any) => (
              <div
                key={a.id}
                className="border border-[#D8D2C8] bg-[#FFFFFF] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[#6B1D2A]">{a.code}</span>
                  <StatusBadge status={a.status} tone="karya" />
                </div>
                <p className="font-editorial text-lg text-[#141414]">{a.title}</p>
                <p className="text-xs text-[#5C5855]">{a.category}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {articles.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-[#6B1D2A]" />
            <h2 className="font-editorial text-2xl font-normal text-[#141414]">
              Artikel &amp; Esai Terbit ({articles.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {articles.map((art: any) => (
              <div key={art.id} className="border border-[#D8D2C8] bg-[#FFFFFF] p-4 space-y-1">
                <p className="font-editorial text-lg text-[#141414]">{art.title}</p>
                <p className="text-xs text-[#5C5855]">{art.excerpt}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-[#6B1D2A]" />
          <h2 className="font-editorial text-2xl font-normal text-[#141414]">
            Sertifikat Penulis &amp; Penerbitan
          </h2>
        </div>
        <CustomerCertificatesSection endpoint="/api/author-portal/certificates" />
      </section>
    </div>
  );
}

// ============================================================
// 5. NOTIFIKASI PENULIS
// ============================================================
export function WriterNotificationsSection() {
  const queryClient = useQueryClient();

  const notifQuery = useQuery({
    queryKey: ['v1-notifications'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/notifications');
      if (!res.ok) throw new Error('Gagal memuat notifikasi.');
      return res.json();
    },
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await authFetch(`/api/v1/notifications/${id}/read`, {
        method: 'PATCH',
      });
      if (!res.ok) throw new Error('Gagal menandai notifikasi.');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['v1-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['author-portal-dashboard'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/v1/notifications/read-all', {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Gagal menandai semua notifikasi.');
      return res.json();
    },
    onSuccess: () => {
      toast.success('Semua notifikasi ditandai sudah dibaca.');
      queryClient.invalidateQueries({ queryKey: ['v1-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['author-portal-dashboard'] });
    },
  });

  if (notifQuery.isLoading) {
    return <LoadingState label="Memuat notifikasi..." rows={4} />;
  }
  if (notifQuery.isError) {
    return (
      <ErrorState
        message="Gagal memuat notifikasi."
        onRetry={() => notifQuery.refetch()}
      />
    );
  }

  const list: any[] = notifQuery.data?.notifications ?? [];
  const unreadCount = Number(notifQuery.data?.unreadCount ?? 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-[#6B1D2A]" />
          <span className="text-sm font-medium text-[#141414] tabular-nums">
            {unreadCount} notifikasi belum dibaca
          </span>
        </div>
        {unreadCount > 0 && (
          <Button
            size="sm"
            variant="outline"
            disabled={markAllMutation.isPending}
            onClick={() => markAllMutation.mutate()}
          >
            <CheckCheck className="h-4 w-4" />
            Tandai Semua Dibaca
          </Button>
        )}
      </div>

      {list.length === 0 ? (
        <EmptyState
          title="Belum ada notifikasi"
          description="Pemberitahuan mengenai penugasan baru, komentar editorial, kontrak, maupun pembayaran akan muncul di sini."
        />
      ) : (
        <div className="divide-y divide-[#D8D2C8] border border-[#D8D2C8] bg-[#FFFFFF]">
          {list.map((n) => (
            <div
              key={n.id}
              className={`p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                n.isRead ? 'bg-[#FFFFFF]' : 'bg-[#6B1D2A]/[0.04]'
              }`}
            >
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#141414]">{n.title}</p>
                <p className="text-xs text-[#5C5855] leading-relaxed">{n.message}</p>
                <p className="text-[11px] font-mono text-[#5C5855]">
                  {formatShortDate(n.createdAt)}
                </p>
              </div>
              {!n.isRead && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => markReadMutation.mutate(n.id)}
                >
                  Tandai Dibaca
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
