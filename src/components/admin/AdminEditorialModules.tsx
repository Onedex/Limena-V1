import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Archive,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  FolderOpen,
  History,
  MessageSquare,
  Paperclip,
  Plus,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { filterAndPaginateRecords } from '../../lib/adminDomain';
import {
  DEFAULT_GRADE_THRESHOLDS,
  EDITORIAL_STATUSES,
  getEditorialStatusMeta,
  mapLegacyStatusToWorkflow,
  type GradeThresholds,
} from '../../lib/editorialDomain';
import {
  PRODUCTION_WORKFLOW_STAGE_LABELS,
  PRODUCTION_WORKFLOW_STAGES,
  WORKFLOW_STAGE_STATUS_LABELS,
  WORKFLOW_STAGE_STATUSES,
  type ProductionStageState,
  type ProductionWorkflowStageKey,
  type WorkflowStageStatus,
} from '../../lib/productionDomain';
import { Button } from '../ui/button';
import { Input, Label, SelectInput, Textarea } from '../ui/primitives';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { DataTable, Pagination, SearchBar, StatusBadge } from '../ds';
import { EditorialThresholdsCard } from './EditorialThresholdsCard';
import { EditorialWorkspaceModal } from './EditorialWorkspaceModal';
import { uploadAdminFile } from './adminUpload';

