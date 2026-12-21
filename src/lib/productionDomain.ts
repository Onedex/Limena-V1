export type ProductionWorkflowStageKey =
  | 'FINALIZATION'
  | 'SUBSTANTIVE_EDITING'
  | 'COPYEDITING'
  | 'PROOFREADING'
  | 'COVER_DESIGN'
  | 'LAYOUT_TYPESETTING'
  | 'FINAL_PROOF'
  | 'AUTHOR_APPROVAL'
  | 'PUBLISHER_APPROVAL'
  | 'PUBLICATION'
  | 'DISTRIBUTION';

export type WorkflowStageStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'WAITING_APPROVAL'
  | 'REVISION'
  | 'APPROVED'
  | 'COMPLETED';

export interface ProductionWorkflowStageDef {
  key: ProductionWorkflowStageKey;
  order: number;
  label: string;
  description: string;
}

export const PRODUCTION_WORKFLOW_STAGES: readonly ProductionWorkflowStageDef[] = [
  {
    key: 'FINALIZATION',
    order: 1,
    label: 'Finalisasi Naskah',
    description: 'Pemeriksaan kelengkapan bab, lampiran, gambar, dan daftar pustaka akhir.',
  },
  {
    key: 'SUBSTANTIVE_EDITING',
    order: 2,
    label: 'Substantive Editing',
    description: 'Penyuntingan struktur argumen, konsistensi isi, dan alur pembahasan.',
  },
  {
    key: 'COPYEDITING',
    order: 3,
    label: 'Copyediting',
    description: 'Penyempurnaan gaya bahasa, terminologi, dan kejelasan kalimat.',
  },
  {
    key: 'PROOFREADING',
    order: 4,
    label: 'Proofreading',
    description: 'Koreksi ejaan, tanda baca, serta kesesuaian EYD V.',
  },
  {
    key: 'COVER_DESIGN',
    order: 5,
    label: 'Desain Cover',
    description: 'Perancangan sampul depan, punggung, sampul belakang, dan spesifikasi cetak.',
  },
  {
    key: 'LAYOUT_TYPESETTING',
    order: 6,
    label: 'Layout & Typesetting',
    description: 'Penataan tipografi isi, margin, hierarki heading, catatan kaki, dan EPUB.',
  },
  {
    key: 'FINAL_PROOF',
    order: 7,
    label: 'Final Proof',
    description: 'Pengecekan bukti cetak akhir (PDF siap cetak / dummy fisik).',
  },
  {
    key: 'AUTHOR_APPROVAL',
    order: 8,
    label: 'Persetujuan Penulis',
    description: 'Konfirmasi tertulis penulis atas naskah final, layout, dan sampul.',
  },
  {
    key: 'PUBLISHER_APPROVAL',
    order: 9,
    label: 'Persetujuan Penerbit',
    description: 'Validasi akhir redaksi dan direksi penerbit sebelum naik cetak/rilis.',
  },
  {
    key: 'PUBLICATION',
    order: 10,
    label: 'Publikasi',
    description: 'Penetapan ISBN/KDT, proses cetak/digitalisasi, dan penerbitan katalog.',
  },
  {
    key: 'DISTRIBUTION',
    order: 11,
    label: 'Distribusi',
    description: 'Pencatatan stok gudang, listing toko buku resmi, dan kanal eksternal.',
  },
];

export const PRODUCTION_WORKFLOW_STAGE_KEYS: readonly ProductionWorkflowStageKey[] =
  PRODUCTION_WORKFLOW_STAGES.map((s) => s.key);

export const PRODUCTION_WORKFLOW_STAGE_LABELS: Record<string, string> =
  PRODUCTION_WORKFLOW_STAGES.reduce<Record<string, string>>(
    (acc, s) => {
      acc[s.key] = s.label;
      return acc;
    },
    {
      // Backward-compatible legacy labels
      EDITING: 'Substantive Editing',
      ISBN_ADMIN: 'Administrasi ISBN / Publikasi',
      PRINTING: 'Pencetakan / Publikasi',
      DISTRIBUTION_READY: 'Distribusi',
    },
  );

export const WORKFLOW_STAGE_STATUSES: readonly WorkflowStageStatus[] = [
  'NOT_STARTED',
  'IN_PROGRESS',
  'WAITING_APPROVAL',
  'REVISION',
  'APPROVED',
  'COMPLETED',
];

export const WORKFLOW_STAGE_STATUS_LABELS: Record<WorkflowStageStatus, string> = {
  NOT_STARTED: 'Belum Dimulai',
  IN_PROGRESS: 'Berjalan',
  WAITING_APPROVAL: 'Menunggu Persetujuan',
  REVISION: 'Perlu Revisi',
  APPROVED: 'Disetujui',
  COMPLETED: 'Selesai',
};

