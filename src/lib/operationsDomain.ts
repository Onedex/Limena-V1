export const SCOUTING_STATUSES = [
  'IDENTIFIED',
  'UNDER_REVIEW',
  'EVALUATED',
  'OFFERED',
  'ACCEPTED',
  'REJECTED',
  'ACTIVE_WRITER',
  'INACTIVE_WRITER',
] as const;

export type ScoutingStatus = (typeof SCOUTING_STATUSES)[number];

export const SCOUTING_STATUS_LABELS: Record<ScoutingStatus, string> = {
  IDENTIFIED: 'Kandidat Diidentifikasi',
  UNDER_REVIEW: 'Dalam Peninjauan',
  EVALUATED: 'Dievaluasi',
  OFFERED: 'Penawaran Dikirim',
  ACCEPTED: 'Diterima Kandidat',
  REJECTED: 'Ditolak',
  ACTIVE_WRITER: 'Akun Penulis Aktif',
  INACTIVE_WRITER: 'Akun Penulis Nonaktif',
};

const ALLOWED_SCOUTING_TRANSITIONS: Record<ScoutingStatus, readonly ScoutingStatus[]> = {
  IDENTIFIED: ['UNDER_REVIEW', 'EVALUATED', 'REJECTED'],
  UNDER_REVIEW: ['EVALUATED', 'REJECTED'],
  EVALUATED: ['OFFERED', 'REJECTED', 'UNDER_REVIEW'],
  OFFERED: ['ACCEPTED', 'REJECTED'],
  ACCEPTED: ['ACTIVE_WRITER', 'INACTIVE_WRITER'],
  REJECTED: ['UNDER_REVIEW'],
  ACTIVE_WRITER: ['INACTIVE_WRITER'],
  INACTIVE_WRITER: ['ACTIVE_WRITER'],
};

export function validateScoutingTransition(
  currentStatus: string,
  nextStatus: ScoutingStatus,
): { valid: boolean; error?: string } {
  const current = currentStatus as ScoutingStatus;
  if (current === nextStatus) {
    return { valid: true };
  }
  const allowed = ALLOWED_SCOUTING_TRANSITIONS[current] ?? [];
  if (!allowed.includes(nextStatus)) {
    return {
      valid: false,
      error: `Perubahan status scouting dari "${SCOUTING_STATUS_LABELS[current] ?? current}" ke "${SCOUTING_STATUS_LABELS[nextStatus] ?? nextStatus}" tidak diizinkan.`,
    };
  }
  return { valid: true };
}

export function validateSeparateWriterEmail(
  customerEmail: string,
  writerEmail: string,
): { valid: boolean; error?: string } {
  const normalizedCustomer = (customerEmail || '').trim().toLowerCase();
  const normalizedWriter = (writerEmail || '').trim().toLowerCase();
  if (!normalizedWriter || !normalizedWriter.includes('@')) {
    return { valid: false, error: 'Email akun Writer baru wajib valid.' };
  }
  if (normalizedCustomer === normalizedWriter) {
    return {
      valid: false,
      error:
        'Akun Writer wajib menggunakan email yang berbeda dari akun Customer (Customer dan Writer harus tetap menjadi dua akun terpisah).',
    };
  }
  return { valid: true };
}

export const WRITER_ASSIGNMENT_STATUSES = [
  'ASSIGNED',
  'IN_PROGRESS',
  'SUBMITTED',
  'REVISION_REQUESTED',
  'APPROVED',
  'COMPLETED',
  'CANCELLED',
] as const;

export type WriterAssignmentStatus = (typeof WRITER_ASSIGNMENT_STATUSES)[number];

export const WRITER_ASSIGNMENT_LABELS: Record<WriterAssignmentStatus, string> = {
  ASSIGNED: 'Ditugaskan',
  IN_PROGRESS: 'Sedang Dikerjakan',
  SUBMITTED: 'Draf Dikirim ke Editor',
  REVISION_REQUESTED: 'Perlu Revisi',
  APPROVED: 'Disetujui Editor',
  COMPLETED: 'Selesai',
  CANCELLED: 'Dibatalkan',
};

export function validateWriterSubmissionUpload(params: {
  assignmentStatus: string;
  title: string;
  fileAssetId?: number | null;
}): { valid: boolean; error?: string } {
  if (params.assignmentStatus === 'CANCELLED' || params.assignmentStatus === 'COMPLETED') {
    return {
      valid: false,
      error: 'Penugasan yang sudah selesai atau dibatalkan tidak dapat menerima pengiriman draf baru.',
    };
  }
  if (!params.title || params.title.trim().length < 3) {
    return {
      valid: false,
      error: 'Judul pengiriman naskah minimal 3 karakter.',
    };
  }
  if (!params.fileAssetId || params.fileAssetId <= 0) {
    return {
      valid: false,
      error: 'Lampirkan berkas draf naskah (PDF atau DOCX) terlebih dahulu.',
    };
  }
  return { valid: true };
}

