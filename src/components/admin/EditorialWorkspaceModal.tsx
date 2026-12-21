import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowRightLeft,
  Check,
  Download,
  FileText,
  History,
  Lock,
  MessageSquare,
  Scale,
  ShieldCheck,
  X,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { downloadAuthorFile } from '../author/authorUpload';
import {
  calculateWeightedEditorialScore,
  EDITORIAL_ASPECT_META,
  EDITORIAL_STATUSES,
  getEditorialStatusMeta,
  getGradeDecisionMeta,
  getNoteVisibilityMeta,
  getRecommendationLabel,
  suggestGradeFromScore,
  type EditorialGrade,
  type EditorialNoteVisibility,
  type EditorialRecommendation,
  type GradeThresholds,
} from '../../lib/editorialDomain';
import { Button } from '../ui/button';
import { Input, Label, SelectInput, Textarea } from '../ui/primitives';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { StatusBadge } from '../ds';

type WorkspaceTab = 'overview' | 'scoring' | 'notes' | 'decision' | 'audit';

function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function EditorialWorkspaceModal({
  manuscript,
  thresholds,
  initialTab = 'overview',
  onClose,
}: {
  manuscript: any | null;
  thresholds: GradeThresholds;
  initialTab?: WorkspaceTab;
  onClose: () => void;
}) {
  const { dbUser, hasPermission } = useAuth();
  const canEvaluate = hasPermission('submissions:evaluate');
  const canManageSettings = hasPermission('settings:manage');
  const isAdmin = dbUser?.role === 'ADMIN';
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<WorkspaceTab>(initialTab);

  // Status transition form
  const [nextStatus, setNextStatus] = useState('INITIAL_SCREENING');
  const [statusReason, setStatusReason] = useState('');
  const [notifyAuthorOnStatus, setNotifyAuthorOnStatus] = useState(true);

  // 5-Aspect review form
  const [scores, setScores] = useState({
    substance: 82,
    structure: 80,
    originality: 84,
    market: 78,
    readiness: 76,
  });
  const [recommendation, setRecommendation] =
    useState<EditorialRecommendation>('ACCEPT_PUSTAKA');
  const [reviewNotes, setReviewNotes] = useState('');
  const [shareReviewWithAuthor, setShareReviewWithAuthor] = useState(false);

  // Separated note form
  const [noteVisibility, setNoteVisibility] =
    useState<EditorialNoteVisibility>('INTERNAL_EDITOR');
  const [noteContent, setNoteContent] = useState('');

  // Decision form
  const [decisionGrade, setDecisionGrade] = useState<EditorialGrade>('A');
  const [decisionScore, setDecisionScore] = useState('82');
  const [decisionReason, setDecisionReason] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [authorFacingNote, setAuthorFacingNote] = useState('');
  const [internalDecisionNote, setInternalDecisionNote] = useState('');
  const [startContractProcess, setStartContractProcess] = useState(false);

  // Imprint transfer form
  const [transferReason, setTransferReason] = useState('');
  const [transferDoc, setTransferDoc] = useState('');
  const [transferDecisionNote, setTransferDecisionNote] = useState<
    Record<string, string>
  >({});

  useEffect(() => {
    if (!manuscript) return;
    setTab(initialTab);
    setNextStatus(manuscript.status || 'INITIAL_SCREENING');
    setStatusReason('');
    const latestReview = manuscript.reviews?.[0];
    if (latestReview) {
      const hasWeights = Boolean(latestReview.weightsSnapshot);
      const fallback = latestReview.overallScore ?? 80;
      setScores({
        substance: hasWeights ? (latestReview.substanceScore ?? fallback) : fallback,
        structure: latestReview.structureScore ?? fallback,
        originality: latestReview.originalityScore ?? fallback,
        market: latestReview.marketScore ?? fallback,
        readiness: hasWeights ? (latestReview.readinessScore ?? fallback) : fallback,
      });
      setRecommendation(
        (latestReview.recommendation as EditorialRecommendation) ||
          'ACCEPT_PUSTAKA',
      );
    } else {
      setScores({
        substance: 82,
        structure: 80,
        originality: 84,
        market: 78,
        readiness: 76,
      });
      setRecommendation('ACCEPT_PUSTAKA');
    }
    const baseScore =
      manuscript.editorialScore ??
      latestReview?.overallScore ??
      80;
    setDecisionScore(String(baseScore));
    setDecisionGrade(
      (manuscript.grade as EditorialGrade) ||
        suggestGradeFromScore(Number(baseScore), thresholds),
    );
    setDecisionReason('');
    setOverrideReason('');
    setAuthorFacingNote('');
    setInternalDecisionNote('');
    setStartContractProcess(false);
    setReviewNotes('');
    setNoteContent('');
    setTransferReason('');
    setTransferDoc('');
  }, [manuscript?.id, initialTab]);

  const weightedScore = useMemo(
    () => calculateWeightedEditorialScore(scores),
    [scores],
  );
  const suggestedFromReview = useMemo(
    () => suggestGradeFromScore(weightedScore, thresholds),
    [weightedScore, thresholds],
  );
  const suggestedFromDecisionScore = useMemo(
    () => suggestGradeFromScore(Number(decisionScore || 0), thresholds),
    [decisionScore, thresholds],
  );
  const isGradeOverride =
    suggestedFromDecisionScore !== decisionGrade;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-editorial'] });
    queryClient.invalidateQueries({ queryKey: ['admin-submissions'] });
    queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
  };

  const statusMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(
        `/api/admin/editorial/manuscripts/${manuscript.id}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            toStatus: nextStatus,
            reason: statusReason,
            notifyAuthor: notifyAuthorOnStatus,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui status.');
      return data;
    },
    onSuccess: () => {
      toast.success('Status naskah diperbarui dan tercatat di jejak audit.');
      setStatusReason('');
      invalidate();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const reviewMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(
        `/api/admin/editorial/manuscripts/${manuscript.id}/reviews`,
        {
          method: 'POST',
          body: JSON.stringify({
            substanceScore: scores.substance,
            structureScore: scores.structure,
            originalityScore: scores.originality,
            marketScore: scores.market,
            readinessScore: scores.readiness,
            recommendation,
            reviewNotes,
            shareNoteWithAuthor: shareReviewWithAuthor,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan penilaian.');
      return data;
    },
    onSuccess: (data) => {
      toast.success(
        `Penilaian 5 aspek tersimpan (Skor ${data.weightedScore}, saran Grade ${data.suggestedGrade}).`,
      );
      setReviewNotes('');
      setDecisionScore(String(Math.round(data.weightedScore)));
      setDecisionGrade(data.suggestedGrade);
      invalidate();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const noteMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(
        `/api/admin/editorial/manuscripts/${manuscript.id}/notes`,
        {
          method: 'POST',
          body: JSON.stringify({
            visibility: noteVisibility,
            content: noteContent,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan catatan.');
      return data;
    },
    onSuccess: () => {
      toast.success('Catatan editorial berhasil disimpan.');
      setNoteContent('');
      invalidate();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const decisionMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(
        `/api/admin/editorial/manuscripts/${manuscript.id}/decisions`,
        {
          method: 'POST',
          body: JSON.stringify({
            grade: decisionGrade,
            finalScore: Number(decisionScore),
            decisionReason,
            overrideReason: isGradeOverride ? overrideReason : null,
            authorFacingNote: authorFacingNote || null,
            internalNote: internalDecisionNote || null,
            startContractProcess:
              decisionGrade === 'A' ? startContractProcess : false,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan keputusan.');
      return data;
    },
    onSuccess: () => {
      toast.success(
        `Keputusan Grade ${decisionGrade} tersimpan dalam jejak audit editorial.`,
      );
      setDecisionReason('');
      setOverrideReason('');
      setAuthorFacingNote('');
      setInternalDecisionNote('');
      invalidate();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const transferRequestMutation = useMutation({
    mutationFn: async () => {
      const toImprint =
        (manuscript.currentImprint || 'PUSTAKA') === 'PUSTAKA'
          ? 'KARYA'
          : 'PUSTAKA';
      const res = await authFetch(
        `/api/admin/editorial/manuscripts/${manuscript.id}/imprint-transfer`,
        {
          method: 'POST',
          body: JSON.stringify({
            toImprint,
            reason: transferReason,
            documentationNote: transferDoc,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengajukan perpindahan.');
      return data;
    },
    onSuccess: () => {
      toast.success('Permintaan perpindahan imprint tercatat untuk persetujuan.');
      setTransferReason('');
      setTransferDoc('');
      invalidate();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const transferDecisionMutation = useMutation({
    mutationFn: async ({
      transferId,
      decision,
    }: {
      transferId: string;
      decision: 'APPROVED' | 'REJECTED';
    }) => {
      const res = await authFetch(
        `/api/admin/editorial/imprint-transfers/${transferId}/decide`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            decision,
            decisionNote: transferDecisionNote[transferId] || '',
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memproses keputusan imprint.');
      return data;
    },
    onSuccess: (_d, vars) => {
      toast.success(
        vars.decision === 'APPROVED'
          ? 'Perpindahan imprint disetujui dan didokumentasikan.'
          : 'Permintaan perpindahan imprint ditolak.',
      );
      invalidate();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (!manuscript) return null;

  const statusMeta = getEditorialStatusMeta(manuscript.status);
  const currentImprint = manuscript.currentImprint || 'PUSTAKA';
  const targetImprint = currentImprint === 'PUSTAKA' ? 'KARYA' : 'PUSTAKA';

  const tabs: Array<{ id: WorkspaceTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Ringkasan & Berkas', icon: <FileText className="h-3.5 w-3.5" /> },
    { id: 'scoring', label: 'Penilaian 5 Aspek', icon: <Scale className="h-3.5 w-3.5" /> },
    { id: 'notes', label: 'Catatan Terpisah', icon: <MessageSquare className="h-3.5 w-3.5" /> },
    { id: 'decision', label: 'Keputusan & Imprint', icon: <ShieldCheck className="h-3.5 w-3.5" /> },
    { id: 'audit', label: `Jejak Audit (${manuscript.auditLogs?.length || 0})`, icon: <History className="h-3.5 w-3.5" /> },
  ];

  const handleDownload = (url: string, name: string) => {
    downloadAuthorFile(url, name).catch((err) =>
      toast.error(err instanceof Error ? err.message : 'Gagal mengunduh berkas.'),
    );
  };

  return (
    <Dialog open={Boolean(manuscript)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-0 gap-0">
        <div className="sticky top-0 z-10 bg-[#FFFFFF] border-b border-[#D8D2C8] px-6 pt-5 pb-4 space-y-3">
          <DialogHeader>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C5855]">
              <span className="font-mono font-semibold text-[#141414]">
                {manuscript.code}
              </span>
              <span>·</span>
              <span>Imprint: {currentImprint === 'PUSTAKA' ? 'Limena Pustaka' : 'Limena Karya'}</span>
              <span>·</span>
              <span>Siklus Review #{manuscript.reviewCycle || 1}</span>
              <span>·</span>
              <StatusBadge
                status={manuscript.status}
                label={statusMeta.label}
                tone={statusMeta.tone}
              />
            </div>
            <DialogTitle className="font-editorial text-2xl font-normal text-[#141414] pr-8">
              {manuscript.title}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5C5855]">
              {manuscript.authorName} ({manuscript.authorEmail}) · {manuscript.genre} ·{' '}
              {Number(manuscript.wordCount || 0).toLocaleString('id-ID')} kata
              {manuscript.grade ? ` · Grade ${manuscript.grade}` : ''}
              {manuscript.editorialScore !== null ? ` · Skor ${manuscript.editorialScore}` : ''}
            </DialogDescription>
          </DialogHeader>

          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  tab === t.id
                    ? 'bg-[#141414] text-white'
                    : 'bg-[#E8E3DA] text-[#141414] hover:bg-[#D8D2C8]'
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 space-y-6 bg-[#F7F5F0]">
          {/* TAB 1: OVERVIEW & FILES */}
          {tab === 'overview' && (
            <div className="space-y-5">
              <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-4">
                <h4 className="text-sm font-semibold text-[#141414]">
                  Sinopsis & Informasi Naskah
                </h4>
                {manuscript.subtitle && (
                  <p className="text-xs text-[#5C5855]">
                    Subjudul: <span className="text-[#141414]">{manuscript.subtitle}</span>
                  </p>
                )}
                <p className="text-sm text-[#141414] leading-relaxed whitespace-pre-line">
                  {manuscript.synopsis}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#D8D2C8] text-xs">
                  <div>
                    <p className="text-[#5C5855]">Target Pembaca</p>
                    <p className="text-[#141414] font-medium">
                      {manuscript.targetAudience || 'Belum diisi penulis'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#5C5855]">Rekomendasi Terbaru</p>
                    <p className="text-[#141414] font-medium">
                      {getRecommendationLabel(manuscript.latestRecommendation)}
                    </p>
                  </div>
                </div>
                {manuscript.writingHistory && (
                  <div className="pt-3 border-t border-[#D8D2C8] text-xs">
                    <p className="text-[#5C5855] mb-1">Riwayat Kepenulisan</p>
                    <p className="text-[#141414]">{manuscript.writingHistory}</p>
                  </div>
                )}
              </div>

              <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-3">
                <h4 className="text-sm font-semibold text-[#141414]">
                  Unduh Berkas Sesuai Hak Akses
                </h4>
                <div className="flex flex-wrap gap-2">
                  {manuscript.manuscriptFile && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleDownload(
                          manuscript.manuscriptFile.url,
                          manuscript.manuscriptFile.originalName,
                        )
                      }
                    >
                      <Download className="h-3.5 w-3.5" />
                      File Naskah ({manuscript.manuscriptFile.originalName})
                    </Button>
                  )}
                  {manuscript.proposalFile && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleDownload(
                          manuscript.proposalFile.url,
                          manuscript.proposalFile.originalName,
                        )
                      }
                    >
                      <Download className="h-3.5 w-3.5" />
                      Proposal ({manuscript.proposalFile.originalName})
                    </Button>
                  )}
                  {manuscript.referenceFile && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleDownload(
                          manuscript.referenceFile.url,
                          manuscript.referenceFile.originalName,
                        )
                      }
                    >
                      <Download className="h-3.5 w-3.5" />
                      Referensi ({manuscript.referenceFile.originalName})
                    </Button>
                  )}
                  {!manuscript.manuscriptFile &&
                    !manuscript.proposalFile &&
                    !manuscript.referenceFile && (
                      <p className="text-xs text-[#5C5855]">
                        Belum ada lampiran dokumen pada pengajuan ini.
                      </p>
                    )}
                </div>
              </div>

              <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-3">
                <h4 className="text-sm font-semibold text-[#141414]">
                  Riwayat Versi Naskah ({manuscript.versions?.length || 0})
                </h4>
                {(manuscript.versions?.length || 0) === 0 ? (
                  <p className="text-xs text-[#5C5855]">
                    Hanya terdapat draf awal tanpa catatan versi tambahan.
                  </p>
                ) : (
                  <div className="divide-y divide-[#D8D2C8]">
                    {manuscript.versions.map((v: any) => (
                      <div
                        key={v.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5">
                          <p className="font-semibold text-[#141414]">
                            Versi {v.versionNumber} ·{' '}
                            <span className="font-normal text-[#5C5855]">
                              {formatDateTime(v.createdAt)} ·{' '}
                              {Number(v.wordCount || 0).toLocaleString('id-ID')} kata
                            </span>
                          </p>
                          {v.changeSummary && (
                            <p className="text-[#5C5855]">{v.changeSummary}</p>
                          )}
                          {v.authorResponse && (
                            <p className="text-[#6B1D2A]">
                              Tanggapan penulis: {v.authorResponse}
                            </p>
                          )}
                        </div>
                        {v.file && (
                          <button
                            type="button"
                            onClick={() =>
                              handleDownload(v.file.url, v.file.originalName)
                            }
                            className="inline-flex items-center gap-1 text-[#6B1D2A] hover:underline shrink-0 cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Unduh v{v.versionNumber}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {canEvaluate && (
                <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-3">
                  <h4 className="text-sm font-semibold text-[#141414]">
                    Perbarui Status Alur (10 Tahap)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <Label>Status Tujuan</Label>
                      <SelectInput
                        value={nextStatus}
                        onChange={(e) => setNextStatus(e.target.value)}
                      >
                        {EDITORIAL_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {getEditorialStatusMeta(st).label}
                          </option>
                        ))}
                      </SelectInput>
                    </div>
                    <div>
                      <Label>Alasan Perubahan Status</Label>
                      <Input
                        placeholder="Wajib diisi untuk jejak audit..."
                        value={statusReason}
                        onChange={(e) => setStatusReason(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs text-[#5C5855] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notifyAuthorOnStatus}
                        onChange={(e) =>
                          setNotifyAuthorOnStatus(e.target.checked)
                        }
                      />
                      Kirim notifikasi ke Portal Penulis
                    </label>
                    <Button
                      size="sm"
                      variant="default"
                      disabled={
                        statusMutation.isPending || statusReason.trim().length < 5
                      }
                      onClick={() => statusMutation.mutate()}
                    >
                      Simpan Status
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: 5-ASPECT WEIGHTED SCORING */}
          {tab === 'scoring' && (
            <div className="space-y-5">
              <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#D8D2C8]">
                  <div>
                    <h4 className="text-sm font-semibold text-[#141414]">
                      Formulir Penilaian 5 Aspek (Siklus #{manuscript.reviewCycle || 1})
                    </h4>
                    <p className="text-xs text-[#5C5855]">
                      Nilai akhir dihitung otomatis sesuai bobot resmi editorial LIMENA.
                    </p>
                  </div>
                  <div className="text-left sm:text-right font-mono tabular-nums">
                    <p className="text-2xl font-semibold text-[#141414]">
                      {weightedScore.toFixed(1)}
                      <span className="text-xs text-[#5C5855] font-normal"> / 100</span>
                    </p>
                    <p className="text-xs text-[#6B1D2A]">
                      Saran Otomatis: Grade {suggestedFromReview}
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  {EDITORIAL_ASPECT_META.map((aspect) => {
                    const value = scores[aspect.key];
                    const contribution = (value * aspect.weightPct) / 100;
                    return (
                      <div key={aspect.key} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div>
                            <span className="font-semibold text-[#141414]">
                              {aspect.label}
                            </span>{' '}
                            <span className="font-mono text-[#6B1D2A]">
                              ({aspect.weightPct}%)
                            </span>
                            <p className="text-[11px] text-[#5C5855]">
                              {aspect.description}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-[11px] text-[#5C5855] tabular-nums">
                              +{contribution.toFixed(1)}
                            </span>
                            <Input
                              type="number"
                              min={0}
                              max={100}
                              disabled={!canEvaluate}
                              aria-label={aspect.label}
                              value={value}
                              onChange={(e) =>
                                setScores((prev) => ({
                                  ...prev,
                                  [aspect.key]: Math.max(
                                    0,
                                    Math.min(100, Number(e.target.value || 0)),
                                  ),
                                }))
                              }
                              className="w-20 h-8 text-center font-mono tabular-nums"
                            />
                          </div>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          disabled={!canEvaluate}
                          value={value}
                          onChange={(e) =>
                            setScores((prev) => ({
                              ...prev,
                              [aspect.key]: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-[#6B1D2A] cursor-pointer"
                        />
                      </div>
                    );
                  })}
                </div>

                {canEvaluate && (
                  <div className="pt-3 border-t border-[#D8D2C8] space-y-3">
                    <div>
                      <Label>Rekomendasi Editor</Label>
                      <SelectInput
                        value={recommendation}
                        onChange={(e) =>
                          setRecommendation(
                            e.target.value as EditorialRecommendation,
                          )
                        }
                      >
                        <option value="ACCEPT_PUSTAKA">
                          Rekomendasi Limena Pustaka (Grade A)
                        </option>
                        <option value="OFFER_KARYA">
                          Rekomendasi Penawaran Limena Karya (Grade B)
                        </option>
                        <option value="REQUEST_REVISION">
                          Rekomendasi Revisi Penulis (Grade C)
                        </option>
                        <option value="REJECT">Rekomendasi Tolak (Grade D)</option>
                      </SelectInput>
                    </div>
                    <div>
                      <Label>Catatan Evaluasi Editor</Label>
                      <Textarea
                        rows={3}
                        placeholder="Ulas kekuatan gagasan, struktur bab, orisinalitas, dan rekomendasi tindak lanjut..."
                        value={reviewNotes}
                        onChange={(e) => setReviewNotes(e.target.value)}
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-[#5C5855] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={shareReviewWithAuthor}
                        onChange={(e) =>
                          setShareReviewWithAuthor(e.target.checked)
                        }
                      />
                      Salin juga catatan ini ke aliran <strong>Catatan untuk Penulis</strong>
                    </label>
                    <Button
                      variant="default"
                      className="w-full"
                      disabled={
                        reviewMutation.isPending || reviewNotes.trim().length < 5
                      }
                      onClick={() => reviewMutation.mutate()}
                    >
                      Simpan Penilaian 5 Aspek (Skor {weightedScore.toFixed(1)})
                    </Button>
                  </div>
                )}
              </div>

              {/* Historical Reviews */}
              <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-3">
                <h4 className="text-sm font-semibold text-[#141414]">
                  Riwayat Penilaian ({manuscript.reviews?.length || 0})
                </h4>
                {(manuscript.reviews?.length || 0) === 0 ? (
                  <p className="text-xs text-[#5C5855]">
                    Belum ada penilaian tercatat untuk naskah ini.
                  </p>
                ) : (
                  <div className="divide-y divide-[#D8D2C8]">
                    {manuscript.reviews.map((rev: any) => (
                      <div key={rev.id} className="py-3 space-y-1.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-[#141414]">
                            {rev.reviewerName}{' '}
                            <span className="font-normal text-[#5C5855]">
                              · Siklus #{rev.reviewCycle || 1} · {formatDateTime(rev.createdAt)}
                            </span>
                          </p>
                          <span className="font-mono font-semibold text-[#6B1D2A] tabular-nums">
                            Skor {rev.weightedScoreDecimal || rev.overallScore}/100
                          </span>
                        </div>
                        <p className="font-mono text-[11px] text-[#5C5855] tabular-nums">
                          {rev.weightsSnapshot
                            ? `Substansi ${rev.substanceScore} · Struktur ${rev.structureScore} · Orisinalitas ${rev.originalityScore} · Pasar ${rev.marketScore} · Kesiapan ${rev.readinessScore}`
                            : `Struktur ${rev.structureScore} · Orisinalitas ${rev.originalityScore} · Pasar ${rev.marketScore} (ulasan pra-bobot)`}
                        </p>
                        {rev.recommendation && (
                          <p className="text-[11px] text-[#6B1D2A] font-medium">
                            {getRecommendationLabel(rev.recommendation)}
                          </p>
                        )}
                        <p className="text-[#141414] leading-relaxed">{rev.reviewNotes}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: STRICTLY SEPARATED NOTES */}
          {tab === 'notes' && (
            <div className="space-y-5">
              {canEvaluate && (
                <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-4">
                  <h4 className="text-sm font-semibold text-[#141414]">
                    Tambah Catatan Terpisah
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(['INTERNAL_EDITOR', 'AUTHOR_FACING', 'ADMIN_ONLY'] as const).map(
                      (vis) => {
                        const meta = getNoteVisibilityMeta(vis);
                        const locked = vis === 'ADMIN_ONLY' && !isAdmin;
                        return (
                          <button
                            key={vis}
                            type="button"
                            disabled={locked}
                            onClick={() => setNoteVisibility(vis)}
                            className={`rounded-none border p-3 text-left transition-colors ${
                              locked
                                ? 'opacity-50 cursor-not-allowed border-[#D8D2C8] bg-[#F7F5F0]'
                                : noteVisibility === vis
                                  ? 'border-[#141414] bg-[#141414]/5 cursor-pointer'
                                  : 'border-[#D8D2C8] hover:bg-[#F7F5F0] cursor-pointer'
                            }`}
                          >
                            <p className="text-xs font-semibold text-[#141414] flex items-center gap-1">
                              {vis !== 'AUTHOR_FACING' && <Lock className="h-3 w-3" />}
                              {meta.label}
                            </p>
                            <p className="text-[11px] text-[#5C5855] mt-0.5">
                              {meta.description}
                            </p>
                          </button>
                        );
                      },
                    )}
                  </div>
                  <Textarea
                    rows={3}
                    placeholder={
                      noteVisibility === 'AUTHOR_FACING'
                        ? 'Pesan konstruktif yang AKAN dibaca penulis di Portal Penulis...'
                        : noteVisibility === 'ADMIN_ONLY'
                          ? 'Catatan rahasia khusus administrator (tidak tampil ke penulis)...'
                          : 'Catatan internal dewan editor (tidak tampil ke penulis)...'
                    }
                    value={noteContent}
                    onChange={(e) => setNoteContent(e.target.value)}
                  />
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      variant="default"
                      disabled={noteMutation.isPending || noteContent.trim().length < 3}
                      onClick={() => noteMutation.mutate()}
                    >
                      Simpan Catatan
                    </Button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4">
                {(['AUTHOR_FACING', 'INTERNAL_EDITOR', 'ADMIN_ONLY'] as const).map(
                  (vis) => {
                    if (vis === 'ADMIN_ONLY' && !isAdmin) return null;
                    const meta = getNoteVisibilityMeta(vis);
                    const items = (manuscript.notes || []).filter(
                      (n: any) => n.visibility === vis,
                    );
                    return (
                      <div
                        key={vis}
                        className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h5 className="text-sm font-semibold text-[#141414] flex items-center gap-1.5">
                            {vis !== 'AUTHOR_FACING' && (
                              <Lock className="h-3.5 w-3.5 text-[#5C5855]" />
                            )}
                            {meta.label} ({items.length})
                          </h5>
                          <StatusBadge
                            status={vis}
                            label={meta.label}
                            tone={meta.tone}
                          />
                        </div>
                        {items.length === 0 ? (
                          <p className="text-xs text-[#5C5855]">
                            Belum ada catatan pada kategori ini.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {items.map((n: any) => (
                              <div
                                key={n.id}
                                className="rounded-none bg-[#F7F5F0] border border-[#D8D2C8] p-3 text-xs space-y-1"
                              >
                                <p className="text-[#141414] leading-relaxed">
                                  {n.content}
                                </p>
                                <p className="text-[11px] text-[#5C5855]">
                                  {n.authorName} ({n.authorRole}) · Siklus #{n.reviewCycle || 1} · {formatDateTime(n.createdAt)}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  },
                )}
              </div>
            </div>
          )}

          {/* TAB 4: DECISION & IMPRINT TRANSFER */}
          {tab === 'decision' && (
            <div className="space-y-5">
              {canEvaluate && (
                <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#D8D2C8]">
                    <div>
                      <h4 className="text-sm font-semibold text-[#141414]">
                        Penetapan Keputusan Akhir Editorial
                      </h4>
                      <p className="text-xs text-[#5C5855]">
                        Keputusan akhir berada pada editor berwenang. Ambang saat ini: A ≥ {thresholds.minA}, B ≥ {thresholds.minB}, C ≥ {thresholds.minC}.
                      </p>
                    </div>
                    <StatusBadge
                      status={`SUGGEST_${suggestedFromDecisionScore}`}
                      label={`Saran Skor: Grade ${suggestedFromDecisionScore}`}
                      tone="pustaka"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label>Grade Keputusan</Label>
                      <SelectInput
                        value={decisionGrade}
                        onChange={(e) =>
                          setDecisionGrade(e.target.value as EditorialGrade)
                        }
                      >
                        <option value="A">Grade A · Limena Pustaka</option>
                        <option value="B">Grade B · Tawarkan Limena Karya</option>
                        <option value="C">Grade C · Minta Revisi</option>
                        <option value="D">Grade D · Ditolak</option>
                      </SelectInput>
                    </div>
                    <div>
                      <Label>Skor Akhir (0–100)</Label>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        value={decisionScore}
                        onChange={(e) => setDecisionScore(e.target.value)}
                        className="font-mono tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="rounded-none border border-[#D8D2C8] bg-[#F7F5F0] p-3 text-xs text-[#141414] leading-relaxed">
                    <strong>{getGradeDecisionMeta(decisionGrade).label}:</strong>{' '}
                    {getGradeDecisionMeta(decisionGrade).description}
                  </div>

                  {decisionGrade === 'B' && (
                    <div className="rounded-none border border-[#4A121C]/60 bg-[#4A121C]/10 p-3 text-xs text-[#141414] leading-relaxed">
                      <strong>Aturan Wajib Grade B:</strong> Naskah TIDAK otomatis berubah menjadi pelanggan berbayar Limena Karya. Status akan berubah menjadi <em>Offered Limena Karya</em> dan menunggu persetujuan terpisah dari penulis.
                    </div>
                  )}

                  <div>
                    <Label>Alasan Keputusan (Tercatat di Jejak Audit)</Label>
                    <Textarea
                      rows={2}
                      placeholder="Ringkasan dasar keputusan editorial..."
                      value={decisionReason}
                      onChange={(e) => setDecisionReason(e.target.value)}
                    />
                  </div>

                  {isGradeOverride && (
                    <div>
                      <Label>
                        Alasan Penyesuaian dari Saran Otomatis (Wajib karena Grade {decisionGrade} ≠ {suggestedFromDecisionScore})
                      </Label>
                      <Textarea
                        rows={2}
                        placeholder="Jelaskan pertimbangan editorial untuk menyesuaikan grade..."
                        value={overrideReason}
                        onChange={(e) => setOverrideReason(e.target.value)}
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label>Catatan untuk Penulis (Opsional, Tampil ke Penulis)</Label>
                      <Textarea
                        rows={3}
                        placeholder="Pesan yang akan ditampilkan di Portal Penulis..."
                        value={authorFacingNote}
                        onChange={(e) => setAuthorFacingNote(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label>Catatan Internal Editor (Opsional, Rahasia)</Label>
                      <Textarea
                        rows={3}
                        placeholder="Hanya terlihat oleh editor dan administrator..."
                        value={internalDecisionNote}
                        onChange={(e) => setInternalDecisionNote(e.target.value)}
                      />
                    </div>
                  </div>

                  {decisionGrade === 'A' && (
                    <label className="flex items-center gap-2 text-xs text-[#141414] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={startContractProcess}
                        onChange={(e) =>
                          setStartContractProcess(e.target.checked)
                        }
                      />
                      Mulai proses kontrak & proyek produksi Limena Pustaka sekaligus
                    </label>
                  )}

                  <Button
                    variant="default"
                    className="w-full"
                    disabled={
                      decisionMutation.isPending ||
                      decisionReason.trim().length < 5 ||
                      (isGradeOverride && overrideReason.trim().length < 8)
                    }
                    onClick={() => decisionMutation.mutate()}
                  >
                    Tetapkan Keputusan Grade {decisionGrade}
                  </Button>
                </div>
              )}

              {/* Imprint Transfer Section */}
              <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-4">
                <div className="flex items-center gap-2 text-[#141414]">
                  <ArrowRightLeft className="h-4 w-4 text-[#6B1D2A]" />
                  <h4 className="text-sm font-semibold">
                    Perpindahan Imprint ({currentImprint} → {targetImprint})
                  </h4>
                </div>
                <p className="text-xs text-[#5C5855]">
                  Perubahan imprint wajib memiliki persetujuan administrator dan dokumentasi tertulis.
                </p>

                {canEvaluate && (
                  <div className="space-y-3 pt-2 border-t border-[#D8D2C8]">
                    <div>
                      <Label>Alasan Perpindahan (min. 10 karakter)</Label>
                      <Input
                        placeholder={`Alasan mengajukan perpindahan ke ${targetImprint}...`}
                        value={transferReason}
                        onChange={(e) => setTransferReason(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label>Dokumentasi Tertulis / Nomor Berita Acara (min. 15 karakter)</Label>
                      <Textarea
                        rows={2}
                        placeholder="Referensi rapat redaksi, surat persetujuan penulis, atau bukti kelayakan..."
                        value={transferDoc}
                        onChange={(e) => setTransferDoc(e.target.value)}
                      />
                    </div>
                    <Button
                      size="sm"
                      variant="default"
                      disabled={
                        transferRequestMutation.isPending ||
                        transferReason.trim().length < 10 ||
                        transferDoc.trim().length < 15
                      }
                      onClick={() => transferRequestMutation.mutate()}
                    >
                      Ajukan Perpindahan ke {targetImprint}
                    </Button>
                  </div>
                )}

                {(manuscript.imprintTransfers?.length || 0) > 0 && (
                  <div className="divide-y divide-[#D8D2C8] pt-2">
                    {manuscript.imprintTransfers.map((tr: any) => (
                      <div key={tr.id} className="py-3 space-y-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-[#141414]">
                            {tr.fromImprint} → {tr.toImprint}
                          </p>
                          <StatusBadge
                            status={tr.status}
                            label={
                              tr.status === 'APPROVED'
                                ? 'Disetujui'
                                : tr.status === 'REJECTED'
                                  ? 'Ditolak'
                                  : 'Menunggu Persetujuan'
                            }
                            tone={
                              tr.status === 'APPROVED'
                                ? 'karya'
                                : tr.status === 'REJECTED'
                                  ? 'coral'
                                  : 'gold'
                            }
                          />
                        </div>
                        <p className="text-[#141414]">Alasan: {tr.reason}</p>
                        <p className="text-[#5C5855]">
                          Dokumentasi: {tr.documentationNote}
                        </p>
                        <p className="text-[11px] text-[#5C5855]">
                          Diajukan {tr.requestedByName} · {formatDateTime(tr.createdAt)}
                        </p>
                        {tr.decisionNote && (
                          <p className="text-[11px] text-[#141414]">
                            Catatan keputusan ({tr.approvedByName}): {tr.decisionNote}
                          </p>
                        )}
                        {tr.status === 'PENDING_APPROVAL' && canManageSettings && (
                          <div className="pt-2 space-y-2">
                            <Input
                              placeholder="Tulis dokumentasi keputusan persetujuan/penolakan (min. 10 karakter)..."
                              value={transferDecisionNote[tr.id] || ''}
                              onChange={(e) =>
                                setTransferDecisionNote((prev) => ({
                                  ...prev,
                                  [tr.id]: e.target.value,
                                }))
                              }
                            />
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="default"
                                disabled={
                                  transferDecisionMutation.isPending ||
                                  (transferDecisionNote[tr.id] || '').trim().length < 10
                                }
                                onClick={() =>
                                  transferDecisionMutation.mutate({
                                    transferId: tr.id,
                                    decision: 'APPROVED',
                                  })
                                }
                              >
                                <Check className="h-3.5 w-3.5" />
                                Setujui Perpindahan
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={
                                  transferDecisionMutation.isPending ||
                                  (transferDecisionNote[tr.id] || '').trim().length < 10
                                }
                                onClick={() =>
                                  transferDecisionMutation.mutate({
                                    transferId: tr.id,
                                    decision: 'REJECTED',
                                  })
                                }
                              >
                                <X className="h-3.5 w-3.5" />
                                Tolak
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: IMMUTABLE AUDIT TRAIL */}
          {tab === 'audit' && (
            <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-5 space-y-4">
              <div>
                <h4 className="text-sm font-semibold text-[#141414]">
                  Jejak Audit Editorial (Tidak Dapat Diubah)
                </h4>
                <p className="text-xs text-[#5C5855]">
                  Mencatat siapa yang meninjau, waktu peninjauan, perubahan nilai, grade, status, dan alasan keputusan.
                </p>
              </div>
              {(manuscript.auditLogs?.length || 0) === 0 ? (
                <p className="text-xs text-[#5C5855]">
                  Belum ada log audit editorial tercatat untuk naskah ini.
                </p>
              ) : (
                <ol className="space-y-3 border-l-2 border-[#D8D2C8] pl-4 ml-1">
                  {manuscript.auditLogs.map((log: any) => (
                    <li key={log.id} className="space-y-1 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-[#141414]">
                          {log.action}{' '}
                          <span className="font-normal text-[#5C5855]">
                            · {log.actorName} ({log.actorRole})
                          </span>
                        </p>
                        <span className="font-mono text-[11px] text-[#5C5855]">
                          {formatDateTime(log.createdAt)}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-[#6B1D2A] tabular-nums">
                        {log.previousStatus || log.newStatus
                          ? `Status: ${log.previousStatus || '-'} → ${log.newStatus || '-'}`
                          : ''}
                        {log.previousGrade || log.newGrade
                          ? ` · Grade: ${log.previousGrade || '-'} → ${log.newGrade || '-'}`
                          : ''}
                        {log.previousScore !== null || log.newScore !== null
                          ? ` · Skor: ${log.previousScore ?? '-'} → ${log.newScore ?? '-'}`
                          : ''}
                      </p>
                      <p className="text-[#141414] leading-relaxed">{log.reason}</p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
