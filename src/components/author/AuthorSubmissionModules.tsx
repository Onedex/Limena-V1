import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FileCheck2,
  History,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase';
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
import {
  downloadAuthorFile,
  uploadAuthorFile,
  type UploadedAuthorFile,
} from './authorUpload';

function formatDate(v: string | Date | null | undefined) {
  if (!v) return '-';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(v: string | Date | null | undefined) {
  if (!v) return '-';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const DEFAULT_CATEGORIES = [
  'Sosial Budaya dan Humaniora',
  'Sejarah & Budaya',
  'Arsitektur & Kota',
  'Filsafat & Esai',
  'Sains & Teknologi',
  'Pendidikan dan Akademik',
  'Pengembangan Diri',
  'Bisnis & Manajemen',
  'Novel dan Fiksi',
];

export function AuthorSubmissionFormSection({
  onSubmitted,
}: {
  onSubmitted: () => void;
}) {
  const queryClient = useQueryClient();

  const categoriesQuery = useQuery({
    queryKey: ['author-portal-categories'],
    queryFn: async () => {
      const res = await fetch('/api/author-portal/categories');
      if (!res.ok) return { categories: [] };
      return res.json();
    },
  });

  const categoryOptions = useMemo(() => {
    const names = (categoriesQuery.data?.categories || []).map(
      (c: any) => c.name as string,
    );
    return names.length > 0 ? names : DEFAULT_CATEGORIES;
  }, [categoriesQuery.data]);

  const [form, setForm] = useState({
    title: '',
    subtitle: '',
    genre: 'Sosial Budaya dan Humaniora',
    synopsis: '',
    targetAudience: '',
    manuscriptStatus: 'COMPLETED' as 'COMPLETED' | 'DRAFT' | 'IN_PROGRESS' | 'OUTLINE',
    wordCount: '25000',
    pageCount: '180',
    writingHistory: '',
    originalityConfirmed: false,
    dataProcessingConsent: false,
    submissionRightsConfirmed: false,
  });

  const [proposalFile, setProposalFile] = useState<UploadedAuthorFile | null>(null);
  const [manuscriptFile, setManuscriptFile] = useState<UploadedAuthorFile | null>(null);
  const [referenceFile, setReferenceFile] = useState<UploadedAuthorFile | null>(null);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);

  const handleUpload = async (
    slot: 'proposal' | 'manuscript' | 'reference',
    file: File,
  ) => {
    setUploadingSlot(slot);
    try {
      const entityType =
        slot === 'proposal'
          ? 'MANUSCRIPT_PROPOSAL'
          : slot === 'reference'
            ? 'MANUSCRIPT_REFERENCE'
            : 'MANUSCRIPT';
      const uploaded = await uploadAuthorFile(file, entityType);
      if (slot === 'proposal') setProposalFile(uploaded);
      if (slot === 'manuscript') setManuscriptFile(uploaded);
      if (slot === 'reference') setReferenceFile(uploaded);
      toast.success(`Berkas "${uploaded.originalName}" siap dikirim.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengunggah berkas.');
    } finally {
      setUploadingSlot(null);
    }
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch('/api/author-portal/submissions', {
        method: 'POST',
        body: JSON.stringify({
          title: form.title,
          subtitle: form.subtitle || null,
          genre: form.genre,
          synopsis: form.synopsis,
          targetAudience: form.targetAudience || null,
          manuscriptStatus: form.manuscriptStatus,
          wordCount: Number(form.wordCount),
          pageCount: form.pageCount ? Number(form.pageCount) : null,
          writingHistory: form.writingHistory || null,
          proposalAssetId: proposalFile?.id ?? null,
          manuscriptAssetId: manuscriptFile?.id ?? null,
          referenceAssetId: referenceFile?.id ?? null,
          originalityConfirmed: form.originalityConfirmed,
          dataProcessingConsent: form.dataProcessingConsent,
          submissionRightsConfirmed: form.submissionRightsConfirmed,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim pengajuan naskah.');
      return data;
    },
    onSuccess: (data) => {
      toast.success(`Naskah ${data.submission.code} berhasil dikirim ke redaksi.`);
      setForm({
        title: '',
        subtitle: '',
        genre: categoryOptions[0] || 'Sosial Budaya dan Humaniora',
        synopsis: '',
        targetAudience: '',
        manuscriptStatus: 'COMPLETED',
        wordCount: '25000',
        pageCount: '180',
        writingHistory: '',
        originalityConfirmed: false,
        dataProcessingConsent: false,
        submissionRightsConfirmed: false,
      });
      setProposalFile(null);
      setManuscriptFile(null);
      setReferenceFile(null);
      queryClient.invalidateQueries({ queryKey: ['author-portal-submissions'] });
      queryClient.invalidateQueries({ queryKey: ['author-portal-dashboard'] });
      onSubmitted();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const allConsentsChecked =
    form.originalityConfirmed &&
    form.dataProcessingConsent &&
    form.submissionRightsConfirmed;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!allConsentsChecked) {
          toast.error('Harap centang ketiga pernyataan persetujuan sebelum mengirim.');
          return;
        }
        submitMutation.mutate();
      }}
      className="space-y-6"
    >
      <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-5">
        <div className="border-b border-[#D8D2C8] pb-4">
          <h2 className="font-editorial text-2xl font-normal text-[#141414]">
            Informasi Utama Naskah
          </h2>
          <p className="text-xs text-[#5C5855] mt-1">
            Lengkapi data naskah agar dewan redaksi dapat meninjau gagasan, struktur, dan kelayakan pasar secara akurat.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <FormField label="Judul naskah" htmlFor="sub-title" required>
            <Input
              id="sub-title"
              required
              minLength={3}
              placeholder="Contoh: Arsitektur Pesisir Nusantara"
              value={form.title}
              onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))}
            />
          </FormField>

          <FormField label="Subjudul" htmlFor="sub-subtitle">
            <Input
              id="sub-subtitle"
              placeholder="Contoh: Ruang Hidup Masyarakat Bahari di Era Urban"
              value={form.subtitle}
              onChange={(e) =>
                setForm((s) => ({ ...s, subtitle: e.target.value }))
              }
            />
          </FormField>

          <FormField label="Kategori buku" htmlFor="sub-genre" required>
            <select
              id="sub-genre"
              value={form.genre}
              onChange={(e) => setForm((s) => ({ ...s, genre: e.target.value }))}
              className="flex h-10 w-full rounded-none border border-[#D8D2C8] bg-[#FFFFFF] px-3 text-sm text-[#141414]"
            >
              {categoryOptions.map((cat: string) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Status naskah saat ini" htmlFor="sub-ms-status" required>
            <select
              id="sub-ms-status"
              value={form.manuscriptStatus}
              onChange={(e) =>
                setForm((s) => ({
                  ...s,
                  manuscriptStatus: e.target.value as any,
                }))
              }
              className="flex h-10 w-full rounded-none border border-[#D8D2C8] bg-[#FFFFFF] px-3 text-sm text-[#141414]"
            >
              <option value="COMPLETED">Naskah Lengkap / Selesai</option>
              <option value="DRAFT">Draf Penuh (Perlu Penyuntingan)</option>
              <option value="IN_PROGRESS">Dalam Proses Penulisan</option>
              <option value="OUTLINE">Proposal & Kerangka Bab</option>
            </select>
          </FormField>

          <FormField label="Jumlah kata (estimasi)" htmlFor="sub-words" required>
            <Input
              id="sub-words"
              type="number"
              required
              min={500}
              max={500000}
              value={form.wordCount}
              onChange={(e) =>
                setForm((s) => ({ ...s, wordCount: e.target.value }))
              }
            />
          </FormField>

          <FormField label="Jumlah halaman (estimasi)" htmlFor="sub-pages">
            <Input
              id="sub-pages"
              type="number"
              min={1}
              max={5000}
              value={form.pageCount}
              onChange={(e) =>
                setForm((s) => ({ ...s, pageCount: e.target.value }))
              }
            />
          </FormField>
        </div>

        <FormField label="Target pembaca" htmlFor="sub-audience">
          <Input
            id="sub-audience"
            placeholder="Contoh: Akademisi, mahasiswa, praktisi, dan pembaca umum"
            value={form.targetAudience}
            onChange={(e) =>
              setForm((s) => ({ ...s, targetAudience: e.target.value }))
            }
          />
        </FormField>

        <FormField label="Sinopsis naskah" htmlFor="sub-synopsis" required>
          <Textarea
            id="sub-synopsis"
            rows={5}
            required
            minLength={20}
            placeholder="Uraikan tesis utama, alur pembahasan atau cerita, dan nilai kebaruan karya Anda..."
            value={form.synopsis}
            onChange={(e) =>
              setForm((s) => ({ ...s, synopsis: e.target.value }))
            }
          />
        </FormField>

        <FormField
          label="Riwayat kepenulisan"
          htmlFor="sub-history"
          hint="Opsional. Ceritakan karya, riset, atau artikel yang relevan dengan naskah ini."
        >
          <Textarea
            id="sub-history"
            rows={3}
            placeholder="Contoh: Penulis artikel esai di jurnal nasional dan 2 antologi sebelumnya..."
            value={form.writingHistory}
            onChange={(e) =>
              setForm((s) => ({ ...s, writingHistory: e.target.value }))
            }
          />
        </FormField>
      </div>

      {/* Document Uploads (PDF & DOCX only) */}
      <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-5">
        <div className="border-b border-[#D8D2C8] pb-4">
          <h3 className="font-editorial text-xl font-normal text-[#141414]">
            Lampiran Dokumen (PDF / DOCX)
          </h3>
          <p className="text-xs text-[#5C5855] mt-1">
            Unggah dokumen dalam format PDF atau DOCX. Berkas Anda hanya dapat diakses oleh Anda dan dewan editorial yang berwenang.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <FileUploader
            label="Proposal buku"
            accept=".pdf,.docx,.doc"
            maxSizeMb={4}
            fileName={proposalFile?.originalName}
            fileSizeBytes={proposalFile?.sizeBytes}
            uploading={uploadingSlot === 'proposal'}
            helperText="PDF atau DOCX · maks. 4 MB"
            onFileSelect={(f) => handleUpload('proposal', f)}
            onClear={() => setProposalFile(null)}
          />
          <FileUploader
            label="File naskah"
            accept=".pdf,.docx,.doc"
            maxSizeMb={4}
            fileName={manuscriptFile?.originalName}
            fileSizeBytes={manuscriptFile?.sizeBytes}
            uploading={uploadingSlot === 'manuscript'}
            helperText="PDF atau DOCX · maks. 4 MB"
            onFileSelect={(f) => handleUpload('manuscript', f)}
            onClear={() => setManuscriptFile(null)}
          />
          <FileUploader
            label="Referensi pendukung"
            accept=".pdf,.docx,.doc"
            maxSizeMb={4}
            fileName={referenceFile?.originalName}
            fileSizeBytes={referenceFile?.sizeBytes}
            uploading={uploadingSlot === 'reference'}
            helperText="Opsional · PDF atau DOCX"
            onFileSelect={(f) => handleUpload('reference', f)}
            onClear={() => setReferenceFile(null)}
          />
        </div>
      </div>

      {/* 3 Mandatory Declarations */}
      <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
        <h3 className="font-editorial text-xl font-normal text-[#141414]">
          Pernyataan & Persetujuan Wajib
        </h3>
        <label className="flex items-start gap-3 text-sm text-[#141414] cursor-pointer">
          <input
            type="checkbox"
            checked={form.originalityConfirmed}
            onChange={(e) =>
              setForm((s) => ({ ...s, originalityConfirmed: e.target.checked }))
            }
            className="mt-1 h-4 w-4 rounded-none border-[#D8D2C8] text-[#6B1D2A]"
          />
          <span>
            <strong>Pernyataan Orisinalitas:</strong> Saya menyatakan naskah ini merupakan karya asli saya, bebas dari plagiarisme, dan tidak melanggar hak cipta pihak lain.
          </span>
        </label>

        <label className="flex items-start gap-3 text-sm text-[#141414] cursor-pointer">
          <input
            type="checkbox"
            checked={form.dataProcessingConsent}
            onChange={(e) =>
              setForm((s) => ({ ...s, dataProcessingConsent: e.target.checked }))
            }
            className="mt-1 h-4 w-4 rounded-none border-[#D8D2C8] text-[#6B1D2A]"
          />
          <span>
            <strong>Persetujuan Pemrosesan Data:</strong> Saya menyetujui PT Lintas Menara Nalar memproses data pribadi dan berkas naskah saya untuk keperluan seleksi, kurasi, dan korespondensi editorial.
          </span>
        </label>

        <label className="flex items-start gap-3 text-sm text-[#141414] cursor-pointer">
          <input
            type="checkbox"
            checked={form.submissionRightsConfirmed}
            onChange={(e) =>
              setForm((s) => ({
                ...s,
                submissionRightsConfirmed: e.target.checked,
              }))
            }
            className="mt-1 h-4 w-4 rounded-none border-[#D8D2C8] text-[#6B1D2A]"
          />
          <span>
            <strong>Konfirmasi Hak Pengiriman Naskah:</strong> Saya memiliki hak hukum penuh untuk mengajukan naskah ini dan naskah tidak sedang terikat perjanjian eksklusif dengan penerbit lain.
          </span>
        </label>
      </div>

      <div className="flex justify-end">
        <Button
          type="submit"
          variant="default"
          disabled={submitMutation.isPending || !allConsentsChecked}
        >
          <Send className="h-4 w-4" />
          {submitMutation.isPending
            ? 'Mengirim Pengajuan...'
            : 'Kirim Pengajuan Naskah'}
        </Button>
      </div>
    </form>
  );
}

export function AuthorHistorySection({
  onGoToRevisions,
}: {
  onGoToRevisions: () => void;
}) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [resubmitTarget, setResubmitTarget] = useState<any | null>(null);
  const [resubmitJustification, setResubmitJustification] = useState('');
  const [resubmitSummary, setResubmitSummary] = useState('');
  const [resubmitWordCount, setResubmitWordCount] = useState('');

  const submissionsQuery = useQuery({
    queryKey: ['author-portal-submissions'],
    queryFn: async () => {
      const res = await authFetch('/api/author-portal/submissions');
      if (!res.ok) throw new Error('Gagal memuat riwayat pengajuan.');
      return res.json();
    },
  });

  const consentMutation = useMutation({
    mutationFn: async (payload: { id: number; decision: 'ACCEPT' | 'DECLINE' }) => {
      const res = await authFetch(
        `/api/author-portal/submissions/${payload.id}/grade-b-consent`,
        {
          method: 'POST',
          body: JSON.stringify({ decision: payload.decision }),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan keputusan.');
      return data;
    },
    onSuccess: (_d, vars) => {
      toast.success(
        vars.decision === 'ACCEPT'
          ? 'Penawaran pengembangan Limena Karya disetujui.'
          : 'Penawaran Grade B telah ditolak.',
      );
      queryClient.invalidateQueries({ queryKey: ['author-portal-submissions'] });
      queryClient.invalidateQueries({ queryKey: ['author-portal-dashboard'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const resubmitToPustakaMutation = useMutation({
    mutationFn: async () => {
      if (!resubmitTarget) return;
      const res = await authFetch(
        `/api/author-portal/submissions/${resubmitTarget.id}/resubmit-to-pustaka`,
        {
          method: 'POST',
          body: JSON.stringify({
            justification: resubmitJustification,
            changeSummary: resubmitSummary || null,
            wordCount: resubmitWordCount ? Number(resubmitWordCount) : null,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.error || 'Gagal mengajukan ulang ke kurasi Limena Pustaka.',
        );
      }
      return data;
    },
    onSuccess: (data) => {
      toast.success(
        `Naskah diajukan ulang ke Limena Pustaka (siklus review #${data?.reviewCycle || ''}).`,
      );
      setResubmitTarget(null);
      setResubmitJustification('');
      setResubmitSummary('');
      queryClient.invalidateQueries({ queryKey: ['author-portal-submissions'] });
      queryClient.invalidateQueries({ queryKey: ['author-portal-dashboard'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (submissionsQuery.isLoading) {
    return <LoadingState label="Memuat riwayat pengajuan..." rows={4} />;
  }
  if (submissionsQuery.isError) {
    return (
      <ErrorState
        message="Gagal memuat riwayat pengajuan."
        onRetry={() => submissionsQuery.refetch()}
      />
    );
  }

  const all: any[] = submissionsQuery.data?.submissions || [];
  const filtered = all.filter((item) => {
    const matchesSearch =
      !search.trim() ||
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      item.trackingNumber.toLowerCase().includes(search.toLowerCase()) ||
      item.genre.toLowerCase().includes(search.toLowerCase());
    const matchesStatus =
      statusFilter === 'ALL' || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row gap-3">
        <Input
          placeholder="Cari nomor pengajuan, judul, atau kategori..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="sm:max-w-sm bg-[#FFFFFF]"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-none border border-[#D8D2C8] bg-[#FFFFFF] px-3 text-sm text-[#141414] sm:w-56"
        >
          <option value="ALL">Semua Status</option>
          <option value="SUBMITTED">Terkirim / Menunggu Review</option>
          <option value="INITIAL_SCREENING">Seleksi Awal</option>
          <option value="UNDER_REVIEW">Sedang Direview</option>
          <option value="REVISION_REQUESTED">Perlu Revisi</option>
          <option value="RESUBMITTED">Diajukan Ulang</option>
          <option value="ACCEPTED">Diterima (Limena Pustaka)</option>
          <option value="OFFERED_LIMENA_KARYA">Ditawarkan Limena Karya</option>
          <option value="CONTRACT_PROCESS">Proses Kontrak</option>
          <option value="REJECTED">Belum Memenuhi Kurasi</option>
          <option value="COMPLETED">Selesai / Terbit</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Tidak ada riwayat pengajuan yang cocok"
          description="Kirim naskah baru atau ubah kata kunci pencarian Anda."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((ms) => {
            const statusMeta = getAuthorFacingStatusMeta(ms.status);
            const isExpanded = expandedId === ms.id;
            return (
              <div
                key={ms.id}
                className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C5855]">
                      <span className="font-mono font-semibold text-[#141414]">
                        {ms.trackingNumber}
                      </span>
                      <span>·</span>
                      <span>Dikirim {formatDate(ms.createdAt)}</span>
                      <span>·</span>
                      <span>{ms.genre}</span>
                      <span>·</span>
                      <span className="tabular-nums">
                        {Number(ms.wordCount).toLocaleString('id-ID')} kata
                      </span>
                    </div>
                    <h3 className="font-editorial text-2xl font-normal text-[#141414]">
                      {ms.title}
                    </h3>
                    {ms.subtitle && (
                      <p className="text-sm text-[#5C5855]">{ms.subtitle}</p>
                    )}
                  </div>
                  <StatusBadge
                    status={ms.status}
                    label={statusMeta.label}
                    tone={statusMeta.tone}
                  />
                </div>

                {(ms.notesForAuthor?.length > 0 || ms.editorNotesForAuthor) && (
                  <div className="rounded-none border border-[#D8D2C8] bg-[#F7F5F0] p-4 text-sm text-[#141414] space-y-2">
                    <p className="text-xs font-semibold text-[#141414]">
                      Catatan Editor untuk Penulis:
                    </p>
                    {ms.notesForAuthor?.length > 0 ? (
                      <div className="space-y-2">
                        {ms.notesForAuthor.map((n: any) => (
                          <div key={n.id} className="text-xs leading-relaxed">
                            <p className="text-[#141414]">{n.content}</p>
                            <p className="text-[11px] text-[#5C5855] mt-0.5">
                              Siklus #{n.reviewCycle || 1} · {formatDateTime(n.createdAt)}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="leading-relaxed">{ms.editorNotesForAuthor}</p>
                    )}
                  </div>
                )}

                {(ms.status === 'GRADED_B_OFFERED' ||
                  ms.status === 'OFFERED_LIMENA_KARYA') &&
                  ms.authorConsentStatus === 'PENDING' && (
                    <div className="rounded-none border border-[#4A121C]/50 bg-[#4A121C]/10 p-4 space-y-3">
                      <p className="text-sm font-semibold text-[#141414]">
                        Penawaran Jalur Pengembangan Limena Karya
                      </p>
                      <p className="text-xs text-[#141414] leading-relaxed">
                        Naskah Anda mendapatkan Grade B. Anda tidak otomatis menjadi pelanggan berbayar; keputusan sepenuhnya di tangan Anda melalui persetujuan terpisah ini.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="default"
                          disabled={consentMutation.isPending}
                          onClick={() =>
                            consentMutation.mutate({
                              id: ms.id,
                              decision: 'ACCEPT',
                            })
                          }
                        >
                          <Check className="h-3.5 w-3.5" />
                          Setujui Penawaran
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={consentMutation.isPending}
                          onClick={() =>
                            consentMutation.mutate({
                              id: ms.id,
                              decision: 'DECLINE',
                            })
                          }
                        >
                          <X className="h-3.5 w-3.5" />
                          Tolak
                        </Button>
                      </div>
                    </div>
                  )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#D8D2C8]">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {ms.proposalFile && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadAuthorFile(
                            ms.proposalFile.url,
                            ms.proposalFile.originalName,
                          ).catch((e) => toast.error(e.message))
                        }
                        className="inline-flex items-center gap-1 text-[#6B1D2A] hover:underline cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Proposal
                      </button>
                    )}
                    {ms.manuscriptFile && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadAuthorFile(
                            ms.manuscriptFile.url,
                            ms.manuscriptFile.originalName,
                          ).catch((e) => toast.error(e.message))
                        }
                        className="inline-flex items-center gap-1 text-[#6B1D2A] hover:underline cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Naskah
                      </button>
                    )}
                    {ms.referenceFile && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadAuthorFile(
                            ms.referenceFile.url,
                            ms.referenceFile.originalName,
                          ).catch((e) => toast.error(e.message))
                        }
                        className="inline-flex items-center gap-1 text-[#6B1D2A] hover:underline cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Referensi
                      </button>
                    )}
                    <span className="text-[#5C5855]">
                      {ms.versions?.length || 1} versi tersimpan
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {ms.canResubmitToPustaka &&
                      ms.status !== 'RESUBMITTED' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setResubmitTarget(ms);
                            setResubmitWordCount(String(ms.wordCount || ''));
                            setResubmitSummary('');
                            setResubmitJustification('');
                          }}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Ajukan Ulang ke Limena Pustaka
                        </Button>
                      )}
                    {ms.status === 'REVISION_REQUESTED' && (
                      <Button
                        size="sm"
                        variant="default"
                        onClick={onGoToRevisions}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Unggah Revisi
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setExpandedId(isExpanded ? null : ms.id)}
                    >
                      <History className="h-3.5 w-3.5" />
                      Riwayat Status
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="pt-4 border-t border-[#D8D2C8] space-y-3">
                    <p className="text-xs font-semibold text-[#141414]">
                      Jejak Perubahan Status
                    </p>
                    <ol className="space-y-3 border-l-2 border-[#D8D2C8] pl-4 ml-1">
                      {(ms.statusHistory || []).map((h: any) => {
                        const meta = getAuthorFacingStatusMeta(h.toStatus);
                        return (
                          <li key={h.id} className="space-y-0.5 text-xs">
                            <p className="font-semibold text-[#141414]">
                              {meta.label}{' '}
                              <span className="font-normal text-[#5C5855]">
                                · {h.actorLabel || 'Sistem'} ·{' '}
                                {formatDateTime(h.createdAt)}
                              </span>
                            </p>
                            {h.note && (
                              <p className="text-[#5C5855] leading-relaxed">
                                {h.note}
                              </p>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Dialog
        open={Boolean(resubmitTarget)}
        onOpenChange={(open) => !open && setResubmitTarget(null)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Ajukan Ulang ke Kurasi Limena Pustaka</DialogTitle>
            <DialogDescription>
              Pengajuan ulang naskah jalur Limena Karya (<strong>{resubmitTarget?.title}</strong>) akan masuk sebagai siklus review baru yang dinilai ulang dari awal oleh dewan editorial.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              resubmitToPustakaMutation.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Jumlah kata terbaru (opsional)" htmlFor="rp-wc">
              <Input
                id="rp-wc"
                type="number"
                min={500}
                value={resubmitWordCount}
                onChange={(e) => setResubmitWordCount(e.target.value)}
              />
            </FormField>
            <FormField label="Ringkasan pembaruan" htmlFor="rp-sum">
              <Input
                id="rp-sum"
                placeholder="Contoh: Penyempurnaan riset dan struktur bab 2–5"
                value={resubmitSummary}
                onChange={(e) => setResubmitSummary(e.target.value)}
              />
            </FormField>
            <FormField
              label="Alasan & rincian kesiapan kurasi ulang"
              htmlFor="rp-just"
              required
            >
              <Textarea
                id="rp-just"
                rows={4}
                required
                minLength={10}
                placeholder="Jelaskan pengembangan substansi yang telah dilakukan sejak evaluasi sebelumnya..."
                value={resubmitJustification}
                onChange={(e) => setResubmitJustification(e.target.value)}
              />
            </FormField>
            <Button
              type="submit"
              variant="default"
              className="w-full"
              disabled={
                resubmitToPustakaMutation.isPending ||
                resubmitJustification.trim().length < 10
              }
            >
              {resubmitToPustakaMutation.isPending
                ? 'Mengirim Pengajuan Ulang...'
                : 'Kirim untuk Review Baru Limena Pustaka'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AuthorRevisionsSection() {
  const queryClient = useQueryClient();
  const [selectedMs, setSelectedMs] = useState<any | null>(null);
  const [authorResponse, setAuthorResponse] = useState('');
  const [changeSummary, setChangeSummary] = useState('');
  const [wordCount, setWordCount] = useState('');
  const [pageCount, setPageCount] = useState('');
  const [revFile, setRevFile] = useState<UploadedAuthorFile | null>(null);
  const [uploading, setUploading] = useState(false);

  const submissionsQuery = useQuery({
    queryKey: ['author-portal-submissions'],
    queryFn: async () => {
      const res = await authFetch('/api/author-portal/submissions');
      if (!res.ok) throw new Error('Gagal memuat data revisi.');
      return res.json();
    },
  });

  const revisionMutation = useMutation({
    mutationFn: async () => {
      if (!selectedMs) return;
      const res = await authFetch(
        `/api/author-portal/submissions/${selectedMs.id}/revisions`,
        {
          method: 'POST',
          body: JSON.stringify({
            wordCount: Number(wordCount),
            pageCount: pageCount ? Number(pageCount) : null,
            authorResponse,
            changeSummary,
            fileAssetId: revFile?.id ?? null,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim revisi.');
      return data;
    },
    onSuccess: (data) => {
      toast.success(
        `Revisi versi ${data?.version?.versionNumber || ''} berhasil dikirim ulang ke editor.`,
      );
      setSelectedMs(null);
      setAuthorResponse('');
      setChangeSummary('');
      setRevFile(null);
      queryClient.invalidateQueries({ queryKey: ['author-portal-submissions'] });
      queryClient.invalidateQueries({ queryKey: ['author-portal-dashboard'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (submissionsQuery.isLoading) {
    return <LoadingState label="Memuat daftar revisi..." rows={3} />;
  }
  if (submissionsQuery.isError) {
    return (
      <ErrorState
        message="Gagal memuat data revisi."
        onRetry={() => submissionsQuery.refetch()}
      />
    );
  }

  const all: any[] = submissionsQuery.data?.submissions || [];
  const needRevision = all.filter((m) => m.status === 'REVISION_REQUESTED');
  const withHistory = all.filter(
    (m) => m.status !== 'REVISION_REQUESTED' && (m.versions?.length || 0) > 0,
  );

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <h2 className="font-editorial text-xl font-normal text-[#141414]">
          Permintaan Revisi Aktif ({needRevision.length})
        </h2>
        {needRevision.length === 0 ? (
          <EmptyState
            title="Tidak ada permintaan revisi saat ini"
            description="Jika editor meminta perbaikan pada naskah Anda, daftar permintaan revisi dan tombol unggah versi baru akan tampil di sini."
          />
        ) : (
          needRevision.map((ms) => (
            <div
              key={ms.id}
              className="rounded-none border border-[#4A121C]/60 bg-[#FFFFFF] p-6 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-[#5C5855]">
                    {ms.trackingNumber} · {ms.versions?.length || 1} versi
                  </p>
                  <h3 className="font-editorial text-2xl font-normal text-[#141414]">
                    {ms.title}
                  </h3>
                </div>
                <StatusBadge
                  status="REVISION_REQUESTED"
                  label="Perlu Revisi"
                  tone="gold"
                />
              </div>

              {ms.editorNotesForAuthor && (
                <div className="rounded-none border border-[#4A121C]/40 bg-[#4A121C]/10 p-4 text-sm text-[#141414]">
                  <p className="text-xs font-semibold text-[#141414] mb-1">
                    Permintaan Revisi dari Editor:
                  </p>
                  <p>{ms.editorNotesForAuthor}</p>
                </div>
              )}

              <Button
                variant="default"
                onClick={() => {
                  setSelectedMs(ms);
                  setWordCount(String(ms.wordCount || 20000));
                  setPageCount(String(ms.pageCount || ''));
                  setAuthorResponse('');
                  setChangeSummary('');
                  setRevFile(null);
                }}
              >
                <FileCheck2 className="h-4 w-4" />
                Unggah Versi Baru & Tanggapan
              </Button>
            </div>
          ))
        )}
      </div>

      {/* Version History Archive across author's manuscripts */}
      <div className="space-y-4">
        <h2 className="font-editorial text-xl font-normal text-[#141414]">
          Riwayat Versi Naskah
        </h2>
        {[...needRevision, ...withHistory].length === 0 ? (
          <p className="text-sm text-[#5C5855]">Belum ada versi naskah tercatat.</p>
        ) : (
          <div className="space-y-4">
            {[...needRevision, ...withHistory].map((ms) => (
              <div
                key={`ver-${ms.id}`}
                className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] overflow-hidden"
              >
                <div className="px-6 py-4 bg-[#F7F5F0] border-b border-[#D8D2C8] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs text-[#5C5855] mr-2">
                      {ms.trackingNumber}
                    </span>
                    <span className="font-medium text-[#141414]">{ms.title}</span>
                  </div>
                  <StatusBadge
                    status={ms.status}
                    label={getAuthorFacingStatusMeta(ms.status).label}
                    tone={getAuthorFacingStatusMeta(ms.status).tone}
                  />
                </div>
                <div className="divide-y divide-[#D8D2C8]">
                  {(ms.versions || []).map((v: any) => (
                    <div
                      key={v.id}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
                    >
                      <div className="space-y-1">
                        <p className="font-semibold text-[#141414]">
                          Versi {v.versionNumber}{' '}
                          <span className="text-xs font-normal text-[#5C5855]">
                            · {formatDateTime(v.createdAt)} ·{' '}
                            {Number(v.wordCount).toLocaleString('id-ID')} kata
                            {v.pageCount ? ` · ${v.pageCount} hlm` : ''}
                          </span>
                        </p>
                        {v.changeSummary && (
                          <p className="text-xs text-[#5C5855]">{v.changeSummary}</p>
                        )}
                        {v.authorResponse && (
                          <p className="text-xs text-[#6B1D2A]">
                            Tanggapan penulis: {v.authorResponse}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        {v.file && (
                          <button
                            type="button"
                            onClick={() =>
                              downloadAuthorFile(
                                v.file.url,
                                v.file.originalName,
                              ).catch((e) => toast.error(e.message))
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#6B1D2A] hover:underline cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                            {v.file.originalName}
                          </button>
                        )}
                        <StatusBadge
                          status={v.revisionStatus}
                          label={
                            v.revisionStatus === 'NEEDS_REVISION'
                              ? 'Perlu Revisi'
                              : v.revisionStatus === 'ACCEPTED'
                                ? 'Diterima'
                                : 'Terkirim'
                          }
                          tone={
                            v.revisionStatus === 'NEEDS_REVISION'
                              ? 'gold'
                              : v.revisionStatus === 'ACCEPTED'
                                ? 'karya'
                                : 'sky'
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Upload New Revision Dialog */}
      <Dialog
        open={Boolean(selectedMs)}
        onOpenChange={(open) => !open && setSelectedMs(null)}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Unggah Revisi Naskah</DialogTitle>
            <DialogDescription>
              Kirim versi terbaru untuk <strong>{selectedMs?.title}</strong> beserta tanggapan atas catatan editor.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              revisionMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Jumlah kata terbaru" htmlFor="rev-wc" required>
                <Input
                  id="rev-wc"
                  type="number"
                  required
                  min={500}
                  value={wordCount}
                  onChange={(e) => setWordCount(e.target.value)}
                />
              </FormField>
              <FormField label="Jumlah halaman terbaru" htmlFor="rev-pc">
                <Input
                  id="rev-pc"
                  type="number"
                  min={1}
                  value={pageCount}
                  onChange={(e) => setPageCount(e.target.value)}
                />
              </FormField>
            </div>

            <FileUploader
              label="Berkas naskah versi baru (PDF / DOCX)"
              accept=".pdf,.docx,.doc"
              maxSizeMb={4}
              fileName={revFile?.originalName}
              fileSizeBytes={revFile?.sizeBytes}
              uploading={uploading}
              helperText="PDF atau DOCX · maks. 4 MB"
              onFileSelect={async (file) => {
                setUploading(true);
                try {
                  const uploaded = await uploadAuthorFile(
                    file,
                    'MANUSCRIPT',
                    selectedMs?.id,
                  );
                  setRevFile(uploaded);
                  toast.success(`Berkas "${uploaded.originalName}" siap dilampirkan.`);
                } catch (err) {
                  toast.error(
                    err instanceof Error ? err.message : 'Gagal mengunggah berkas.',
                  );
                } finally {
                  setUploading(false);
                }
              }}
              onClear={() => setRevFile(null)}
            />

            <FormField label="Ringkasan perubahan" htmlFor="rev-summary">
              <Input
                id="rev-summary"
                placeholder="Contoh: Memperbaiki alur bab 3 dan menambah data referensi"
                value={changeSummary}
                onChange={(e) => setChangeSummary(e.target.value)}
              />
            </FormField>

            <FormField
              label="Tanggapan untuk editor"
              htmlFor="rev-response"
              required
            >
              <Textarea
                id="rev-response"
                rows={4}
                required
                minLength={5}
                placeholder="Jelaskan poin revisi yang telah Anda sesuaikan..."
                value={authorResponse}
                onChange={(e) => setAuthorResponse(e.target.value)}
              />
            </FormField>

            <Button
              type="submit"
              variant="default"
              className="w-full"
              disabled={revisionMutation.isPending}
            >
              {revisionMutation.isPending
                ? 'Mengirim Revisi...'
                : 'Kirim Versi Revisi Sekarang'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