export interface WriterAssignmentFinanceInput {
  honorariumIdr: number;
  commissionAmountIdr: number;
  honorariumStatus: string;
}

export function computeWriterEarningsSummary(
  assignments: readonly WriterAssignmentFinanceInput[],
  royaltyLedgerRows: ReadonlyArray<{ amountIdr: number; status: string }>,
): {
  totalHonorariumIdr: number;
  paidHonorariumIdr: number;
  pendingHonorariumIdr: number;
  totalRoyaltyIdr: number;
  paidRoyaltyIdr: number;
  pendingRoyaltyIdr: number;
  grandTotalEarnedIdr: number;
} {
  let totalHonorariumIdr = 0;
  let paidHonorariumIdr = 0;
  let pendingHonorariumIdr = 0;
  for (const a of assignments) {
    const gross = Math.max(0, Number(a.honorariumIdr || 0) + Number(a.commissionAmountIdr || 0));
    totalHonorariumIdr += gross;
    if (a.honorariumStatus === 'PAID') {
      paidHonorariumIdr += gross;
    } else {
      pendingHonorariumIdr += gross;
    }
  }

  let totalRoyaltyIdr = 0;
  let paidRoyaltyIdr = 0;
  let pendingRoyaltyIdr = 0;
  for (const r of royaltyLedgerRows) {
    const amt = Math.max(0, Number(r.amountIdr || 0));
    totalRoyaltyIdr += amt;
    if (r.status === 'PAID') {
      paidRoyaltyIdr += amt;
    } else {
      pendingRoyaltyIdr += amt;
    }
  }

  return {
    totalHonorariumIdr,
    paidHonorariumIdr,
    pendingHonorariumIdr,
    totalRoyaltyIdr,
    paidRoyaltyIdr,
    pendingRoyaltyIdr,
    grandTotalEarnedIdr: totalHonorariumIdr + totalRoyaltyIdr,
  };
}

export interface FinanceLedgerRowInput {
  direction: string;
  category: string;
  amountIdr: number;
  status: string;
}

export function computeFinanceLedgerSummary(
  transactions: readonly FinanceLedgerRowInput[],
): {
  totalIncomeIdr: number;
  totalExpenseIdr: number;
  netBalanceIdr: number;
  writerHonorariumPaidIdr: number;
  writerHonorariumPendingIdr: number;
  productionAndPrintingIdr: number;
  editorCommissionIdr: number;
} {
  let totalIncomeIdr = 0;
  let totalExpenseIdr = 0;
  let writerHonorariumPaidIdr = 0;
  let writerHonorariumPendingIdr = 0;
  let productionAndPrintingIdr = 0;
  let editorCommissionIdr = 0;

  for (const tx of transactions) {
    const amt = Math.max(0, Number(tx.amountIdr || 0));
    if (tx.direction === 'INCOME') {
      totalIncomeIdr += amt;
    } else {
      totalExpenseIdr += amt;
      if (tx.category === 'WRITER_HONORARIUM') {
        if (tx.status === 'PAID') writerHonorariumPaidIdr += amt;
        else writerHonorariumPendingIdr += amt;
      } else if (tx.category === 'PRODUCTION_COST' || tx.category === 'PRINTING_COST') {
        productionAndPrintingIdr += amt;
      } else if (tx.category === 'EDITOR_COMMISSION') {
        editorCommissionIdr += amt;
      }
    }
  }

  return {
    totalIncomeIdr,
    totalExpenseIdr,
    netBalanceIdr: totalIncomeIdr - totalExpenseIdr,
    writerHonorariumPaidIdr,
    writerHonorariumPendingIdr,
    productionAndPrintingIdr,
    editorCommissionIdr,
  };
}

export const CERTIFICATE_TYPES = [
  { id: 'PUBLICATION_DIGITAL', label: 'Sertifikat Penerbitan Digital' },
  { id: 'PUBLICATION_PHYSICAL', label: 'Sertifikat Penerbitan Cetak/Fisik' },
  { id: 'HKI_COPYRIGHT', label: 'Sertifikat Hak Cipta / HKI' },
  { id: 'WRITER_APPRECIATION', label: 'Sertifikat Apresiasi Penulis' },
] as const;

export const CERTIFICATE_TEMPLATES = [
  { id: 'CLASSIC_OBSIDIAN', label: 'Obsidian & Gold Editorial' },
  { id: 'MAROON_HERITAGE', label: 'Maroon Menara Nalar' },
  { id: 'MINIMAL_IVORY', label: 'Ivory Minimalis Swiss' },
] as const;

export function formatCertificateNumber(
  certificateType: string,
  year: number,
  seqOrRandom: string,
): string {
  const prefix =
    certificateType === 'HKI_COPYRIGHT'
      ? 'HKI'
      : certificateType === 'PUBLICATION_PHYSICAL'
        ? 'SER-FIS'
        : certificateType === 'WRITER_APPRECIATION'
          ? 'SER-WRT'
          : 'SER-DIG';
  return `LMN-${prefix}-${year}-${seqOrRandom.toUpperCase()}`;
}
