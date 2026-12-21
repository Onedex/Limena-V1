import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Download,
  FileText,
  MessageSquare,
  RotateCcw,
  Send,
  Upload,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { getDeliverableStatusMeta } from '../../lib/customerPortalDomain';
import {
  downloadSecureFile,
  uploadSecureProjectFile,
} from '../../lib/secureFileUpload';
import { Button } from '../ui/button';
import { Input, Label, SelectInput, Textarea } from '../ui/primitives';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { ErrorState, LoadingState } from '../StateViews';
import { StatusBadge } from '../ds';
import { ProjectProgressTimeline } from './ProjectProgressTimeline';

export function CustomerProjectDetailPanel({
  projectId,
  onBack,
  onChanged,
}: {
  projectId: string;
  onBack: () => void;
  onChanged?: () => void;
}) {
  const queryClient = useQueryClient();

  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<'BRIEF' | 'REFERENCE' | 'REVISION' | 'DRAFT' | 'OTHER'>('BRIEF');
  const [docNotes, setDocNotes] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const [msgType, setMsgType] = useState<'BRIEF' | 'COMMENT' | 'REVISION'>('COMMENT');
  const [msgBody, setMsgBody] = useState('');

  const [revTarget, setRevTarget] = useState<any | null>(null);
  const [revFeedback, setRevFeedback] = useState('');

  const [approveProjectOpen, setApproveProjectOpen] = useState(false);
  const [approveNote, setApproveNote] = useState('');

  const detailQuery = useQuery({
    queryKey: ['customer-project-detail', projectId],
    queryFn: async () => {
      const res = await authFetch(`/api/customer/projects/${projectId}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memuat detail proyek.');
      return data;
    },
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['customer-project-detail', projectId] });
    queryClient.invalidateQueries({ queryKey: ['customer-projects'] });
    queryClient.invalidateQueries({ queryKey: ['customer-deliverables'] });
    queryClient.invalidateQueries({ queryKey: ['customer-dashboard'] });
    onChanged?.();
  };

  const handleUploadDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingDoc(true);
    try {
      const uploaded = await uploadSecureProjectFile({
        file,
        entityType: 'PROJECT_DOCUMENT',
      });
      const res = await authFetch(`/api/customer/projects/${projectId}/documents`, {
        method: 'POST',
        body: JSON.stringify({
          fileAssetId: uploaded.id,
          category: docCategory,
          title: docTitle.trim() || uploaded.originalName,
          notes: docNotes.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menautkan dokumen.');
      toast.success(`Dokumen "${uploaded.originalName}" tersimpan dengan aman.`);
      setDocTitle('');
      setDocNotes('');
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengunggah dokumen.');
    } finally {
      setUploadingDoc(false);
    }
  };

  const sendMessageMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(`/api/customer/projects/${projectId}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          messageType: msgType,
          body: msgBody,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim pesan.');
      return data;
    },
    onSuccess: () => {
      toast.success(
        msgType === 'BRIEF'
          ? 'Brief proyek diperbarui.'
          : msgType === 'REVISION'
            ? 'Catatan revisi terkirim ke tim Limena Karya.'
            : 'Komentar terkirim.',
      );
      setMsgBody('');
      refresh();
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
      if (!res.ok) throw new Error(data.error || 'Gagal merespons deliverable.');
      return data;
    },
    onSuccess: (_d, vars) => {
      toast.success(
        vars.decision === 'APPROVE'
          ? 'Hasil pekerjaan disetujui.'
          : 'Permintaan revisi sesuai kontrak telah dikirim.',
      );
      setRevTarget(null);
      setRevFeedback('');
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const approveFinalMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(`/api/customer/projects/${projectId}/approve-result`, {
        method: 'POST',
        body: JSON.stringify({ note: approveNote }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyetujui hasil akhir.');
      return data;
    },
    onSuccess: () => {
      toast.success('Selamat! Hasil akhir proyek telah disetujui.');
      setApproveProjectOpen(false);
      setApproveNote('');
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleDownload = async (url: string, filename: string) => {
    try {
      await downloadSecureFile(url, filename);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengunduh file.');
    }
  };

  if (detailQuery.isLoading) {
    return <LoadingState label="Memuat detail proyek..." rows={5} />;
  }

  if (detailQuery.isError || !detailQuery.data?.project) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Daftar Proyek
        </Button>
        <ErrorState
          message={
            detailQuery.error instanceof Error
              ? detailQuery.error.message
              : 'Proyek tidak ditemukan.'
          }
          onRetry={() => detailQuery.refetch()}
        />
      </div>
    );
  }

  const { project, documents, messages, deliverables } = detailQuery.data;
  const msgTypeLabels: Record<string, string> = {
    BRIEF: 'Brief Proyek',
    COMMENT: 'Komentar',
    REVISION: 'Revisi',
    APPROVAL: 'Persetujuan',
    SYSTEM: 'Pembaruan Sistem',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Daftar Proyek
        </Button>

        {project.status !== 'COMPLETED' && (
          <Button
            size="sm"
            variant="default"
            onClick={() => setApproveProjectOpen(true)}
          >
            <CheckCircle2 className="h-4 w-4" />
            Setujui Hasil Akhir Proyek
          </Button>
        )}
      </div>

      {/* Project Summary + 7-Stage Timeline */}
      <section className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-[#5C5855]">
              <span className="font-mono font-semibold text-[#141414]">
                {project.code}
              </span>{' '}
              · <span className="text-[#6B1D2A] font-medium">{project.serviceName}</span>
              {project.targetDeadline ? ` · Target ${project.targetDeadline}` : ''}
            </p>
            <h2 className="font-editorial text-3xl font-normal text-[#141414] mt-1">
              {project.title}
            </h2>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <StatusBadge
              status={project.status}
              label={
                project.status === 'COMPLETED'
                  ? 'Selesai & Disetujui'
                  : project.status === 'PENDING_PAYMENT'
                    ? 'Menunggu Pembayaran'
                    : 'Proyek Aktif'
              }
              tone={
                project.status === 'COMPLETED'
                  ? 'karya'
                  : project.status === 'PENDING_PAYMENT'
                    ? 'gold'
                    : 'pustaka'
              }
            />
            <span className="text-[11px] font-mono text-[#5C5855] tabular-nums">
              Kuota revisi: {project.revisionsUsed}/{project.revisionLimit} terpakai
            </span>
          </div>
        </div>

        <ProjectProgressTimeline
          stage={project.progressStage}
          progressPct={project.progressPct}
        />

        {project.briefSummary && (
          <div className="rounded-none border border-[#D8D2C8] bg-[#F7F5F0] p-4 space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5C5855]">
              Brief Aktif
            </p>
            <p className="font-editorial text-sm text-[#141414] whitespace-pre-line">
              {project.briefSummary}
            </p>
          </div>
        )}
      </section>

      {/* Deliverables Section */}
      <section className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-editorial text-xl font-normal text-[#141414]">
              Deliverables &amp; Hasil Pekerjaan
            </h3>
            <p className="text-xs text-[#5C5855]">
              Berkas disimpan secara privat dan hanya dapat diunduh oleh Anda serta staf berwenang.
            </p>
          </div>
          <span className="text-xs font-mono text-[#5C5855] tabular-nums">
            {deliverables.length} berkas
          </span>
        </div>

        {deliverables.length === 0 ? (
          <p className="text-sm text-[#5C5855] rounded-none border border-dashed border-[#D8D2C8] p-6 text-center">
            Tim Limena Karya belum mengunggah hasil pekerjaan pada proyek ini.
          </p>
        ) : (
          <div className="space-y-3">
            {deliverables.map((del: any) => {
              const meta = getDeliverableStatusMeta(del.status);
              return (
                <div
                  key={del.id}
                  className="rounded-none border border-[#D8D2C8] bg-[#F7F5F0] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#141414]">
                        {del.title}{' '}
                        <span className="font-mono text-xs text-[#5C5855]">
                          ({del.versionLabel})
                        </span>
                      </p>
                      {del.description && (
                        <p className="text-xs text-[#5C5855] mt-1">{del.description}</p>
                      )}
                      {del.customerFeedback && (
                        <p className="text-xs text-[#4A121C] bg-[#F7F5F0] border border-[#D8D2C8] rounded-none px-2.5 py-1 mt-2">
                          Catatan Anda: {del.customerFeedback}
                        </p>
                      )}
                    </div>
                    <StatusBadge status={del.status} label={meta.label} tone={meta.tone} />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {del.downloadUrl && del.file && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDownload(del.downloadUrl, del.file.originalName)}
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
                          disabled={project.revisionsUsed >= project.revisionLimit}
                          onClick={() => {
                            setRevTarget(del);
                            setRevFeedback('');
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
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Documents Upload & List */}
        <section className="lg:col-span-5 rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#6B1D2A]" />
            <h3 className="font-editorial text-xl font-normal text-[#141414]">
              Dokumen Proyek
            </h3>
          </div>

          <div className="rounded-none border border-[#D8D2C8] bg-[#F7F5F0] p-4 space-y-3">
            <div>
              <Label htmlFor="doc-title">Judul Dokumen</Label>
              <Input
                id="doc-title"
                placeholder="Mis: Brief Bab 1–3 / Foto Referensi"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="doc-cat">Kategori</Label>
              <SelectInput
                id="doc-cat"
                value={docCategory}
                onChange={(e) => setDocCategory(e.target.value as any)}
              >
                <option value="BRIEF">Brief</option>
                <option value="REFERENCE">Referensi</option>
                <option value="DRAFT">Draf Naskah</option>
                <option value="REVISION">Dokumen Revisi</option>
                <option value="OTHER">Lainnya</option>
              </SelectInput>
            </div>
            <div>
              <Label htmlFor="doc-notes">Catatan Singkat (Opsional)</Label>
              <Input
                id="doc-notes"
                placeholder="Keterangan isi dokumen..."
                value={docNotes}
                onChange={(e) => setDocNotes(e.target.value)}
              />
            </div>
            <label className="inline-flex w-full items-center justify-center gap-2 rounded-none border border-dashed border-[#6B1D2A] bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#6B1D2A] hover:bg-[#6B1D2A]/5 cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              {uploadingDoc ? 'Mengunggah aman...' : 'Pilih & Unggah Dokumen (Maks. 4 MB)'}
              <input
                type="file"
                className="sr-only"
                disabled={uploadingDoc}
                onChange={handleUploadDoc}
              />
            </label>
          </div>

          <div className="space-y-2">
            {documents.length === 0 ? (
              <p className="text-xs text-[#5C5855]">Belum ada dokumen tambahan diunggah.</p>
            ) : (
              documents.map((d: any) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-2 rounded-none border border-[#D8D2C8] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#141414] truncate">{d.title}</p>
                    <p className="text-[11px] text-[#5C5855]">
                      {d.category} · {d.uploadedByRole === 'STAFF' ? 'Limena Karya' : 'Anda'}
                    </p>
                  </div>
                  {d.file && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDownload(d.downloadUrl, d.file.originalName)}
                    >
                      <Download className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* Comments / Brief / Revision Thread */}
        <section className="lg:col-span-7 rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-[#6B1D2A]" />
            <h3 className="font-editorial text-xl font-normal text-[#141414]">
              Brief, Komentar &amp; Catatan Revisi
            </h3>
          </div>

          <div className="rounded-none border border-[#D8D2C8] bg-[#F7F5F0] p-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              {(['COMMENT', 'BRIEF', 'REVISION'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setMsgType(t)}
                  className={`rounded-none border px-3 py-1 text-xs font-medium cursor-pointer transition-colors ${
                    msgType === t
                      ? 'border-[#6B1D2A] bg-[#6B1D2A] text-white'
                      : 'border-[#D8D2C8] bg-[#FFFFFF] text-[#5C5855] hover:border-[#D8D2C8]'
                  }`}
                >
                  {msgTypeLabels[t]}
                </button>
              ))}
            </div>
            <Textarea
              rows={3}
              value={msgBody}
              onChange={(e) => setMsgBody(e.target.value)}
              placeholder={
                msgType === 'BRIEF'
                  ? 'Tuliskan pembaruan brief proyek untuk tim editorial...'
                  : msgType === 'REVISION'
                    ? 'Jelaskan poin revisi yang diperlukan secara terstruktur...'
                    : 'Tuliskan komentar atau pertanyaan untuk tim Limena Karya...'
              }
            />
            <div className="flex justify-end">
              <Button
                size="sm"
                variant="default"
                disabled={msgBody.trim().length < 3 || sendMessageMutation.isPending}
                onClick={() => sendMessageMutation.mutate()}
              >
                <Send className="h-3.5 w-3.5" />
                Kirim {msgTypeLabels[msgType]}
              </Button>
            </div>
          </div>

          <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
            {messages.length === 0 ? (
              <p className="text-xs text-[#5C5855]">Belum ada diskusi atau pembaruan brief.</p>
            ) : (
              messages.map((m: any) => (
                <div
                  key={m.id}
                  className={`rounded-none border p-3 text-xs space-y-1 ${
                    m.authorRole === 'STAFF'
                      ? 'border-[#6B1D2A]/30 bg-[#6B1D2A]/5'
                      : 'border-[#D8D2C8] bg-[#FFFFFF]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#141414]">
                      {m.authorName}{' '}
                      <span className="font-normal text-[#5C5855]">
                        ({m.authorRole === 'STAFF' ? 'Tim Limena Karya' : 'Anda'})
                      </span>
                    </span>
                    <span className="font-mono text-[10px] uppercase text-[#5C5855]">
                      {msgTypeLabels[m.messageType] || m.messageType} ·{' '}
                      {new Date(m.createdAt).toLocaleString('id-ID')}
                    </span>
                  </div>
                  <p className="text-[#141414] leading-relaxed whitespace-pre-line">{m.body}</p>
                  {m.attachment && m.downloadUrl && (
                    <button
                      type="button"
                      onClick={() => handleDownload(m.downloadUrl, m.attachment.originalName)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B1D2A] hover:underline cursor-pointer pt-1"
                    >
                      <Download className="h-3 w-3" />
                      {m.attachment.originalName}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Deliverable Revision Dialog */}
      <Dialog open={Boolean(revTarget)} onOpenChange={(o) => !o && setRevTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajukan Revisi: {revTarget?.title}</DialogTitle>
            <DialogDescription>
              Kuota revisi sesuai kontrak tersisa{' '}
              <strong>{Math.max(0, project.revisionLimit - project.revisionsUsed)}</strong>{' '}
              putaran. Jelaskan revisi secara spesifik agar tim cepat menindaklanjuti.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Textarea
              rows={4}
              value={revFeedback}
              onChange={(e) => setRevFeedback(e.target.value)}
              placeholder="Tuliskan bagian/halaman dan perubahan yang diminta..."
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRevTarget(null)}>
                Batal
              </Button>
              <Button
                variant="default"
                disabled={
                  revFeedback.trim().length < 5 || respondDeliverableMutation.isPending
                }
                onClick={() =>
                  revTarget &&
                  respondDeliverableMutation.mutate({
                    deliverableId: revTarget.id,
                    decision: 'REQUEST_REVISION',
                    feedback: revFeedback,
                  })
                }
              >
                Kirim Permintaan Revisi
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Final Project Approval Dialog */}
      <Dialog open={approveProjectOpen} onOpenChange={setApproveProjectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Setujui Hasil Akhir Proyek</DialogTitle>
            <DialogDescription>
              Dengan menyetujui hasil akhir, tahap pekerjaan akan ditutup sebagai{' '}
              <strong>Penyerahan hasil (100%)</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="final-approve-note">Catatan Penutup / Testimoni (Opsional)</Label>
              <Textarea
                id="final-approve-note"
                rows={3}
                value={approveNote}
                onChange={(e) => setApproveNote(e.target.value)}
                placeholder="Catatan singkat terkait hasil pengerjaan..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setApproveProjectOpen(false)}>
                Batal
              </Button>
              <Button
                variant="default"
                disabled={approveFinalMutation.isPending}
                onClick={() => approveFinalMutation.mutate()}
              >
                <CheckCircle2 className="h-4 w-4" />
                Konfirmasi Persetujuan Akhir
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
