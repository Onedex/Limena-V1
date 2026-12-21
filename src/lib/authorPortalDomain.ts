export type ManuscriptSubmissionState =
  | 'COMPLETED'
  | 'DRAFT'
  | 'IN_PROGRESS'
  | 'OUTLINE';

export interface AuthorSocialLinks {
  website?: string;
  instagram?: string;
  linkedin?: string;
  x?: string;
  goodreads?: string;
}

export interface ProductionMilestone {
  stage: string;
  label: string;
  targetDate: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'DONE';
}

export const ALLOWED_DOCUMENT_EXTENSIONS = ['.pdf', '.docx', '.doc'] as const;
export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
] as const;

export const ALLOWED_AVATAR_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

export function isAllowedDocumentFile(
  originalName: string,
  mimeType: string,
): boolean {
  const lowerName = (originalName || '').trim().toLowerCase();
  const extOk = ALLOWED_DOCUMENT_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext),
  );
  if (!extOk) return false;
  const normalizedMime = (mimeType || '').trim().toLowerCase();
  if (!normalizedMime || normalizedMime === 'application/octet-stream') {
    return true;
  }
  return (ALLOWED_DOCUMENT_MIME_TYPES as readonly string[]).includes(
    normalizedMime,
  );
}

export function isAllowedAvatarFile(
  originalName: string,
  mimeType: string,
): boolean {
  const lowerName = (originalName || '').trim().toLowerCase();
  const extOk = ['.png', '.jpg', '.jpeg', '.webp'].some((ext) =>
    lowerName.endsWith(ext),
  );
  if (!extOk) return false;
  return (ALLOWED_AVATAR_MIME_TYPES as readonly string[]).includes(
    (mimeType || '').trim().toLowerCase(),
  );
}

