export const EDITORIAL_STATUSES = [
  'SUBMITTED',
  'INITIAL_SCREENING',
  'UNDER_REVIEW',
  'REVISION_REQUESTED',
  'RESUBMITTED',
  'ACCEPTED',
  'REJECTED',
  'OFFERED_LIMENA_KARYA',
  'CONTRACT_PROCESS',
  'COMPLETED',
] as const;

export type EditorialWorkflowStatus = (typeof EDITORIAL_STATUSES)[number];

export type EditorialGrade = 'A' | 'B' | 'C' | 'D';

export type EditorialNoteVisibility =
  | 'INTERNAL_EDITOR'
  | 'AUTHOR_FACING'
  | 'ADMIN_ONLY';

export type EditorialRecommendation =
  | 'ACCEPT_PUSTAKA'
  | 'OFFER_KARYA'
  | 'REQUEST_REVISION'
  | 'REJECT';

export type ImprintCode = 'PUSTAKA' | 'KARYA';

export interface GradeThresholds {
  minA: number;
  minB: number;
  minC: number;
}

export const DEFAULT_GRADE_THRESHOLDS: GradeThresholds = {
  minA: 85,
  minB: 70,
  minC: 55,
};

export interface AspectWeights {
  substance: number; // 30%
  structure: number; // 20%
  originality: number; // 20%
  market: number; // 20%
  readiness: number; // 10%
}

export const EDITORIAL_ASPECT_WEIGHTS: AspectWeights = {
  substance: 0.3,
  structure: 0.2,
  originality: 0.2,
  market: 0.2,
  readiness: 0.1,
};

export const EDITORIAL_ASPECT_META: Array<{
  key: keyof AspectWeights;
  label: string;
  weightPct: number;
  description: string;
}> = [
  {
    key: 'substance',
    label: 'Substansi Isi',
    weightPct: 30,
    description: 'Kedalaman gagasan, ketajaman argumen, serta akurasi isi/data.',
  },
  {
    key: 'structure',
    label: 'Struktur dan Alur',
    weightPct: 20,
    description: 'Sistematika bab, koherensi alur pembahasan, dan keterbacaan.',
  },
  {
    key: 'originality',
    label: 'Orisinalitas',
    weightPct: 20,
    description: 'Kebaruan sudut pandang, suara penulis, dan pembeda dari karya sejenis.',
  },
  {
    key: 'market',
    label: 'Potensi Pasar',
    weightPct: 20,
    description: 'Relevansi dengan pembaca Indonesia dan potensi distribusi/penjualan.',
  },
  {
    key: 'readiness',
    label: 'Kesiapan Produksi',
    weightPct: 10,
    description: 'Kelengkapan naskah, kerapian bahasa, dan kesiapan masuk penyuntingan.',
  },
];

