import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Send, Upload } from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import {
  normalizeToTenStageId,
  SERVICE_TEN_STAGES,
  type ExtendedProjectStage,
} from '../../lib/customerPortalDomain';
import { uploadSecureProjectFile } from '../../lib/secureFileUpload';
import { Button } from '../ui/button';
import { Input, Label, SelectInput, Textarea } from '../ui/primitives';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { ProjectProgressTimeline } from '../customer/ProjectProgressTimeline';

export function AdminClientProjectManagerDialog({
  projectId,
  open,
  onOpenChange,
  onUpdated,
}: {
  projectId: string | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onUpdated?: () => void;
}) {
  const queryClient = useQueryClient();

  const [stage, setStage] = useState<ExtendedProjectStage>('EDITING');
  const [revisionLimit, setRevisionLimit] = useState('2');
  const [stageNote, setStageNote] = useState('');

  const [delTitle, setDelTitle] = useState('');
  const [delVersion, setDelVersion] = useState('v1.0');
  const [delStage, setDelStage] = useState<ExtendedProjectStage>('PROOFREADING');
  const [delDesc, setDelDesc] = useState('');
  const [delAssetId, setDelAssetId] = useState<number | null>(null);
  const [delFileName, setDelFileName] = useState('');
  const [uploadingDel, setUploadingDel] = useState(false);

  const [replyBody, setReplyBody] = useState('');

  const detailQuery = useQuery({
    queryKey: ['admin-client-project-detail', projectId],
    enabled: Boolean(open && projectId),
    queryFn: async () => {
      const res = await authFetch(`/api/admin/customer-projects/${projectId}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memuat proyek.');
      setStage(normalizeToTenStageId(data.project.progressStage));
      setRevisionLimit(String(data.project.revisionLimit ?? 2));
      return data;
    },
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-client-project-detail', projectId] });
    queryClient.invalidateQueries({ queryKey: ['admin-karya-requests'] });
    queryClient.invalidateQueries({ queryKey: ['admin-projects-contracts'] });
    onUpdated?.();
  };

  const updateProgressMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(`/api/admin/customer-projects/${projectId}/progress`, {
        method: 'PATCH',
        body: JSON.stringify({
          progressStage: stage,
          revisionLimit: Number(revisionLimit) || 2,
          note: stageNote.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui progres.');
      return data;
    },
    onSuccess: () => {
      toast.success('Tahap progres 10-langkah & kuota revisi diperbarui.');
      setStageNote('');
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleUploadDeliverableFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingDel(true);
    try {
      const uploaded = await uploadSecureProjectFile({
        file,
        entityType: 'PROJECT_DELIVERABLE',
      });
      setDelAssetId(uploaded.id);
      setDelFileName(uploaded.originalName);
      toast.success(`Berkas "${uploaded.originalName}" siap dilampirkan.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengunggah berkas.');
    } finally {
      setUploadingDel(false);
    }
  };

  const createDeliverableMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(`/api/admin/customer-projects/${projectId}/deliverables`, {
        method: 'POST',
        body: JSON.stringify({
          title: delTitle,
          versionLabel: delVersion,
          stage: delStage,
          description: delDesc || null,
          fileAssetId: delAssetId ?? null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim deliverable.');
      return data;
    },
    onSuccess: () => {
      toast.success('Deliverable baru dikirim ke Portal Pelanggan.');
      setDelTitle('');
      setDelDesc('');
      setDelAssetId(null);
      setDelFileName('');
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const replyMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch(`/api/admin/customer-projects/${projectId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ messageType: 'COMMENT', body: replyBody }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim balasan.');
      return data;
    },
    onSuccess: () => {
      toast.success('Pesan balasan terkirim ke pelanggan.');
      setReplyBody('');
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const proj = detailQuery.data?.project;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Kelola Proyek Pelanggan: {proj?.title || '...'}</DialogTitle>
          <DialogDescription>
            Perbarui timeline 10 tahap, unggah deliverables aman untuk ditinjau pelanggan, dan balas catatan proyek.
          </DialogDescription>
        </DialogHeader>

        {proj && (
          <div className="space-y-6">
            <ProjectProgressTimeline
              stage={proj.progressStage}
              progressPct={proj.progressPct}
              compact
            />

            {/* Progress Update */}
            <div className="rounded-none border border-[#D8D2C8] bg-[#F7F5F0] p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#141414]">
                Perbarui Tahap Pekerjaan &amp; Kuota Revisi
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label>Tahap Timeline (10 Tahap)</Label>
                  <SelectInput
                    value={stage}
                    onChange={(e) => setStage(e.target.value as ExtendedProjectStage)}
                  >
                    {SERVICE_TEN_STAGES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.order}. {s.label} ({s.progressPct}%)
                      </option>
                    ))}
                  </SelectInput>
                </div>
                <div>
                  <Label>Batas Revisi Kontrak</Label>
                  <Input
                    type="number"
                    min={0}
                    max={20}
                    value={revisionLimit}
                    onChange={(e) => setRevisionLimit(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Catatan Pembaruan</Label>
                  <Input
                    value={stageNote}
                    onChange={(e) => setStageNote(e.target.value)}
                    placeholder="Opsional..."
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="default"
                  disabled={updateProgressMutation.isPending}
                  onClick={() => updateProgressMutation.mutate()}
                >
                  Simpan Tahap Progres
                </Button>
              </div>
            </div>

            {/* Deliverable Upload */}
            <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#141414]">
                Unggah Deliverable untuk Pelanggan
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <Label>Judul Hasil Pekerjaan</Label>
                  <Input
                    placeholder="Mis: Draf Bab 1–5 / Konsep Sampul Final"
                    value={delTitle}
                    onChange={(e) => setDelTitle(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Versi</Label>
                  <Input
                    value={delVersion}
                    onChange={(e) => setDelVersion(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Tahap Terkait</Label>
                  <SelectInput
                    value={delStage}
                    onChange={(e) => setDelStage(e.target.value as ExtendedProjectStage)}
                  >
                    {SERVICE_TEN_STAGES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.order}. {s.label}
                      </option>
                    ))}
                  </SelectInput>
                </div>
                <div className="flex flex-col justify-end">
                  <label className="inline-flex h-10 items-center justify-center gap-2 rounded-none border border-dashed border-[#6B1D2A] px-3 text-xs font-semibold text-[#6B1D2A] cursor-pointer hover:bg-[#6B1D2A]/5">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingDel
                      ? 'Mengunggah...'
                      : delFileName || 'Pilih Berkas Aman (PDF/DOCX/Gambar)'}
                    <input
                      type="file"
                      className="sr-only"
                      disabled={uploadingDel}
                      onChange={handleUploadDeliverableFile}
                    />
                  </label>
                </div>
              </div>
              <div>
                <Label>Deskripsi / Catatan untuk Pelanggan</Label>
                <Textarea
                  rows={2}
                  value={delDesc}
                  onChange={(e) => setDelDesc(e.target.value)}
                  placeholder="Jelaskan hasil pekerjaan yang perlu ditinjau..."
                />
              </div>
              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="default"
                  disabled={delTitle.trim().length < 2 || createDeliverableMutation.isPending}
                  onClick={() => createDeliverableMutation.mutate()}
                >
                  Kirim Deliverable
                </Button>
              </div>
            </div>

            {/* Reply message */}
            <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-4 space-y-2">
              <Label>Kirim Balasan / Pembaruan ke Pelanggan</Label>
              <div className="flex gap-2">
                <Input
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder="Tuliskan pesan untuk pelanggan..."
                />
                <Button
                  size="sm"
                  variant="default"
                  disabled={replyBody.trim().length < 3 || replyMutation.isPending}
                  onClick={() => replyMutation.mutate()}
                >
                  <Send className="h-3.5 w-3.5" />
                  Kirim
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