export function isSafeHttpUrl(url: string | undefined | null): boolean {
  if (!url || !url.trim()) return true;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export interface AuthorDashboardMetrics {
  totalSubmissions: number;
  inReviewCount: number;
  revisionRequiredCount: number;
  acceptedCount: number;
  inProductionCount: number;
  publishedBooksCount: number;
}

export function computeAuthorDashboardMetrics(input: {
  manuscriptStatuses: string[];
  productionStages: string[];
  publishedBooksCount: number;
}): AuthorDashboardMetrics {
  let inReviewCount = 0;
  let revisionRequiredCount = 0;
  let acceptedCount = 0;

  for (const rawStatus of input.manuscriptStatuses) {
    const status = String(rawStatus || '').toUpperCase();
    if (
      status === 'SUBMITTED' ||
      status === 'INITIAL_SCREENING' ||
      status === 'IN_REVIEW' ||
      status === 'UNDER_REVIEW' ||
      status === 'RESUBMITTED'
    ) {
      inReviewCount += 1;
    } else if (status === 'REVISION_REQUESTED') {
      revisionRequiredCount += 1;
    } else if (
      status === 'GRADED_A' ||
      status === 'ACCEPTED' ||
      status === 'CONTRACT_PROCESS' ||
      status === 'GRADED_B_ACCEPTED' ||
      status === 'PUBLISHED' ||
      status === 'COMPLETED'
    ) {
      acceptedCount += 1;
    }
  }

  const inProductionCount = input.productionStages.filter(
    (stage) => String(stage || '').toUpperCase() !== 'DISTRIBUTION_READY',
  ).length;

  return {
    totalSubmissions: input.manuscriptStatuses.length,
    inReviewCount,
    revisionRequiredCount,
    acceptedCount,
    inProductionCount,
    publishedBooksCount: Math.max(0, Math.floor(input.publishedBooksCount)),
  };
}

export function calculateNetRoyalty(input: {
  grossRevenueIdr: number;
  royaltyPct: number;
  contractDeductionIdr?: number;
}): {
  grossRoyaltyIdr: number;
  contractDeductionIdr: number;
  netRoyaltyIdr: number;
} {
  const grossRev = Math.max(0, Math.round(input.grossRevenueIdr || 0));
  const pct = Math.max(0, Math.min(100, input.royaltyPct || 0));
  const grossRoyaltyIdr = Math.round((grossRev * pct) / 100);
  const deduction = Math.max(
    0,
    Math.min(grossRoyaltyIdr, Math.round(input.contractDeductionIdr || 0)),
  );
  return {
    grossRoyaltyIdr,
    contractDeductionIdr: deduction,
    netRoyaltyIdr: Math.max(0, grossRoyaltyIdr - deduction),
  };
}

export function getAuthorFacingStatusMeta(status: string): {
  label: string;
  tone: 'neutral' | 'pustaka' | 'karya' | 'gold' | 'coral' | 'sky';
} {
  switch (status) {
    case 'SUBMITTED':
      return { label: 'Terkirim · Menunggu Review', tone: 'sky' };
    case 'INITIAL_SCREENING':
      return { label: 'Seleksi Awal Redaksi', tone: 'sky' };
    case 'IN_REVIEW':
    case 'UNDER_REVIEW':
      return { label: 'Sedang Direview Editor', tone: 'pustaka' };
    case 'REVISION_REQUESTED':
      return { label: 'Perlu Revisi', tone: 'gold' };
    case 'RESUBMITTED':
      return { label: 'Diajukan Ulang · Menunggu Review Baru', tone: 'sky' };
    case 'GRADED_A':
    case 'ACCEPTED':
      return { label: 'Diterima · Limena Pustaka', tone: 'karya' };
    case 'GRADED_B_OFFERED':
    case 'OFFERED_LIMENA_KARYA':
      return { label: 'Ditawarkan · Limena Karya', tone: 'gold' };
    case 'GRADED_B_ACCEPTED':
      return { label: 'Diterima · Jalur Limena Karya', tone: 'karya' };
    case 'CONTRACT_PROCESS':
      return { label: 'Proses Kontrak & Produksi', tone: 'pustaka' };
    case 'GRADED_B_DECLINED':
      return { label: 'Penawaran Limena Karya Ditolak', tone: 'neutral' };
    case 'REJECTED':
      return { label: 'Belum Memenuhi Kurasi', tone: 'coral' };
    case 'PUBLISHED':
      return { label: 'Telah Terbit', tone: 'karya' };
    case 'COMPLETED':
      return { label: 'Selesai / Terbit', tone: 'karya' };
    default:
      return { label: status, tone: 'neutral' };
  }
}

export function getProductionStageLabel(stage: string): string {
  switch (stage) {
    case 'EDITING':
      return 'Penyuntingan';
    case 'LAYOUT_TYPESETTING':
      return 'Tata Letak & Typesetting';
    case 'COVER_DESIGN':
      return 'Desain Sampul';
    case 'ISBN_ADMIN':
      return 'Administrasi ISBN';
    case 'PRINTING':
      return 'Percetakan';
    case 'DISTRIBUTION_READY':
      return 'Siap Distribusi / Terbit';
    default:
      return stage;
  }
}

export function getBookFormatLabel(format: string): string {
  switch (format) {
    case 'HARDCOVER':
      return 'Hardcover';
    case 'PAPERBACK':
      return 'Softcover';
    case 'EPUB':
      return 'E-Book (EPUB)';
    case 'PDF':
      return 'E-Book (PDF)';
    default:
      return format || 'Softcover';
  }
}

export function buildDefaultMilestones(
  currentStage: string,
  createdAtIso?: string,
): ProductionMilestone[] {
  const baseDate = createdAtIso ? new Date(createdAtIso) : new Date();
  const baseMs = Number.isNaN(baseDate.getTime())
    ? Date.now()
    : baseDate.getTime();
  const steps: Array<{ stage: string; label: string; offsetDays: number }> = [
    { stage: 'EDITING', label: 'Penyuntingan & Proofread', offsetDays: 14 },
    {
      stage: 'LAYOUT_TYPESETTING',
      label: 'Tata Letak & Typesetting',
      offsetDays: 28,
    },
    { stage: 'COVER_DESIGN', label: 'Desain Sampul Final', offsetDays: 38 },
    { stage: 'ISBN_ADMIN', label: 'Pendaftaran ISBN & Legalitas', offsetDays: 48 },
    { stage: 'PRINTING', label: 'Uji Cetak & Produksi', offsetDays: 62 },
    {
      stage: 'DISTRIBUTION_READY',
      label: 'Terbit & Siap Distribusi',
      offsetDays: 75,
    },
  ];
  const currentIdx = Math.max(
    0,
    steps.findIndex((s) => s.stage === currentStage),
  );
  return steps.map((s, idx) => ({
    stage: s.stage,
    label: s.label,
    targetDate: new Date(baseMs + s.offsetDays * 86400000)
      .toISOString()
      .slice(0, 10),
    status:
      idx < currentIdx || currentStage === 'DISTRIBUTION_READY'
        ? 'DONE'
        : idx === currentIdx
          ? 'IN_PROGRESS'
          : 'PENDING',
  }));
}

export function isResourceOwnedByUser(
  ownerUserId: number | null | undefined,
  currentUserId: number | null | undefined,
): boolean {
  if (!ownerUserId || !currentUserId) return false;
  return Number(ownerUserId) === Number(currentUserId);
}