export function AdminSubmissionsModule({
  mode,
}: {
  mode: 'submissions' | 'curation' | 'editorial';
}) {
  const { hasPermission } = useAuth();
  const canEvaluate = hasPermission('submissions:evaluate');
  const canManageSettings = hasPermission('settings:manage');
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(
    mode === 'curation' ? 'ACTIVE_QUEUE' : 'ALL',
  );
  const [page, setPage] = useState(1);

  const [workspaceId, setWorkspaceId] = useState<number | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<
    'overview' | 'scoring' | 'notes' | 'decision' | 'audit'
  >('overview');

  const query = useQuery({
    queryKey: ['admin-editorial'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/editorial/manuscripts');
      if (!res.ok) throw new Error('Gagal memuat antrean editorial.');
      return res.json();
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await authFetch(`/api/admin/submissions/${id}/archive`, { method: 'PATCH' });
      if (!res.ok) throw new Error('Gagal mengarsipkan naskah.');
    },
    onSuccess: () => {
      toast.success('Naskah diarsipkan.');
      queryClient.invalidateQueries({ queryKey: ['admin-editorial'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const thresholds: GradeThresholds =
    query.data?.thresholds ?? DEFAULT_GRADE_THRESHOLDS;
  const manuscripts: any[] = query.data?.manuscripts ?? [];

  const activeManuscript = useMemo(
    () => manuscripts.find((m) => m.id === workspaceId) ?? null,
    [manuscripts, workspaceId],
  );

  const paged = useMemo(
    () =>
      filterAndPaginateRecords(manuscripts, {
        search,
        searchFields: [
          (s: any) => s.title,
          (s: any) => s.code,
          (s: any) => s.authorName,
          (s: any) => s.genre,
        ],
        predicate: (s: any) => {
          if (statusFilter === 'ALL') return true;
          const canonical = mapLegacyStatusToWorkflow(s.status);
          if (statusFilter === 'ACTIVE_QUEUE') {
            return (
              canonical === 'SUBMITTED' ||
              canonical === 'INITIAL_SCREENING' ||
              canonical === 'UNDER_REVIEW' ||
              canonical === 'RESUBMITTED'
            );
          }
          return canonical === statusFilter;
        },
        page,
        pageSize: 8,
      }),
    [manuscripts, search, statusFilter, page],
  );

  return (
    <div className="space-y-5">
      <EditorialThresholdsCard
        thresholds={thresholds}
        canManage={canManageSettings}
      />

      <div className="flex flex-col sm:flex-row gap-2.5">
        <SearchBar
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Cari kode naskah, judul, genre, atau penulis..."
          className="sm:max-w-sm"
        />
        <SelectInput
          aria-label="Filter status naskah"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-10 sm:w-64 text-xs"
        >
          <option value="ALL">Semua Status (10 Tahap)</option>
          <option value="ACTIVE_QUEUE">Antrean Aktif (Review &amp; Screening)</option>
          {EDITORIAL_STATUSES.map((st) => (
            <option key={st} value={st}>
              {getEditorialStatusMeta(st).label}
            </option>
          ))}
        </SelectInput>
      </div>

      <DataTable
        loading={query.isLoading}
        data={paged.items}
        rowKey={(s: any) => s.id}
        emptyTitle="Belum ada naskah sesuai filter"
        columns={[
          {
            key: 'code',
            header: 'Kode',
            render: (s: any) => (
              <div className="font-mono text-xs whitespace-nowrap">
                <p className="font-semibold text-[#141414]">{s.code}</p>
                <p className="text-[11px] text-[#5C5855]">
                  {s.currentImprint === 'KARYA' ? 'Karya' : 'Pustaka'} · S#{s.reviewCycle || 1}
                </p>
              </div>
            ),
          },
          {
            key: 'title',
            header: 'Judul & Penulis',
            sortValue: (s: any) => s.title,
            render: (s: any) => (
              <div className="min-w-[210px]">
                <p className="font-semibold text-[#141414]">{s.title}</p>
                <p className="text-xs text-[#5C5855]">
                  {s.authorName} · {s.genre} · {Number(s.wordCount || 0).toLocaleString('id-ID')} kata
                </p>
                <p className="text-[11px] font-mono text-[#6B1D2A] mt-0.5 tabular-nums">
                  {s.reviews?.length || 0} ulasan · {s.versions?.length || 1} versi · {s.auditLogs?.length || 0} audit
                </p>
              </div>
            ),
          },
          {
            key: 'grade',
            header: 'Grade / Skor',
            render: (s: any) => (
              <div className="font-mono text-xs tabular-nums">
                <p className="font-semibold text-[#141414]">
                  {s.grade ? `Grade ${s.grade}` : '—'}
                </p>
                <p className="text-[#5C5855]">
                  {s.editorialScore !== null ? `Skor ${s.editorialScore}` : 'Belum dinilai'}
                </p>
              </div>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (s: any) => {
              const meta = getEditorialStatusMeta(s.status);
              return (
                <StatusBadge
                  status={s.status}
                  label={meta.label}
                  tone={meta.tone}
                />
              );
            },
          },
          {
            key: 'actions',
            header: 'Aksi',
            align: 'right',
            render: (s: any) => (
              <div className="flex flex-nowrap justify-end items-center gap-1.5 whitespace-nowrap">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setWorkspaceTab('overview');
                    setWorkspaceId(s.id);
                  }}
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Buka
                </Button>
                {canEvaluate && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setWorkspaceTab('scoring');
                        setWorkspaceId(s.id);
                      }}
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" />
                      Nilai
                    </Button>
                    <Button
                      size="sm"
                      variant="default"
                      onClick={() => {
                        setWorkspaceTab('decision');
                        setWorkspaceId(s.id);
                      }}
                    >
                      Keputusan
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => archiveMutation.mutate(s.id)}
                      title="Arsipkan naskah"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </Button>
                  </>
                )}
              </div>
            ),
          },
        ]}
      />

      <Pagination
        currentPage={paged.page}
        totalPages={paged.totalPages}
        totalItems={paged.total}
        onPageChange={setPage}
      />

      {mode === 'editorial' && (
        <section className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-4">
          <h3 className="font-editorial text-xl font-normal text-[#141414]">
            Riwayat Ulasan 5 Aspek Dewan Redaksi
          </h3>
          <div className="divide-y divide-[#D8D2C8]">
            {manuscripts
              .flatMap((ms: any) =>
                (ms.reviews ?? []).map((rev: any) => ({
                  ...rev,
                  msTitle: ms.title,
                  msCode: ms.code,
                })),
              )
              .slice(0, 10)
              .map((rev: any) => (
                <div
                  key={rev.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#141414]">
                      {rev.msTitle}{' '}
                      <span className="font-mono text-xs font-normal text-[#5C5855]">
                        ({rev.msCode} · Siklus #{rev.reviewCycle || 1})
                      </span>
                    </p>
                    <p className="text-xs text-[#5C5855] mt-1">{rev.reviewNotes}</p>
                    <p className="text-[11px] text-[#5C5855] mt-1">
                      Editor: {rev.reviewerName}
                    </p>
                  </div>
                  <div className="font-mono text-xs text-[#141414] tabular-nums shrink-0 text-right">
                    Skor {rev.weightedScoreDecimal || rev.overallScore}/100
                    <p className="text-[11px] text-[#5C5855]">
                      {rev.weightsSnapshot
                        ? `Sub ${rev.substanceScore} · Str ${rev.structureScore} · Oris ${rev.originalityScore} · Psr ${rev.marketScore} · Kes ${rev.readinessScore}`
                        : `Str ${rev.structureScore} · Oris ${rev.originalityScore} · Psr ${rev.marketScore} (pra-bobot)`}
                    </p>
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      <EditorialWorkspaceModal
        manuscript={activeManuscript}
        thresholds={thresholds}
        initialTab={workspaceTab}
        onClose={() => setWorkspaceId(null)}
      />
    </div>
  );
}

function stageStatusTone(status: WorkflowStageStatus): 'karya' | 'pustaka' | 'coral' | 'gold' | 'neutral' {
  switch (status) {
    case 'COMPLETED':
    case 'APPROVED':
      return 'karya';
    case 'IN_PROGRESS':
      return 'pustaka';
    case 'WAITING_APPROVAL':
      return 'gold';
    case 'REVISION':
      return 'coral';
    default:
      return 'neutral';
  }
}

export function AdminProductionModule() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('ALL');
  const [openCreate, setOpenCreate] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newImprint, setNewImprint] = useState<'PUSTAKA' | 'KARYA'>('PUSTAKA');
  const [newOwnerId, setNewOwnerId] = useState('');
  const [newIsbn, setNewIsbn] = useState('');
  const [newPrintRun, setNewPrintRun] = useState('500');
  const [newNotes, setNewNotes] = useState('');

  // Active stage panel per job
  const [selectedStageByJob, setSelectedStageByJob] = useState<
    Record<number, ProductionWorkflowStageKey | null>
  >({});
  const [stageDraft, setStageDraft] = useState<{
    picUserId: string;
    deadline: string;
    status: WorkflowStageStatus;
    notes: string;
    approvalNote: string;
    commentBody: string;
  }>({
    picUserId: '',
    deadline: '',
    status: 'NOT_STARTED',
    notes: '',
    approvalNote: '',
    commentBody: '',
  });
  const [uploadingStageKey, setUploadingStageKey] = useState<string | null>(null);

  // Task creation & comment state
  const [taskFormByJob, setTaskFormByJob] = useState<
    Record<
      number,
      {
        title: string;
        stage: string;
        assigneeUserId: string;
        dueDate: string;
        description: string;
      }
    >
  >({});
  const [taskFileByJob, setTaskFileByJob] = useState<Record<number, File | null>>({});
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [taskCommentDraft, setTaskCommentDraft] = useState('');

  const query = useQuery({
    queryKey: ['admin-production'],
    queryFn: async () => {
      const res = await authFetch('/api/admin/production');
      if (!res.ok) throw new Error('Gagal memuat lini produksi.');
      return res.json();
    },
  });

  const invalidateProduction = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-production'] });
    queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
  };

  const createJobMutation = useMutation({
    mutationFn: async (e: React.FormEvent) => {
      e.preventDefault();
      const res = await authFetch('/api/admin/production', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle,
          imprint: newImprint,
          ownerUserId: Number(newOwnerId),
          stage: 'FINALIZATION',
          isbnAssigned: newIsbn || null,
          printRun: newPrintRun ? Number(newPrintRun) : null,
          notes: newNotes || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal membuat proyek produksi.');
      return data;
    },
    onSuccess: () => {
      toast.success('Proyek produksi buku ditambahkan dengan alur 11 tahap.');
      setOpenCreate(false);
      setNewTitle('');
      setNewIsbn('');
      setNewNotes('');
      invalidateProduction();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateJobMutation = useMutation({
    mutationFn: async ({ id, stage, isbnAssigned }: { id: number; stage?: string; isbnAssigned?: string }) => {
      const res = await authFetch(`/api/admin/production/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ stage, isbnAssigned }),
      });
      if (!res.ok) throw new Error('Gagal memperbarui proyek produksi.');
    },
    onSuccess: () => {
      toast.success('Proyek produksi diperbarui.');
      invalidateProduction();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateStageMutation = useMutation({
    mutationFn: async ({
      jobId,
      stageKey,
      payload,
    }: {
      jobId: number;
      stageKey: ProductionWorkflowStageKey;
      payload: Record<string, any>;
    }) => {
      const res = await authFetch(`/api/admin/production/${jobId}/stages/${stageKey}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui tahap produksi.');
      return data;
    },
    onSuccess: () => {
      toast.success('Tahap produksi diperbarui.');
      setStageDraft((prev) => ({ ...prev, commentBody: '', approvalNote: '' }));
      invalidateProduction();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const addTaskMutation = useMutation({
    mutationFn: async (jobId: number) => {
      const form = taskFormByJob[jobId];
      if (!form?.title?.trim()) throw new Error('Judul tugas wajib diisi.');
      let uploaded: { fileAssetId: number; fileName: string; fileUrl: string } | null = null;
      const pendingFile = taskFileByJob[jobId];
      if (pendingFile) {
        const result = await uploadAdminFile(pendingFile, 'PRODUCTION', jobId);
        uploaded = {
          fileAssetId: result.file.id,
          fileName: result.file.originalName,
          fileUrl: result.url,
        };
      }
      const res = await authFetch(`/api/admin/production/${jobId}/tasks`, {
        method: 'POST',
        body: JSON.stringify({
          stage: form.stage || 'FINALIZATION',
          title: form.title.trim(),
          assigneeUserId: form.assigneeUserId ? Number(form.assigneeUserId) : null,
          dueDate: form.dueDate || null,
          description: form.description.trim() || null,
          fileAssetId: uploaded?.fileAssetId ?? null,
          fileName: uploaded?.fileName ?? null,
          fileUrl: uploaded?.fileUrl ?? null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menambah tugas.');
      return data;
    },
    onSuccess: (_d, jobId) => {
      toast.success('Tugas produksi ditambahkan.');
      setTaskFormByJob((prev) => ({
        ...prev,
        [jobId]: {
          title: '',
          stage: prev[jobId]?.stage || 'FINALIZATION',
          assigneeUserId: '',
          dueDate: '',
          description: '',
        },
      }));
      setTaskFileByJob((prev) => ({ ...prev, [jobId]: null }));
      invalidateProduction();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateTaskStatusMutation = useMutation({
    mutationFn: async ({
      taskId,
      status,
    }: {
      taskId: string;
      status: 'TODO' | 'IN_PROGRESS' | 'DONE';
    }) => {
      const res = await authFetch(`/api/admin/production/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Gagal memperbarui status tugas.');
    },
    onSuccess: () => invalidateProduction(),
    onError: (err: Error) => toast.error(err.message),
  });

  const addTaskCommentMutation = useMutation({
    mutationFn: async ({ taskId, body }: { taskId: string; body: string }) => {
      const res = await authFetch(`/api/admin/production/tasks/${taskId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengirim komentar.');
      return data;
    },
    onSuccess: () => {
      setTaskCommentDraft('');
      toast.success('Komentar tugas ditambahkan.');
      invalidateProduction();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const res = await authFetch(`/api/admin/production/tasks/${taskId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus tugas.');
    },
    onSuccess: () => invalidateProduction(),
    onError: (err: Error) => toast.error(err.message),
  });

  const selectStage = (jobId: number, st: ProductionStageState) => {
    const currentlyOpen = selectedStageByJob[jobId];
    if (currentlyOpen === st.key) {
      setSelectedStageByJob((prev) => ({ ...prev, [jobId]: null }));
      return;
    }
    setSelectedStageByJob((prev) => ({ ...prev, [jobId]: st.key }));
    setStageDraft({
      picUserId: st.picUserId ? String(st.picUserId) : '',
      deadline: st.deadline ?? '',
      status: st.status,
      notes: st.notes ?? '',
      approvalNote: '',
      commentBody: '',
    });
  };

  const handleStageFileUpload = async (
    jobId: number,
    stageKey: ProductionWorkflowStageKey,
    file: File,
  ) => {
    setUploadingStageKey(`${jobId}-${stageKey}`);
    try {
      const uploaded = await uploadAdminFile(file, 'PRODUCTION', jobId);
      await updateStageMutation.mutateAsync({
        jobId,
        stageKey,
        payload: {
          attachFile: {
            fileAssetId: uploaded.file.id,
            name: uploaded.file.originalName,
            url: uploaded.url,
          },
        },
      });
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengunggah berkas tahap.');
    } finally {
      setUploadingStageKey(null);
    }
  };

  const staffOptions: any[] = query.data?.staffOptions ?? [];
  const jobs = (query.data?.jobs ?? []).filter((j: any) => {
    if (stageFilter !== 'ALL' && j.stage !== stageFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${j.title} ${j.code} ${j.ownerName} ${j.isbnAssigned || ''}`.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
          <SearchBar value={search} onChange={setSearch} placeholder="Cari proyek, kode, ISBN..." className="sm:max-w-sm" />
          <SelectInput value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className="h-10 sm:w-60 text-xs">
            <option value="ALL">Semua Tahap (11 Alur)</option>
            {PRODUCTION_WORKFLOW_STAGES.map((st) => (
              <option key={st.key} value={st.key}>
                {st.order}. {st.label}
              </option>
            ))}
          </SelectInput>
        </div>
        <Button
          variant="default"
          onClick={() => {
            setNewOwnerId(String(staffOptions[0]?.id ?? ''));
            setOpenCreate(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Proyek Baru
        </Button>
      </div>

      <div className="space-y-5">
        {jobs.map((job: any) => {
          const stages: ProductionStageState[] = job.stageWorkflow ?? [];
          const activeKey = selectedStageByJob[job.id] ?? null;
          const activeStage = activeKey
            ? stages.find((s) => s.key === activeKey) ?? null
            : null;
          const taskForm = taskFormByJob[job.id] ?? {
            title: '',
            stage: job.stage || 'FINALIZATION',
            assigneeUserId: '',
            dueDate: '',
            description: '',
          };
          const doneCount = (job.tasks ?? []).filter((t: any) => t.status === 'DONE').length;

          return (
            <div key={job.id} className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-6 space-y-5">
              {/* Job header */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="font-mono text-xs text-[#5C5855]">
                    {job.code} · {job.imprint} · Pemilik: {job.ownerName}
                  </p>
                  <h3 className="font-editorial text-xl font-normal text-[#141414]">
                    {job.title}
                  </h3>
                  <p className="text-xs text-[#5C5855] tabular-nums">
                    Progres: <strong>{job.progressPct}%</strong> · Tahap Aktif:{' '}
                    <strong>{PRODUCTION_WORKFLOW_STAGE_LABELS[job.stage] ?? job.stage}</strong> · ISBN:{' '}
                    {job.isbnAssigned || 'Belum ditetapkan'} · Oplah: {job.printRun || '-'} eks
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    aria-label={`ISBN ${job.title}`}
                    placeholder="Isi ISBN..."
                    defaultValue={job.isbnAssigned || ''}
                    onBlur={(e) => {
                      if (e.target.value !== (job.isbnAssigned || '')) {
                        updateJobMutation.mutate({ id: job.id, isbnAssigned: e.target.value });
                      }
                    }}
                    className="h-9 w-44 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="h-2 w-full rounded-none bg-[#E8E3DA] overflow-hidden">
                <div
                  className="h-full bg-[#6B1D2A] transition-all"
                  style={{ width: `${job.progressPct}%` }}
                />
              </div>

              {/* 11-Stage Workflow Grid */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#5C5855]">
                  Alur Produksi 11 Tahap (klik tahap untuk mengelola PIC, deadline, berkas, komentar &amp; persetujuan)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-2">
                  {stages.map((st) => {
                    const isSelected = activeKey === st.key;
                    return (
                      <button
                        key={st.key}
                        type="button"
                        onClick={() => selectStage(job.id, st)}
                        className={`rounded-none border p-2.5 text-left transition-colors cursor-pointer space-y-1.5 ${
                          isSelected
                            ? 'border-[#6B1D2A] bg-[#F7F5F0] ring-1 ring-[#6B1D2A]/30'
                            : 'border-[#D8D2C8] bg-[#F7F5F0] hover:bg-[#F7F5F0]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[10px] font-semibold text-[#5C5855]">
                            #{st.order}
                          </span>
                          <StatusBadge
                            status={st.status}
                            label={WORKFLOW_STAGE_STATUS_LABELS[st.status]}
                            tone={stageStatusTone(st.status)}
                          />
                        </div>
                        <p className="text-xs font-semibold text-[#141414] leading-snug">
                          {st.label}
                        </p>
                        <div className="flex items-center justify-between text-[10px] text-[#5C5855]">
                          <span className="truncate">{st.picName || 'Belum ada PIC'}</span>
                          {st.deadline && (
                            <span className="font-mono shrink-0 ml-1">{st.deadline}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-[#5C5855]">
                          <span className="inline-flex items-center gap-0.5">
                            <Paperclip className="h-3 w-3" /> {st.files.length}
                          </span>
                          <span className="inline-flex items-center gap-0.5">
                            <MessageSquare className="h-3 w-3" /> {st.comments.length}
                          </span>
                          <span className="inline-flex items-center gap-0.5">
                            <History className="h-3 w-3" /> {st.activityHistory.length}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Stage Detail Inspector */}
              {activeStage && (
                <div className="rounded-none border border-[#6B1D2A]/40 bg-[#F7F5F0] p-5 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#D8D2C8] pb-3">
                    <div>
                      <p className="font-mono text-[11px] text-[#6B1D2A] font-semibold">
                        TAHAP #{activeStage.order} DARI 11
                      </p>
                      <h4 className="font-editorial text-lg font-normal text-[#141414]">
                        {activeStage.label}
                      </h4>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        status={activeStage.approval.status}
                        label={`Approval: ${activeStage.approval.status}`}
                        tone={
                          activeStage.approval.status === 'APPROVED'
                            ? 'karya'
                            : activeStage.approval.status === 'REJECTED'
                              ? 'coral'
                              : 'gold'
                        }
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelectedStageByJob((prev) => ({ ...prev, [job.id]: null }))}
                      >
                        Tutup
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {/* Left: Metadata, Notes, Approval */}
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <Label className="text-xs">PIC Tahap</Label>
                          <SelectInput
                            value={stageDraft.picUserId}
                            onChange={(e) => setStageDraft((p) => ({ ...p, picUserId: e.target.value }))}
                            className="h-9 text-xs"
                          >
                            <option value="">Belum ditetapkan</option>
                            {staffOptions.map((u: any) => (
                              <option key={u.id} value={u.id}>{u.name}</option>
                            ))}
                          </SelectInput>
                        </div>
                        <div>
                          <Label className="text-xs">Deadline</Label>
                          <Input
                            type="date"
                            value={stageDraft.deadline}
                            onChange={(e) => setStageDraft((p) => ({ ...p, deadline: e.target.value }))}
                            className="h-9 text-xs"
                          />
                        </div>
                        <div>
                          <Label className="text-xs">Status Tahap</Label>
                          <SelectInput
                            value={stageDraft.status}
                            onChange={(e) =>
                              setStageDraft((p) => ({
                                ...p,
                                status: e.target.value as WorkflowStageStatus,
                              }))
                            }
                            className="h-9 text-xs"
                          >
                            {WORKFLOW_STAGE_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {WORKFLOW_STAGE_STATUS_LABELS[st]}
                              </option>
                            ))}
                          </SelectInput>
                        </div>
                      </div>

                      <div>
                        <Label className="text-xs">Catatan Tahap</Label>
                        <Textarea
                          rows={3}
                          value={stageDraft.notes}
                          onChange={(e) => setStageDraft((p) => ({ ...p, notes: e.target.value }))}
                          placeholder="Tulis catatan editorial, teknis, atau instruksi untuk tahap ini..."
                          className="text-xs"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="default"
                          disabled={updateStageMutation.isPending}
                          onClick={() =>
                            updateStageMutation.mutate({
                              jobId: job.id,
                              stageKey: activeStage.key,
                              payload: {
                                picUserId: stageDraft.picUserId ? Number(stageDraft.picUserId) : null,
                                deadline: stageDraft.deadline || null,
                                status: stageDraft.status,
                                notes: stageDraft.notes,
                              },
                            })
                          }
                        >
                          Simpan Perubahan Tahap
                        </Button>
                      </div>

                      <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-3.5 space-y-2.5">
                        <p className="text-xs font-semibold text-[#141414]">Persetujuan Tahap</p>
                        {activeStage.approval.decidedAt && (
                          <p className="text-[11px] text-[#5C5855]">
                            Terakhir diputuskan oleh <strong>{activeStage.approval.approvedBy}</strong> pada{' '}
                            {new Date(activeStage.approval.decidedAt).toLocaleString('id-ID')}
                            {activeStage.approval.note ? ` — "${activeStage.approval.note}"` : ''}
                          </p>
                        )}
                        <Input
                          value={stageDraft.approvalNote}
                          onChange={(e) => setStageDraft((p) => ({ ...p, approvalNote: e.target.value }))}
                          placeholder="Catatan persetujuan / alasan revisi..."
                          className="h-8 text-xs"
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="default"
                            disabled={updateStageMutation.isPending}
                            onClick={() =>
                              updateStageMutation.mutate({
                                jobId: job.id,
                                stageKey: activeStage.key,
                                payload: {
                                  approvalStatus: 'APPROVED',
                                  approvalNote: stageDraft.approvalNote || null,
                                },
                              })
                            }
                          >
                            Setujui Tahap
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={updateStageMutation.isPending}
                            onClick={() =>
                              updateStageMutation.mutate({
                                jobId: job.id,
                                stageKey: activeStage.key,
                                payload: {
                                  approvalStatus: 'REJECTED',
                                  approvalNote: stageDraft.approvalNote || null,
                                },
                              })
                            }
                          >
                            Minta Revisi
                          </Button>
                        </div>
                      </div>
                    </div>

                    {/* Right: Files, Comments, Activity History */}
                    <div className="space-y-4">
                      {/* Files */}
                      <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold text-[#141414] inline-flex items-center gap-1.5">
                            <FileText className="h-3.5 w-3.5" /> Berkas Tahap ({activeStage.files.length})
                          </p>
                          <label className="inline-flex items-center gap-1 rounded-none border border-[#D8D2C8] px-2.5 py-1 text-[11px] font-medium text-[#141414] hover:bg-[#F7F5F0] cursor-pointer">
                            <Upload className="h-3 w-3" />
                            {uploadingStageKey === `${job.id}-${activeStage.key}` ? 'Mengunggah...' : 'Unggah File'}
                            <input
                              type="file"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleStageFileUpload(job.id, activeStage.key, f);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                        {activeStage.files.length === 0 ? (
                          <p className="text-[11px] text-[#5C5855]">Belum ada berkas diunggah.</p>
                        ) : (
                          <ul className="space-y-1.5 text-xs">
                            {activeStage.files.map((f) => (
                              <li key={f.id} className="flex items-center justify-between gap-2 rounded-none bg-[#F7F5F0] px-2.5 py-1.5">
                                <a
                                  href={f.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#6B1D2A] hover:underline truncate"
                                >
                                  {f.name}
                                </a>
                                <span className="text-[10px] text-[#5C5855] shrink-0">
                                  {f.uploadedBy}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {/* Comments */}
                      <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-3.5 space-y-2.5">
                        <p className="text-xs font-semibold text-[#141414] inline-flex items-center gap-1.5">
                          <MessageSquare className="h-3.5 w-3.5" /> Komentar ({activeStage.comments.length})
                        </p>
                        <div className="max-h-36 overflow-y-auto space-y-1.5">
                          {activeStage.comments.length === 0 ? (
                            <p className="text-[11px] text-[#5C5855]">Belum ada komentar.</p>
                          ) : (
                            activeStage.comments.map((c) => (
                              <div key={c.id} className="rounded-none bg-[#F7F5F0] p-2 text-xs">
                                <div className="flex items-center justify-between text-[10px] text-[#5C5855] mb-0.5">
                                  <strong>{c.authorName}</strong>
                                  <span>{new Date(c.createdAt).toLocaleString('id-ID')}</span>
                                </div>
                                <p className="text-[#141414]">{c.body}</p>
                              </div>
                            ))
                          )}
                        </div>
                        <div className="flex gap-2">
                          <Input
                            value={stageDraft.commentBody}
                            onChange={(e) => setStageDraft((p) => ({ ...p, commentBody: e.target.value }))}
                            placeholder="Tulis komentar tahap..."
                            className="h-8 text-xs"
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!stageDraft.commentBody.trim() || updateStageMutation.isPending}
                            onClick={() =>
                              updateStageMutation.mutate({
                                jobId: job.id,
                                stageKey: activeStage.key,
                                payload: { commentBody: stageDraft.commentBody.trim() },
                              })
                            }
                          >
                            <Send className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>

                      {/* Activity History */}
                      <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-3.5 space-y-2">
                        <p className="text-xs font-semibold text-[#141414] inline-flex items-center gap-1.5">
                          <History className="h-3.5 w-3.5" /> Riwayat Aktivitas ({activeStage.activityHistory.length})
                        </p>
                        <div className="max-h-36 overflow-y-auto divide-y divide-[#D8D2C8] text-[11px]">
                          {activeStage.activityHistory.length === 0 ? (
                            <p className="text-[#5C5855]">Belum ada aktivitas tercatat.</p>
                          ) : (
                            [...activeStage.activityHistory].reverse().map((act) => (
                              <div key={act.id} className="py-1.5 flex items-start justify-between gap-2">
                                <div>
                                  <span className="font-mono font-semibold text-[#141414]">{act.action}</span>{' '}
                                  <span className="text-[#5C5855]">— {act.detail}</span>
                                  <p className="text-[10px] text-[#5C5855]">oleh {act.actorName}</p>
                                </div>
                                <span className="font-mono text-[10px] text-[#5C5855] shrink-0">
                                  {new Date(act.createdAt).toLocaleDateString('id-ID')}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Task Management Section */}
              <div className="space-y-3 pt-2 border-t border-[#D8D2C8]">
                <p className="text-xs font-semibold text-[#5C5855]">
                  Manajemen Tugas Produksi ({doneCount}/{(job.tasks ?? []).length} selesai)
                </p>

                <div className="space-y-2">
                  {(job.tasks ?? []).map((task: any) => {
                    const isExpanded = expandedTaskId === task.id;
                    const comments = Array.isArray(task.comments) ? task.comments : [];
                    return (
                      <div key={task.id} className="rounded-none border border-[#D8D2C8] bg-[#F7F5F0] px-3 py-2.5 text-xs space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-start gap-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                updateTaskStatusMutation.mutate({
                                  taskId: task.id,
                                  status: task.status === 'DONE' ? 'TODO' : 'DONE',
                                })
                              }
                              className="mt-0.5 cursor-pointer"
                              aria-label={`Toggle selesai ${task.title}`}
                            >
                              <CheckCircle2
                                className={`h-4 w-4 shrink-0 ${
                                  task.status === 'DONE' ? 'text-[#1E4D3B]' : 'text-[#D8D2C8]'
                                }`}
                              />
                            </button>
                            <div>
                              <p className={task.status === 'DONE' ? 'line-through text-[#5C5855] font-medium' : 'text-[#141414] font-medium'}>
                                {task.title}
                              </p>
                              {task.description && (
                                <p className="text-[11px] text-[#5C5855] mt-0.5">{task.description}</p>
                              )}
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-[#5C5855] mt-1">
                                <span className="font-mono text-[#6B1D2A]">
                                  {PRODUCTION_WORKFLOW_STAGE_LABELS[task.stage] ?? task.stage}
                                </span>
                                <span>PIC: {task.assigneeName || 'Belum ditugaskan'}</span>
                                {task.dueDate && (
                                  <span className="inline-flex items-center gap-1 font-mono">
                                    <Clock className="h-3 w-3" /> {task.dueDate}
                                  </span>
                                )}
                                {task.fileUrl && (
                                  <a
                                    href={task.fileUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[#6B1D2A] hover:underline"
                                  >
                                    <Paperclip className="h-3 w-3" /> {task.fileName || 'Lampiran'}
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <SelectInput
                              aria-label={`Status tugas ${task.title}`}
                              value={task.status}
                              onChange={(e) =>
                                updateTaskStatusMutation.mutate({
                                  taskId: task.id,
                                  status: e.target.value as 'TODO' | 'IN_PROGRESS' | 'DONE',
                                })
                              }
                              className="h-7 text-[11px] w-28"
                            >
                              <option value="TODO">TODO</option>
                              <option value="IN_PROGRESS">IN_PROGRESS</option>
                              <option value="DONE">DONE</option>
                            </SelectInput>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-[11px]"
                              onClick={() => setExpandedTaskId(isExpanded ? null : task.id)}
                            >
                              <MessageSquare className="h-3 w-3" />
                              {comments.length}
                            </Button>
                            <button
                              type="button"
                              aria-label={`Hapus tugas ${task.title}`}
                              onClick={() => deleteTaskMutation.mutate(task.id)}
                              className="text-[#5C5855] hover:text-[#6B1D2A] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="border-t border-[#D8D2C8] pt-2 space-y-2">
                            {comments.length === 0 ? (
                              <p className="text-[11px] text-[#5C5855]">Belum ada komentar tugas.</p>
                            ) : (
                              <div className="space-y-1">
                                {comments.map((c: any) => (
                                  <div key={c.id} className="rounded-none bg-[#FFFFFF] px-2.5 py-1.5 text-[11px]">
                                    <span className="font-semibold text-[#141414]">{c.authorName}:</span>{' '}
                                    <span className="text-[#141414]">{c.body}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (!taskCommentDraft.trim()) return;
                                addTaskCommentMutation.mutate({
                                  taskId: task.id,
                                  body: taskCommentDraft.trim(),
                                });
                              }}
                              className="flex gap-2"
                            >
                              <Input
                                value={taskCommentDraft}
                                onChange={(e) => setTaskCommentDraft(e.target.value)}
                                placeholder="Tambah komentar pada tugas..."
                                className="h-8 text-xs"
                              />
                              <Button type="submit" size="sm" variant="outline" disabled={addTaskCommentMutation.isPending}>
                                Kirim
                              </Button>
                            </form>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Create Task Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    addTaskMutation.mutate(job.id);
                  }}
                  className="rounded-none border border-dashed border-[#D8D2C8] bg-[#FFFFFF] p-3.5 space-y-2.5"
                >
                  <p className="text-[11px] font-semibold text-[#5C5855]">Tambah Tugas Baru</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    <Input
                      required
                      placeholder="Judul tugas (mis. Proofread Bab 1-4)..."
                      value={taskForm.title}
                      onChange={(e) =>
                        setTaskFormByJob((prev) => ({
                          ...prev,
                          [job.id]: { ...taskForm, title: e.target.value },
                        }))
                      }
                      className="h-8 text-xs"
                    />
                    <SelectInput
                      value={taskForm.stage}
                      onChange={(e) =>
                        setTaskFormByJob((prev) => ({
                          ...prev,
                          [job.id]: { ...taskForm, stage: e.target.value },
                        }))
                      }
                      className="h-8 text-xs"
                    >
                      {PRODUCTION_WORKFLOW_STAGES.map((st) => (
                        <option key={st.key} value={st.key}>
                          {st.order}. {st.label}
                        </option>
                      ))}
                    </SelectInput>
                    <SelectInput
                      value={taskForm.assigneeUserId}
                      onChange={(e) =>
                        setTaskFormByJob((prev) => ({
                          ...prev,
                          [job.id]: { ...taskForm, assigneeUserId: e.target.value },
                        }))
                      }
                      className="h-8 text-xs"
                    >
                      <option value="">Assign staf (opsional)</option>
                      {staffOptions.map((u: any) => (
                        <option key={u.id} value={u.id}>{u.name}</option>
                      ))}
                    </SelectInput>
                    <Input
                      type="date"
                      value={taskForm.dueDate}
                      onChange={(e) =>
                        setTaskFormByJob((prev) => ({
                          ...prev,
                          [job.id]: { ...taskForm, dueDate: e.target.value },
                        }))
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      placeholder="Deskripsi / instruksi tugas (opsional)..."
                      value={taskForm.description}
                      onChange={(e) =>
                        setTaskFormByJob((prev) => ({
                          ...prev,
                          [job.id]: { ...taskForm, description: e.target.value },
                        }))
                      }
                      className="h-8 text-xs flex-1"
                    />
                    <label className="inline-flex items-center justify-center gap-1.5 rounded-none border border-[#D8D2C8] px-3 h-8 text-xs text-[#141414] hover:bg-[#F7F5F0] cursor-pointer shrink-0">
                      <Upload className="h-3.5 w-3.5" />
                      {taskFileByJob[job.id]?.name || 'Lampiran'}
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0] ?? null;
                          setTaskFileByJob((prev) => ({ ...prev, [job.id]: f }));
                        }}
                      />
                    </label>
                    <Button type="submit" size="sm" variant="default" disabled={addTaskMutation.isPending}>
                      <Plus className="h-3.5 w-3.5" />
                      Tambah Tugas
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={openCreate} onOpenChange={setOpenCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Buat Proyek Produksi Buku</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => createJobMutation.mutate(e)} className="space-y-4">
            <div>
              <Label>Judul Buku / Proyek</Label>
              <Input required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Imprint</Label>
                <SelectInput value={newImprint} onChange={(e) => setNewImprint(e.target.value as any)}>
                  <option value="PUSTAKA">Limena Pustaka</option>
                  <option value="KARYA">Limena Karya</option>
                </SelectInput>
              </div>
              <div>
                <Label>Penanggung Jawab</Label>
                <SelectInput required value={newOwnerId} onChange={(e) => setNewOwnerId(e.target.value)}>
                  {staffOptions.map((u: any) => (
                    <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                  ))}
                </SelectInput>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>ISBN (Opsional)</Label>
                <Input value={newIsbn} onChange={(e) => setNewIsbn(e.target.value)} />
              </div>
              <div>
                <Label>Rencana Cetak (Eks)</Label>
                <Input type="number" value={newPrintRun} onChange={(e) => setNewPrintRun(e.target.value)} />
              </div>
            </div>
            <div>
              <Label>Catatan Produksi</Label>
              <Textarea rows={2} value={newNotes} onChange={(e) => setNewNotes(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpenCreate(false)}>Batal</Button>
              <Button type="submit" variant="default" disabled={createJobMutation.isPending}>Buat Proyek</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