export interface StageFileItem {
  id: string;
  fileAssetId: number | null;
  name: string;
  url: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface StageCommentItem {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface StageApprovalRecord {
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  approvedBy: string | null;
  note: string | null;
  decidedAt: string | null;
}

export interface StageActivityItem {
  id: string;
  action: string;
  actorName: string;
  detail: string;
  createdAt: string;
}

export interface ProductionStageState {
  key: ProductionWorkflowStageKey;
  label: string;
  order: number;
  picUserId: number | null;
  picName: string | null;
  deadline: string | null;
  status: WorkflowStageStatus;
  notes: string;
  files: StageFileItem[];
  comments: StageCommentItem[];
  approval: StageApprovalRecord;
  activityHistory: StageActivityItem[];
}

export interface TaskCommentItem {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export function normalizeToWorkflowStageKey(stage: string | null | undefined): ProductionWorkflowStageKey {
  switch (stage) {
    case 'FINALIZATION':
    case 'SUBSTANTIVE_EDITING':
    case 'COPYEDITING':
    case 'PROOFREADING':
    case 'COVER_DESIGN':
    case 'LAYOUT_TYPESETTING':
    case 'FINAL_PROOF':
    case 'AUTHOR_APPROVAL':
    case 'PUBLISHER_APPROVAL':
    case 'PUBLICATION':
    case 'DISTRIBUTION':
      return stage;
    case 'EDITING':
      return 'SUBSTANTIVE_EDITING';
    case 'ISBN_ADMIN':
    case 'PRINTING':
      return 'PUBLICATION';
    case 'DISTRIBUTION_READY':
      return 'DISTRIBUTION';
    default:
      return 'FINALIZATION';
  }
}

export function ensureStageWorkflow(
  existing: ProductionStageState[] | null | undefined,
  legacyCurrentStage?: string | null,
  ownerUserId?: number | null,
  ownerName?: string | null,
): ProductionStageState[] {
  const existingMap = new Map<string, ProductionStageState>();
  if (Array.isArray(existing)) {
    for (const item of existing) {
      if (item && item.key) {
        existingMap.set(item.key, item);
      }
    }
  }

  const normalizedCurrent = normalizeToWorkflowStageKey(legacyCurrentStage);
  const currentOrder =
    PRODUCTION_WORKFLOW_STAGES.find((s) => s.key === normalizedCurrent)?.order ?? 1;

  return PRODUCTION_WORKFLOW_STAGES.map((def) => {
    const found = existingMap.get(def.key);
    if (found) {
      return {
        ...def,
        picUserId: found.picUserId ?? null,
        picName: found.picName ?? null,
        deadline: found.deadline ?? null,
        status: WORKFLOW_STAGE_STATUSES.includes(found.status)
          ? found.status
          : 'NOT_STARTED',
        notes: found.notes ?? '',
        files: Array.isArray(found.files) ? found.files : [],
        comments: Array.isArray(found.comments) ? found.comments : [],
        approval: found.approval ?? {
          status: 'PENDING',
          approvedBy: null,
          note: null,
          decidedAt: null,
        },
        activityHistory: Array.isArray(found.activityHistory)
          ? found.activityHistory
          : [],
      };
    }

    let initialStatus: WorkflowStageStatus = 'NOT_STARTED';
    if (def.order < currentOrder) {
      initialStatus = 'COMPLETED';
    } else if (def.order === currentOrder) {
      initialStatus = 'IN_PROGRESS';
    }

    return {
      key: def.key,
      label: def.label,
      order: def.order,
      picUserId: def.order === currentOrder ? ownerUserId ?? null : null,
      picName: def.order === currentOrder ? ownerName ?? null : null,
      deadline: null,
      status: initialStatus,
      notes: '',
      files: [],
      comments: [],
      approval: {
        status: def.order < currentOrder ? 'APPROVED' : 'PENDING',
        approvedBy: null,
        note: null,
        decidedAt: null,
      },
      activityHistory: [],
    };
  });
}

export function computeWorkflowProgress(stages: ProductionStageState[]): number {
  if (!stages.length) return 0;
  let score = 0;
  for (const st of stages) {
    if (st.status === 'COMPLETED' || st.status === 'APPROVED') {
      score += 1;
    } else if (st.status === 'WAITING_APPROVAL') {
      score += 0.8;
    } else if (st.status === 'IN_PROGRESS' || st.status === 'REVISION') {
      score += 0.4;
    }
  }
  return Math.min(100, Math.round((score / stages.length) * 100));
}

export function deriveActiveWorkflowStage(
  stages: ProductionStageState[],
): ProductionWorkflowStageKey {
  const ordered = [...stages].sort((a, b) => a.order - b.order);
  const inWork = ordered.find(
    (s) =>
      s.status === 'IN_PROGRESS' ||
      s.status === 'WAITING_APPROVAL' ||
      s.status === 'REVISION',
  );
  if (inWork) return inWork.key;
  const firstPending = ordered.find((s) => s.status === 'NOT_STARTED');
  if (firstPending) return firstPending.key;
  return 'DISTRIBUTION';
}

export const BOOK_FORMATS = ['PAPERBACK', 'HARDCOVER', 'EPUB', 'PDF'] as const;
export type RoyaltyBookFormat = (typeof BOOK_FORMATS)[number];

export interface ContractRoyaltyInput {
  grossRevenueIdr: number;
  royaltyPct: number;
  deductionIdr?: number;
  formatRateMultiplier?: number;
}

export interface ContractRoyaltyResult {
  effectiveRoyaltyPct: number;
  grossRoyaltyIdr: number;
  deductionIdr: number;
  netRoyaltyIdr: number;
}

export function calculateContractRoyalty(
  input: ContractRoyaltyInput,
): ContractRoyaltyResult {
  const gross = Math.max(0, Math.round(input.grossRevenueIdr || 0));
  const basePct = Math.max(0, Math.min(100, Number(input.royaltyPct || 0)));
  const multiplier = Math.max(0, Number(input.formatRateMultiplier ?? 1));
  const effectivePct = Math.min(100, Math.round(basePct * multiplier * 100) / 100);
  const grossRoyaltyIdr = Math.round((gross * effectivePct) / 100);
  const deductionIdr = Math.max(0, Math.round(input.deductionIdr || 0));
  const netRoyaltyIdr = Math.max(0, grossRoyaltyIdr - deductionIdr);
  return {
    effectiveRoyaltyPct: effectivePct,
    grossRoyaltyIdr,
    deductionIdr,
    netRoyaltyIdr,
  };
}

export function isSafeExternalUrl(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
