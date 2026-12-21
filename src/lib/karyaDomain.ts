export type KaryaWorkflowStage =
  | 'REQUEST'
  | 'REVIEW'
  | 'QUOTATION'
  | 'APPROVAL'
  | 'CONTRACT'
  | 'INVOICE'
  | 'PAYMENT'
  | 'PRODUCTION';

export interface KaryaWorkflowStageMeta {
  id: KaryaWorkflowStage;
  label: string;
  description: string;
  order: number;
}

export const KARYA_WORKFLOW_STAGES: readonly KaryaWorkflowStageMeta[] = [
  { id: 'REQUEST', label: 'Request', description: 'Permintaan layanan dikirim pelanggan', order: 1 },
  { id: 'REVIEW', label: 'Review', description: 'Tim Limena Karya meninjau kebutuhan proyek', order: 2 },
  { id: 'QUOTATION', label: 'Quotation', description: 'Penawaran harga dan item dikirim', order: 3 },
  { id: 'APPROVAL', label: 'Approval', description: 'Pelanggan menyetujui quotation', order: 4 },
  { id: 'CONTRACT', label: 'Contract', description: 'Kontrak digital ditinjau dan disepakati', order: 5 },
  { id: 'INVOICE', label: 'Invoice', description: 'Tagihan resmi diterbitkan', order: 6 },
  { id: 'PAYMENT', label: 'Payment', description: 'Pembayaran dikonfirmasi & diverifikasi', order: 7 },
  { id: 'PRODUCTION', label: 'Production', description: 'Proyek layanan dikerjakan hingga selesai', order: 8 },
] as const;

export const KARYA_REQUEST_STATUSES = [
  'REQUESTED',
  'UNDER_REVIEW',
  'QUOTED',
  'QUOTATION_REVISION_REQUESTED',
  'QUOTATION_APPROVED',
  'QUOTATION_REJECTED',
  'CONTRACT_DRAFT',
  'CONTRACT_SIGNED',
  'CONTRACTED',
  'INVOICED',
  'PAYMENT_SUBMITTED',
  'PAID',
  'IN_PROGRESS',
  'COMPLETED',
] as const;

export type KaryaRequestStatus = (typeof KARYA_REQUEST_STATUSES)[number];

export interface QuotationLineItemInput {
  itemType?: 'SERVICE' | 'PACKAGE' | 'ADDON' | 'FEE';
  description: string;
  quantity: number;
  unitPriceIdr: number;
}

export interface QuotationCalculationResult {
  items: Array<{
    itemType: 'SERVICE' | 'PACKAGE' | 'ADDON' | 'FEE';
    description: string;
    quantity: number;
    unitPriceIdr: number;
    subtotalIdr: number;
  }>;
  subtotalIdr: number;
  discountIdr: number;
  totalIdr: number;
}

export function calculateQuotationTotals(
  rawItems: QuotationLineItemInput[],
  rawDiscountIdr = 0,
): QuotationCalculationResult {
  const items = rawItems
    .filter((item) => item.description.trim().length > 0)
    .map((item) => {
      const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
      const unitPriceIdr = Math.max(0, Math.round(Number(item.unitPriceIdr) || 0));
      return {
        itemType: item.itemType ?? 'SERVICE',
        description: item.description.trim(),
        quantity,
        unitPriceIdr,
        subtotalIdr: quantity * unitPriceIdr,
      };
    });

  const subtotalIdr = items.reduce((sum, item) => sum + item.subtotalIdr, 0);
  const clampedDiscount = Math.min(
    subtotalIdr,
    Math.max(0, Math.round(Number(rawDiscountIdr) || 0)),
  );
  const totalIdr = Math.max(0, subtotalIdr - clampedDiscount);

  return {
    items,
    subtotalIdr,
    discountIdr: clampedDiscount,
    totalIdr,
  };
}

export function isQuotationExpired(validUntilIso: string, nowDate?: Date): boolean {
  if (!validUntilIso) return false;
  const end = new Date(`${validUntilIso.slice(0, 10)}T23:59:59.999Z`);
  if (Number.isNaN(end.getTime())) return false;
  const now = nowDate ?? new Date();
  return now.getTime() > end.getTime();
}

