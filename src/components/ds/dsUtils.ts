export type StatusTone =
  | 'neutral'
  | 'pustaka'
  | 'karya'
  | 'gold'
  | 'coral'
  | 'sky';

export interface StatusDescriptor {
  label: string;
  tone: StatusTone;
}

const STATUS_MAP: Record<string, StatusDescriptor> = {
  SUBMITTED: { label: 'Menunggu Kurasi', tone: 'sky' },
  IN_REVIEW: { label: 'Sedang Dikurasi', tone: 'pustaka' },
  GRADED_A: { label: 'Grade A · Pustaka', tone: 'pustaka' },
  GRADED_B_OFFERED: { label: 'Grade B · Tawaran Karya', tone: 'gold' },
  GRADED_B_ACCEPTED: { label: 'Grade B · Disetujui', tone: 'karya' },
  GRADED_B_DECLINED: { label: 'Grade B · Ditolak Penulis', tone: 'neutral' },
  REVISION_REQUESTED: { label: 'Grade C · Perlu Revisi', tone: 'gold' },
  REJECTED: { label: 'Ditolak / Belum Lolos', tone: 'coral' },
  PUBLISHED: { label: 'Terbit', tone: 'karya' },
  REQUESTED: { label: 'Permintaan Masuk', tone: 'sky' },
  UNDER_REVIEW: { label: 'Ditinjau Redaksi', tone: 'pustaka' },
  QUOTED: { label: 'Quotation Terbit', tone: 'gold' },
  QUOTATION_APPROVED: { label: 'Quotation Disetujui', tone: 'karya' },
  CONTRACTED: { label: 'Kontrak Aktif', tone: 'pustaka' },
  INVOICED: { label: 'Menunggu Pembayaran', tone: 'gold' },
  AWAITING_VERIFICATION: { label: 'Verifikasi Admin', tone: 'gold' },
  PAID: { label: 'Lunas', tone: 'karya' },
  UNPAID: { label: 'Belum Dibayar', tone: 'coral' },
  PRINTING: { label: 'Proses Cetak', tone: 'pustaka' },
  IN_PROGRESS: { label: 'Dalam Pengerjaan', tone: 'pustaka' },
  COMPLETED: { label: 'Selesai', tone: 'karya' },
  SIGNED: { label: 'Ditandatangani', tone: 'karya' },
  ACTIVE: { label: 'Aktif', tone: 'pustaka' },
  ACCRUED: { label: 'Tercatat', tone: 'sky' },
};

export function resolveStatusDescriptor(
  status: string,
  customLabel?: string,
  customTone?: StatusTone,
): StatusDescriptor {
  const mapped = STATUS_MAP[status.toUpperCase()];
  return {
    label: customLabel || mapped?.label || status,
    tone: customTone || mapped?.tone || 'neutral',
  };
}

export function getPaginationRange(
  currentPage: number,
  totalPages: number,
  siblingCount = 1,
): Array<number | 'ellipsis'> {
  if (totalPages <= 1) return [1];
  if (totalPages <= 3 + siblingCount * 2) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const clamped = Math.min(Math.max(1, currentPage), totalPages);
  const pages: Array<number | 'ellipsis'> = [];

  const leftSibling = Math.max(2, clamped - siblingCount);
  const rightSibling = Math.min(totalPages - 1, clamped + siblingCount);

  pages.push(1);
  if (leftSibling > 3) {
    pages.push('ellipsis');
  } else if (leftSibling === 3) {
    pages.push(2);
  }

  for (let p = leftSibling; p <= rightSibling; p += 1) {
    if (p > 1 && p < totalPages) {
      pages.push(p);
    }
  }

  if (rightSibling < totalPages - 2) {
    pages.push('ellipsis');
  } else if (rightSibling === totalPages - 2) {
    pages.push(totalPages - 1);
  }

  pages.push(totalPages);

  return pages;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
