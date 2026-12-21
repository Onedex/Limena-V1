export type ProjectProgressStage =
  | 'BRIEF'
  | 'PREPARATION'
  | 'EXECUTION'
  | 'INTERNAL_REVIEW'
  | 'CLIENT_REVISION'
  | 'FINALIZATION'
  | 'HANDOVER';

export interface ProjectProgressStageMeta {
  id: ProjectProgressStage;
  label: string;
  description: string;
  order: number;
  progressPct: number;
}

export const PROJECT_PROGRESS_STAGES: readonly ProjectProgressStageMeta[] = [
  {
    id: 'BRIEF',
    label: 'Brief',
    description: 'Pengumpulan brief, dokumen awal, dan penyelarasan target proyek.',
    order: 1,
    progressPct: 10,
  },
  {
    id: 'PREPARATION',
    label: 'Persiapan',
    description: 'Penjadwalan tim editorial, riset, dan penyiapan materi kerja.',
    order: 2,
    progressPct: 25,
  },
  {
    id: 'EXECUTION',
    label: 'Pengerjaan',
    description: 'Pelaksanaan inti layanan sesuai lingkup kontrak yang disetujui.',
    order: 3,
    progressPct: 50,
  },
  {
    id: 'INTERNAL_REVIEW',
    label: 'Review internal',
    description: 'Pemeriksaan mutu menyeluruh oleh editor senior Limena Karya.',
    order: 4,
    progressPct: 68,
  },
  {
    id: 'CLIENT_REVISION',
    label: 'Revisi pelanggan',
    description: 'Peninjauan draf oleh pelanggan dan penyempurnaan sesuai kuota revisi kontrak.',
    order: 5,
    progressPct: 80,
  },
  {
    id: 'FINALIZATION',
    label: 'Finalisasi',
    description: 'Penguncian berkas final, pengecekan teknis akhir, dan pengemasan.',
    order: 6,
    progressPct: 92,
  },
  {
    id: 'HANDOVER',
    label: 'Penyerahan hasil',
    description: 'Seluruh deliverables final diserahkan dan disetujui pelanggan.',
    order: 7,
    progressPct: 100,
  },
] as const;

export const PROJECT_PROGRESS_STAGE_IDS = PROJECT_PROGRESS_STAGES.map((s) => s.id) as [
  ProjectProgressStage,
  ...ProjectProgressStage[],
];

export function getProjectProgressStageMeta(stage: string): ProjectProgressStageMeta {
  return (
    PROJECT_PROGRESS_STAGES.find((s) => s.id === stage) ?? PROJECT_PROGRESS_STAGES[0]
  );
}

export function getProgressPctForStage(stage: string): number {
  return getProjectProgressStageMeta(stage).progressPct;
}

export function getDeliverableStatusMeta(status: string): {
  label: string;
  tone: 'neutral' | 'pustaka' | 'karya' | 'gold' | 'coral';
} {
  switch (status) {
    case 'PENDING_APPROVAL':
      return { label: 'Menunggu Persetujuan', tone: 'gold' };
    case 'APPROVED':
      return { label: 'Disetujui', tone: 'karya' };
    case 'REVISION_REQUESTED':
      return { label: 'Revisi Diminta', tone: 'coral' };
    default:
      return { label: status, tone: 'neutral' };
  }
}

export function validateDeliverableResponse(params: {
  deliverableStatus: string;
  decision: 'APPROVE' | 'REQUEST_REVISION';
  feedback?: string | null;
  revisionsUsed: number;
  revisionLimit: number;
}): { valid: boolean; error?: string } {
  if (params.deliverableStatus === 'APPROVED') {
    return {
      valid: false,
      error: 'Deliverable ini sudah disetujui dan terkunci.',
    };
  }
  if (params.decision === 'REQUEST_REVISION') {
    if (params.revisionsUsed >= params.revisionLimit) {
      return {
        valid: false,
        error: `Kuota revisi sesuai kontrak (${params.revisionLimit} putaran) telah habis. Hubungi tim Limena Karya untuk adendum revisi tambahan.`,
      };
    }
    if (!params.feedback || params.feedback.trim().length < 5) {
      return {
        valid: false,
        error: 'Tuliskan rincian revisi yang diminta minimal 5 karakter.',
      };
    }
  }
  return { valid: true };
}

const ALLOWED_PROJECT_DOC_EXT = new Set([
  '.pdf',
  '.docx',
  '.doc',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.xlsx',
  '.pptx',
  '.txt',
]);

const ALLOWED_PROJECT_DOC_MIME_PREFIXES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument',
  'application/msword',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
];

export function isAllowedProjectDocumentFile(
  fileName: string,
  mimeType: string,
): boolean {
  const lowerName = (fileName || '').trim().toLowerCase();
  const extMatch = Array.from(ALLOWED_PROJECT_DOC_EXT).some((ext) =>
    lowerName.endsWith(ext),
  );
  if (!extMatch) return false;
  const lowerMime = (mimeType || '').trim().toLowerCase();
  if (!lowerMime) return true;
  return (
    ALLOWED_PROJECT_DOC_MIME_PREFIXES.some((prefix) =>
      lowerMime.startsWith(prefix),
    ) || lowerMime === 'application/octet-stream'
  );
}

export function canAccessPrivateProjectAsset(params: {
  actorId: number;
  actorRole: string;
  actorPermissions: readonly string[];
  assetUploadedByUserId: number | null;
  projectOwnerUserId?: number | null;
}): boolean {
  if (params.assetUploadedByUserId && params.assetUploadedByUserId === params.actorId) {
    return true;
  }
  if (params.projectOwnerUserId && params.projectOwnerUserId === params.actorId) {
    return true;
  }
  if (params.actorRole === 'ADMIN') {
    return true;
  }
  const authorizedPerms = new Set([
    'quotations:issue',
    'production:read',
    'production:update',
    'payments:verify',
    'submissions:read',
  ]);
  return params.actorPermissions.some((perm) => authorizedPerms.has(perm));
}

export function sanitizeDownloadFilename(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() || 'dokumen';
  return base.replace(/[\r\n"]/g, '').replace(/[^\w.\- ()]/g, '_').slice(0, 140) || 'dokumen';
}

export function parseDefaultRevisionLimitFromContract(
  revisionTerms?: string | null,
): number {
  if (!revisionTerms) return 2;
  const match = revisionTerms.match(/\b(\d+)\s*(?:\([a-z]+\))?\s*(?:putaran|kali|x)\b/i);
  if (match) {
    const parsed = Number(match[1]);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 10) {
      return parsed;
    }
  }
  return 2;
}