export function mapRequestStatusToWorkflowStage(status: string): KaryaWorkflowStage {
  switch (status) {
    case 'REQUESTED':
      return 'REQUEST';
    case 'UNDER_REVIEW':
    case 'QUOTATION_REVISION_REQUESTED':
      return 'REVIEW';
    case 'QUOTED':
    case 'QUOTATION_REJECTED':
      return 'QUOTATION';
    case 'QUOTATION_APPROVED':
      return 'APPROVAL';
    case 'CONTRACT_DRAFT':
    case 'CONTRACT_SIGNED':
    case 'CONTRACTED':
      return 'CONTRACT';
    case 'INVOICED':
      return 'INVOICE';
    case 'PAYMENT_SUBMITTED':
      return 'PAYMENT';
    case 'PAID':
    case 'IN_PROGRESS':
    case 'COMPLETED':
      return 'PRODUCTION';
    default:
      return 'REQUEST';
  }
}

export function getKaryaStatusMeta(status: string): {
  label: string;
  tone: 'karya' | 'pustaka' | 'gold' | 'coral' | 'neutral';
  stage: KaryaWorkflowStage;
} {
  const stage = mapRequestStatusToWorkflowStage(status);
  switch (status) {
    case 'REQUESTED':
      return { label: 'Permintaan Diterima', tone: 'neutral', stage };
    case 'UNDER_REVIEW':
      return { label: 'Sedang Ditinjau', tone: 'pustaka', stage };
    case 'QUOTED':
      return { label: 'Quotation Dikirim', tone: 'gold', stage };
    case 'QUOTATION_REVISION_REQUESTED':
      return { label: 'Minta Penyesuaian', tone: 'gold', stage };
    case 'QUOTATION_APPROVED':
      return { label: 'Quotation Disetujui', tone: 'karya', stage };
    case 'QUOTATION_REJECTED':
      return { label: 'Quotation Ditolak', tone: 'coral', stage };
    case 'CONTRACT_DRAFT':
      return { label: 'Kontrak Menunggu Persetujuan', tone: 'gold', stage };
    case 'CONTRACT_SIGNED':
    case 'CONTRACTED':
      return { label: 'Kontrak Ditandatangani', tone: 'karya', stage };
    case 'INVOICED':
      return { label: 'Menunggu Pembayaran', tone: 'gold', stage };
    case 'PAYMENT_SUBMITTED':
      return { label: 'Verifikasi Pembayaran', tone: 'pustaka', stage };
    case 'PAID':
      return { label: 'Pembayaran Lunas', tone: 'karya', stage };
    case 'IN_PROGRESS':
      return { label: 'Dalam Pengerjaan', tone: 'pustaka', stage };
    case 'COMPLETED':
      return { label: 'Selesai', tone: 'karya', stage };
    default:
      return { label: status, tone: 'neutral', stage };
  }
}

export function isGhostwritingService(service: {
  code?: string | null;
  slug?: string | null;
  name?: string | null;
}): boolean {
  const hay = `${service.code ?? ''} ${service.slug ?? ''} ${service.name ?? ''}`.toLowerCase();
  return (
    hay.includes('ghostwriting') ||
    hay.includes('lk-gw') ||
    hay.includes('narakarya') ||
    hay.includes('lk-nrk') ||
    hay.includes('lk-cmb')
  );
}

export type CopyrightTransferMode =
  | 'EXPLICIT_WRITTEN_TRANSFER_AFTER_FULL_PAYMENT'
  | 'SHARED_LICENSE_NEGOTIATED'
  | 'RETAINED_BY_WRITER_UNTIL_AGREED';

export interface GhostwritingContractClauses {
  copyrightHolder: string;
  copyrightTransferMode: CopyrightTransferMode;
  manuscriptOwnership: string;
  authorCredit: string;
  confidentialityDetail: string;
  clientMaterialUsage: string;
  revisionLimit: string;
  paymentSchedule: string;
  terminationTerms: string;
}

export interface ServiceContractClauses {
  scope: string;
  rightsAndObligations: string;
  timeline: string;
  fees: string;
  paymentTerms: string;
  revisionTerms: string;
  confidentiality: string;
  termination: string;
  ghostwriting?: GhostwritingContractClauses;
}