export interface AspectScoresInput {
  substance: number;
  structure: number;
  originality: number;
  market: number;
  readiness: number;
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

export function calculateWeightedEditorialScore(
  scores: AspectScoresInput,
  weights: AspectWeights = EDITORIAL_ASPECT_WEIGHTS,
): number {
  const weighted =
    clampScore(scores.substance) * weights.substance +
    clampScore(scores.structure) * weights.structure +
    clampScore(scores.originality) * weights.originality +
    clampScore(scores.market) * weights.market +
    clampScore(scores.readiness) * weights.readiness;
  return Math.round(weighted * 10) / 10;
}

export function validateGradeThresholds(
  thresholds: GradeThresholds,
): { valid: boolean; error?: string } {
  const { minA, minB, minC } = thresholds;
  if (
    !Number.isFinite(minA) ||
    !Number.isFinite(minB) ||
    !Number.isFinite(minC)
  ) {
    return { valid: false, error: 'Ambang batas grade harus berupa angka.' };
  }
  if (minA > 100 || minC < 0) {
    return {
      valid: false,
      error: 'Ambang batas grade harus berada dalam rentang 0 hingga 100.',
    };
  }
  if (!(minA > minB && minB > minC)) {
    return {
      valid: false,
      error: 'Urutan ambang batas wajib: Grade A > Grade B > Grade C.',
    };
  }
  return { valid: true };
}

export function sanitizeGradeThresholds(
  raw: Partial<GradeThresholds> | null | undefined,
): GradeThresholds {
  const candidate: GradeThresholds = {
    minA: Number(raw?.minA ?? DEFAULT_GRADE_THRESHOLDS.minA),
    minB: Number(raw?.minB ?? DEFAULT_GRADE_THRESHOLDS.minB),
    minC: Number(raw?.minC ?? DEFAULT_GRADE_THRESHOLDS.minC),
  };
  return validateGradeThresholds(candidate).valid
    ? {
        minA: Math.round(candidate.minA),
        minB: Math.round(candidate.minB),
        minC: Math.round(candidate.minC),
      }
    : DEFAULT_GRADE_THRESHOLDS;
}

export function suggestGradeFromScore(
  score: number,
  thresholds: GradeThresholds = DEFAULT_GRADE_THRESHOLDS,
): EditorialGrade {
  const safeThresholds = sanitizeGradeThresholds(thresholds);
  const clamped = clampScore(score);
  if (clamped >= safeThresholds.minA) return 'A';
  if (clamped >= safeThresholds.minB) return 'B';
  if (clamped >= safeThresholds.minC) return 'C';
  return 'D';
}

export function mapLegacyStatusToWorkflow(
  status: string,
): EditorialWorkflowStatus {
  const upper = String(status || '').trim().toUpperCase();
  switch (upper) {
    case 'SUBMITTED':
      return 'SUBMITTED';
    case 'INITIAL_SCREENING':
      return 'INITIAL_SCREENING';
    case 'IN_REVIEW':
    case 'UNDER_REVIEW':
      return 'UNDER_REVIEW';
    case 'REVISION_REQUESTED':
      return 'REVISION_REQUESTED';
    case 'RESUBMITTED':
      return 'RESUBMITTED';
    case 'GRADED_A':
    case 'ACCEPTED':
      return 'ACCEPTED';
    case 'REJECTED':
    case 'GRADED_B_DECLINED':
      return 'REJECTED';
    case 'GRADED_B_OFFERED':
    case 'OFFERED_LIMENA_KARYA':
      return 'OFFERED_LIMENA_KARYA';
    case 'GRADED_B_ACCEPTED':
    case 'CONTRACT_PROCESS':
      return 'CONTRACT_PROCESS';
    case 'PUBLISHED':
    case 'COMPLETED':
      return 'COMPLETED';
    default:
      return 'SUBMITTED';
  }
}

export function getEditorialStatusMeta(status: string): {
  code: string;
  label: string;
  tone: 'neutral' | 'pustaka' | 'karya' | 'gold' | 'coral' | 'sky';
} {
  const upper = String(status || '').toUpperCase();
  switch (upper) {
    case 'SUBMITTED':
      return { code: 'SUBMITTED', label: 'Submitted · Diajukan', tone: 'sky' };
    case 'INITIAL_SCREENING':
      return {
        code: 'INITIAL_SCREENING',
        label: 'Initial Screening · Seleksi Awal',
        tone: 'sky',
      };
    case 'IN_REVIEW':
    case 'UNDER_REVIEW':
      return {
        code: 'UNDER_REVIEW',
        label: 'Under Review · Dalam Review',
        tone: 'pustaka',
      };
    case 'REVISION_REQUESTED':
      return {
        code: 'REVISION_REQUESTED',
        label: 'Revision Requested · Perlu Revisi',
        tone: 'gold',
      };
    case 'RESUBMITTED':
      return {
        code: 'RESUBMITTED',
        label: 'Resubmitted · Diajukan Ulang',
        tone: 'sky',
      };
    case 'GRADED_A':
    case 'ACCEPTED':
      return {
        code: 'ACCEPTED',
        label: 'Accepted · Diterima (Pustaka)',
        tone: 'karya',
      };
    case 'GRADED_B_OFFERED':
    case 'OFFERED_LIMENA_KARYA':
      return {
        code: 'OFFERED_LIMENA_KARYA',
        label: 'Offered Limena Karya',
        tone: 'gold',
      };
    case 'GRADED_B_ACCEPTED':
      return {
        code: 'CONTRACT_PROCESS',
        label: 'Disetujui · Jalur Limena Karya',
        tone: 'karya',
      };
    case 'GRADED_B_DECLINED':
      return {
        code: 'REJECTED',
        label: 'Penawaran Karya Ditolak Penulis',
        tone: 'neutral',
      };
    case 'CONTRACT_PROCESS':
      return {
        code: 'CONTRACT_PROCESS',
        label: 'Contract Process · Proses Kontrak',
        tone: 'pustaka',
      };
    case 'REJECTED':
      return { code: 'REJECTED', label: 'Rejected · Ditolak', tone: 'coral' };
    case 'PUBLISHED':
    case 'COMPLETED':
      return { code: 'COMPLETED', label: 'Completed · Selesai', tone: 'karya' };
    default:
      return { code: upper, label: status, tone: 'neutral' };
  }
}

export function getGradeDecisionMeta(grade: EditorialGrade): {
  label: string;
  targetStatus: EditorialWorkflowStatus;
  authorConsentStatus: 'NONE' | 'PENDING';
  description: string;
  autoCreateKaryaOrder: false;
} {
  switch (grade) {
    case 'A':
      return {
        label: 'Grade A · Lulus Kurasi Limena Pustaka',
        targetStatus: 'ACCEPTED',
        authorConsentStatus: 'NONE',
        description:
          'Dapat ditawarkan masuk penerbitan penuh Limena Pustaka dan berlanjut ke proses kontrak.',
        autoCreateKaryaOrder: false,
      };
    case 'B':
      return {
        label: 'Grade B · Tawarkan Limena Karya',
        targetStatus: 'OFFERED_LIMENA_KARYA',
        authorConsentStatus: 'PENDING',
        description:
          'Belum memenuhi standar kurasi Limena Pustaka. Dapat ditawarkan layanan Limena Karya apabila disetujui terpisah oleh penulis.',
        autoCreateKaryaOrder: false,
      };
    case 'C':
      return {
        label: 'Grade C · Perlu Revisi',
        targetStatus: 'REVISION_REQUESTED',
        authorConsentStatus: 'NONE',
        description:
          'Dikembalikan kepada penulis untuk perbaikan substansi, struktur, atau kesiapan naskah.',
        autoCreateKaryaOrder: false,
      };
    case 'D':
      return {
        label: 'Grade D · Ditolak',
        targetStatus: 'REJECTED',
        authorConsentStatus: 'NONE',
        description:
          'Naskah belum sesuai dengan arah kurasi penerbitan LIMENA saat ini.',
        autoCreateKaryaOrder: false,
      };
  }
}

export const ALLOWED_EDITORIAL_TRANSITIONS: Record<
  EditorialWorkflowStatus,
  readonly EditorialWorkflowStatus[]
> = {
  SUBMITTED: [
    'INITIAL_SCREENING',
    'UNDER_REVIEW',
    'REVISION_REQUESTED',
    'OFFERED_LIMENA_KARYA',
    'ACCEPTED',
    'REJECTED',
  ],
  INITIAL_SCREENING: [
    'UNDER_REVIEW',
    'REVISION_REQUESTED',
    'OFFERED_LIMENA_KARYA',
    'ACCEPTED',
    'REJECTED',
  ],
  UNDER_REVIEW: [
    'REVISION_REQUESTED',
    'OFFERED_LIMENA_KARYA',
    'ACCEPTED',
    'REJECTED',
    'CONTRACT_PROCESS',
  ],
  REVISION_REQUESTED: ['RESUBMITTED', 'UNDER_REVIEW', 'REJECTED'],
  RESUBMITTED: [
    'INITIAL_SCREENING',
    'UNDER_REVIEW',
    'REVISION_REQUESTED',
    'ACCEPTED',
    'OFFERED_LIMENA_KARYA',
    'REJECTED',
  ],
  ACCEPTED: ['CONTRACT_PROCESS', 'COMPLETED', 'UNDER_REVIEW'],
  OFFERED_LIMENA_KARYA: ['CONTRACT_PROCESS', 'RESUBMITTED', 'REJECTED'],
  CONTRACT_PROCESS: ['COMPLETED', 'RESUBMITTED', 'ACCEPTED'],
  REJECTED: ['RESUBMITTED', 'INITIAL_SCREENING'],
  COMPLETED: ['RESUBMITTED'],
};

export function validateStatusTransition(
  fromStatus: string,
  toStatus: EditorialWorkflowStatus,
): { allowed: boolean; error?: string } {
  const canonicalFrom = mapLegacyStatusToWorkflow(fromStatus);
  if (canonicalFrom === toStatus) {
    return { allowed: true };
  }
  const allowedTargets = ALLOWED_EDITORIAL_TRANSITIONS[canonicalFrom] ?? [];
  if (!allowedTargets.includes(toStatus)) {
    return {
      allowed: false,
      error: `Perpindahan status dari ${canonicalFrom} ke ${toStatus} tidak diizinkan.`,
    };
  }
  return { allowed: true };
}

export function filterNotesForAuthor<
  T extends { visibility?: string | null },
>(notes: readonly T[]): T[] {
  return notes.filter((n) => n.visibility === 'AUTHOR_FACING');
}

export function canResubmitKaryaToPustaka(input: {
  status: string;
  currentImprint?: string | null;
  grade?: string | null;
  authorConsentStatus?: string | null;
}): boolean {
  const upperStatus = String(input.status || '').toUpperCase();
  const upperImprint = String(input.currentImprint || '').toUpperCase();
  if (upperImprint === 'KARYA') return true;
  if (
    upperStatus === 'OFFERED_LIMENA_KARYA' ||
    upperStatus === 'GRADED_B_OFFERED' ||
    upperStatus === 'GRADED_B_ACCEPTED' ||
    upperStatus === 'GRADED_B_DECLINED'
  ) {
    return true;
  }
  return input.grade === 'B' && input.authorConsentStatus !== 'NONE';
}

export function validateImprintTransferRequest(input: {
  fromImprint: ImprintCode;
  toImprint: ImprintCode;
  reason: string;
  documentationNote: string;
}): { valid: boolean; error?: string } {
  if (input.fromImprint === input.toImprint) {
    return {
      valid: false,
      error: 'Imprint tujuan harus berbeda dari imprint saat ini.',
    };
  }
  if ((input.reason || '').trim().length < 10) {
    return {
      valid: false,
      error: 'Alasan perpindahan imprint wajib minimal 10 karakter.',
    };
  }
  if ((input.documentationNote || '').trim().length < 15) {
    return {
      valid: false,
      error:
        'Dokumentasi tertulis persetujuan perpindahan imprint wajib minimal 15 karakter.',
    };
  }
  return { valid: true };
}

export function getRecommendationLabel(rec: string | null | undefined): string {
  switch (rec) {
    case 'ACCEPT_PUSTAKA':
      return 'Rekomendasi Limena Pustaka';
    case 'OFFER_KARYA':
      return 'Rekomendasi Penawaran Limena Karya';
    case 'REQUEST_REVISION':
      return 'Rekomendasi Revisi Penulis';
    case 'REJECT':
      return 'Rekomendasi Tolak';
    default:
      return 'Belum Ada Rekomendasi';
  }
}

export function getNoteVisibilityMeta(visibility: string): {
  label: string;
  description: string;
  tone: 'pustaka' | 'karya' | 'gold' | 'coral' | 'neutral';
} {
  switch (visibility) {
    case 'AUTHOR_FACING':
      return {
        label: 'Untuk Penulis',
        description: 'Tampil di Portal Penulis pemilik naskah.',
        tone: 'karya',
      };
    case 'INTERNAL_EDITOR':
      return {
        label: 'Internal Editor',
        description: 'Hanya dapat dilihat dewan editor dan administrator.',
        tone: 'pustaka',
      };
    case 'ADMIN_ONLY':
      return {
        label: 'Khusus Administrator',
        description: 'Catatan rahasia administrator, tidak terlihat oleh penulis.',
        tone: 'coral',
      };
    default:
      return {
        label: visibility,
        description: '',
        tone: 'neutral',
      };
  }
}