export function buildDefaultContractClauses(params: {
  projectTitle: string;
  serviceName: string;
  scopeSummary: string;
  estimatedDays: number;
  totalValueIdr: number;
  isGhostwriting: boolean;
  revisionLimitLabel?: string;
}): ServiceContractClauses {
  const formattedFee = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(params.totalValueIdr);

  const base: ServiceContractClauses = {
    scope:
      params.scopeSummary.trim() ||
      `Pelaksanaan layanan ${params.serviceName} untuk proyek "${params.projectTitle}" sesuai quotation yang telah disetujui kedua belah pihak.`,
    rightsAndObligations:
      'Limena Karya berkewajiban melaksanakan pekerjaan sesuai standar editorial dan jadwal yang disepakati serta menjaga kualitas hasil akhir. Pelanggan berkewajiban menyerahkan materi, referensi, serta umpan balik tepat waktu dan melunasi biaya sesuai jadwal pembayaran.',
    timeline: `Estimasi waktu pengerjaan adalah ${params.estimatedDays} hari kerja sejak pembayaran tahap awal diverifikasi dan seluruh materi wajib diterima dari pelanggan.`,
    fees: `Total nilai jasa yang disepakati adalah ${formattedFee} (belum termasuk biaya tambahan di luar lingkup apabila ada adendum tertulis).`,
    paymentTerms:
      'Pembayaran dilaksanakan berdasarkan invoice resmi PT Lintas Menara Nalar sesuai termin yang disepakati (default: DP 50% sebelum produksi dimulai dan pelunasan 50% sebelum penyerahan berkas final).',
    revisionTerms:
      params.revisionLimitLabel ??
      'Pelanggan berhak atas maksimal 2 (dua) putaran revisi minor dalam lingkup pekerjaan yang telah disepakati. Revisi di luar lingkup atau melebihi batas putaran akan dikenakan biaya tambahan melalui adendum tertulis.',
    confidentiality:
      'Kedua belah pihak sepakat menjaga kerahasiaan seluruh draf naskah, data pribadi, dokumen internal, dan komunikasi proyek, serta tidak menyebarluaskannya kepada pihak ketiga tanpa izin tertulis.',
    termination:
      'Pengakhiran kontrak sebelum proyek selesai harus diajukan secara tertulis minimal 7 (tujuh) hari kalender sebelumnya. Pekerjaan yang telah diselesaikan hingga tanggal pengakhiran tetap dihitung secara proporsional dan biaya yang sudah dibayarkan untuk tahap selesai tidak dapat dikembalikan.',
  };

  if (!params.isGhostwriting) {
    return base;
  }

  return {
    ...base,
    ghostwriting: {
      copyrightHolder:
        'Tidak ada pengalihan hak cipta otomatis. Hak cipta dan hak ekonomi atas naskah final hanya dialihkan atau dilisensikan kepada Pelanggan berdasarkan kesepakatan tertulis yang ditandatangani kedua belah pihak dan setelah seluruh kewajiban pembayaran dilunasi.',
      copyrightTransferMode: 'EXPLICIT_WRITTEN_TRANSFER_AFTER_FULL_PAYMENT',
      manuscriptOwnership:
        'Kepemilikan draf kerja dan berkas antara berada di bawah pengelolaan bersama selama masa produksi. Kepemilikan naskah final diserahkan kepada Pelanggan sesuai mekanisme tertulis yang disepakati setelah pelunasan penuh.',
      authorCredit:
        'Kredit atau pencantuman nama penulis pada sampul, halaman judul, dan materi promosi diatur secara eksplisit sesuai kesepakatan tertulis (nama Pelanggan penuh, co-author, atau kredit khusus sesuai pilihan yang disetujui).',
      confidentialityDetail:
        'Tim ghostwriter dan Limena Karya tunduk pada kewajiban kerahasiaan ketat (NDA), termasuk larangan mengklaim publikasi naskah atau mengungkapkan identitas narasumber tanpa persetujuan tertulis Pelanggan.',
      clientMaterialUsage:
        'Seluruh rekaman wawancara, dokumen internal, arsip riset, dan catatan milik Pelanggan hanya digunakan untuk keperluan penulisan proyek ini dan tidak boleh dipakai ulang untuk proyek pihak ketiga.',
      revisionLimit:
        'Batas revisi substantif adalah 2 (dua) putaran per paket bab dan 1 (satu) putaran penyelarasan akhir setelah naskah utuh tersusun. Perubahan konsep besar di luar outline yang telah disetujui memerlukan penyesuaian biaya dan jadwal tertulis.',
      paymentSchedule:
        'Skema pembayaran ghostwriting dilakukan bertahap berdasarkan tonggak pencapaian (milestone) yang disepakati: Termin 1 (DP 40% saat kontrak ditandatangani), Termin 2 (30% saat 50% draf bab diserahkan), Termin 3 (30% sebelum serah terima final dan pengalihan hak tertulis).',
      terminationTerms:
        'Apabila kerja sama diakhiri lebih awal, kedua pihak wajib menyusun berita acara penghentian tertulis. Materi yang diberikan Pelanggan wajib dikembalikan/dihapus sesuai permintaan, sedangkan bagian naskah yang telah lunas diatur kepemilikannya dalam berita acara penyelesaian.',
    },
  };
}

export function validateContractForSigning(params: {
  isGhostwriting: boolean;
  clauses: ServiceContractClauses | null | undefined;
  signedName: string;
  copyrightTransferAgreed: boolean;
  termsAccepted: boolean;
}): { valid: boolean; error?: string } {
  if (!params.termsAccepted) {
    return {
      valid: false,
      error: 'Anda harus menyetujui seluruh ketentuan kontrak sebelum menandatangani.',
    };
  }
  if (params.signedName.trim().length < 2) {
    return {
      valid: false,
      error: 'Masukkan nama lengkap penanda tangan minimal 2 karakter.',
    };
  }
  if (params.isGhostwriting) {
    const gw = params.clauses?.ghostwriting;
    if (
      !gw ||
      !gw.copyrightHolder?.trim() ||
      !gw.manuscriptOwnership?.trim() ||
      !gw.authorCredit?.trim() ||
      !gw.confidentialityDetail?.trim() ||
      !gw.clientMaterialUsage?.trim() ||
      !gw.revisionLimit?.trim() ||
      !gw.paymentSchedule?.trim() ||
      !gw.terminationTerms?.trim()
    ) {
      return {
        valid: false,
        error:
          'Kontrak ghostwriting belum lengkap. Seluruh klausul wajib (hak cipta, kepemilikan naskah, kredit penulis, kerahasiaan, penggunaan materi, revisi, pembayaran, dan pengakhiran) harus diisi secara tertulis.',
      };
    }
    if (!params.copyrightTransferAgreed) {
      return {
        valid: false,
        error:
          'Untuk kontrak ghostwriting, Anda harus mencentang kesepakatan tertulis mengenai status hak cipta dan kepemilikan naskah.',
      };
    }
  }
  return { valid: true };
}

export function validateQuotationCustomerDecision(
  currentQuotationStatus: string,
  validUntilIso: string,
  decision: 'APPROVE' | 'REJECT' | 'REQUEST_ADJUSTMENT',
  customerNotes?: string,
  nowDate?: Date,
): { valid: boolean; error?: string } {
  if (currentQuotationStatus !== 'SENT') {
    return {
      valid: false,
      error: `Quotation berstatus ${currentQuotationStatus} dan tidak dapat direspons lagi.`,
    };
  }
  if (decision === 'APPROVE' && isQuotationExpired(validUntilIso, nowDate)) {
    return {
      valid: false,
      error: 'Masa berlaku quotation telah berakhir. Silakan minta penyesuaian atau quotation terbaru.',
    };
  }
  if (
    (decision === 'REJECT' || decision === 'REQUEST_ADJUSTMENT') &&
    (!customerNotes || customerNotes.trim().length < 5)
  ) {
    return {
      valid: false,
      error:
        decision === 'REQUEST_ADJUSTMENT'
          ? 'Tuliskan rincian penyesuaian yang diminta minimal 5 karakter.'
          : 'Tuliskan alasan penolakan quotation minimal 5 karakter.',
    };
  }
  return { valid: true };
}

export function getCanonicalNineServicesCountNote(): number {
  return 9;
}
