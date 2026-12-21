export interface AdminPermissionDefinition {
  code: string;
  resource: string;
  action: string;
  description: string;
}

export const ADMIN_PERMISSION_DEFINITIONS: AdminPermissionDefinition[] = [
  {
    code: 'dashboard:read',
    resource: 'dashboard',
    action: 'read',
    description: 'Melihat ringkasan statistik dan grafik analitik dashboard admin.',
  },
  {
    code: 'books:read',
    resource: 'books',
    action: 'read',
    description: 'Melihat katalog buku, imprint, kategori, dan format buku.',
  },
  {
    code: 'books:write',
    resource: 'books',
    action: 'write',
    description: 'Menambah dan mengubah buku, imprint, kategori, serta format.',
  },
  {
    code: 'books:delete',
    resource: 'books',
    action: 'delete',
    description: 'Mengarsipkan atau menghapus buku, imprint, dan kategori.',
  },
  {
    code: 'authors:manage',
    resource: 'authors',
    action: 'manage',
    description: 'Mengelola data dan profil penulis LIMENA.',
  },
  {
    code: 'submissions:read',
    resource: 'submissions',
    action: 'read',
    description: 'Melihat antrean pengajuan naskah dan riwayat editorial.',
  },
  {
    code: 'submissions:evaluate',
    resource: 'submissions',
    action: 'evaluate',
    description: 'Menilai kurasi Grade A/B/C/D dan mencatat review editorial.',
  },
  {
    code: 'production:manage',
    resource: 'production',
    action: 'manage',
    description: 'Mengelola proyek produksi buku, ISBN, cetak, dan tugas editorial.',
  },
  {
    code: 'services:manage',
    resource: 'services',
    action: 'manage',
    description: 'Mengelola katalog layanan dan paket Limena Karya.',
  },
  {
    code: 'quotations:issue',
    resource: 'quotations',
    action: 'issue',
    description: 'Mengelola permintaan layanan, quotation, proyek klien, dan kontrak.',
  },
  {
    code: 'orders:manage',
    resource: 'orders',
    action: 'manage',
    description: 'Mengelola pesanan toko buku dan status pengiriman.',
  },
  {
    code: 'payments:verify',
    resource: 'payments',
    action: 'verify',
    description: 'Memverifikasi pembayaran dan mengelola invoice.',
  },
  {
    code: 'marketplace:manage',
    resource: 'marketplace',
    action: 'manage',
    description: 'Mengelola kanal penjualan, listing marketplace, dan order eksternal.',
  },
  {
    code: 'royalties:manage',
    resource: 'royalties',
    action: 'manage',
    description: 'Mengelola buku besar royalti dan pencairan pernyataan royalti.',
  },
  {
    code: 'cms:read',
    resource: 'cms',
    action: 'read',
    description: 'Melihat konten artikel, media library, kontak, dan newsletter.',
  },
  {
    code: 'cms:publish',
    resource: 'cms',
    action: 'publish',
    description: 'Membuat, mengubah, dan menerbitkan artikel, banner, FAQ, serta media.',
  },
  {
    code: 'users:manage',
    resource: 'users',
    action: 'manage',
    description: 'Melihat, membuat, menonaktifkan akun, dan melihat aktivitas pengguna.',
  },
  {
    code: 'roles:manage',
    resource: 'roles',
    action: 'manage',
    description: 'Mengelola role, matriks permission, dan kewenangan peran pengguna.',
  },
  {
    code: 'reports:read',
    resource: 'reports',
    action: 'read',
    description: 'Melihat dan mengunduh laporan penjualan, kurasi, dan keuangan.',
  },
  {
    code: 'settings:manage',
    resource: 'settings',
    action: 'manage',
    description: 'Mengelola pengaturan homepage, menu website, info perusahaan, dan sistem.',
  },
  {
    code: 'audit:read',
    resource: 'audit_logs',
    action: 'read',
    description: 'Melihat jejak audit log seluruh aktivitas sistem.',
  },
];

export type AdminMenuId =
  | 'overview'
  | 'customers'
  | 'scouting'
  | 'books'
  | 'imprints'
  | 'categories'
  | 'authors'
  | 'writer-assignments'
  | 'submissions'
  | 'curation'
  | 'editorial'
  | 'production'
  | 'services'
  | 'karya-scheme'
  | 'quotations'
  | 'client-projects'
  | 'contracts'
  | 'orders'
  | 'payments'
  | 'finance-ledger'
  | 'sales'
  | 'marketplace'
  | 'royalties'
  | 'certificates'
  | 'articles'
  | 'media'
  | 'users'
  | 'roles'
  | 'reports'
  | 'settings'
  | 'audit-logs';

export interface AdminMenuSpec {
  id: AdminMenuId;
  label: string;
  group:
    | 'Ringkasan'
    | 'Pelanggan & Scouting'
    | 'Katalog & Penulis'
    | 'Kurasi & Produksi'
    | 'Layanan Karya'
    | 'Transaksi & Royalti'
    | 'Konten & Media'
    | 'Sistem & Akses';
  requiredPermission: string;
}

export const ADMIN_MENU_SPECS: AdminMenuSpec[] = [
  { id: 'overview', label: 'Dashboard', group: 'Ringkasan', requiredPermission: 'dashboard:read' },
  { id: 'customers', label: 'Pelanggan & Konsultasi', group: 'Pelanggan & Scouting', requiredPermission: 'users:manage' },
  { id: 'scouting', label: 'Scouting Penulis', group: 'Pelanggan & Scouting', requiredPermission: 'authors:manage' },
  { id: 'books', label: 'Buku', group: 'Katalog & Penulis', requiredPermission: 'books:read' },
  { id: 'imprints', label: 'Imprint', group: 'Katalog & Penulis', requiredPermission: 'books:read' },
  { id: 'categories', label: 'Kategori buku', group: 'Katalog & Penulis', requiredPermission: 'books:read' },
  { id: 'authors', label: 'Penulis', group: 'Katalog & Penulis', requiredPermission: 'authors:manage' },
  { id: 'writer-assignments', label: 'Penugasan Penulis', group: 'Katalog & Penulis', requiredPermission: 'authors:manage' },
  { id: 'submissions', label: 'Pengajuan naskah', group: 'Kurasi & Produksi', requiredPermission: 'submissions:read' },
  { id: 'curation', label: 'Seleksi dan kurasi', group: 'Kurasi & Produksi', requiredPermission: 'submissions:evaluate' },
  { id: 'editorial', label: 'Editorial', group: 'Kurasi & Produksi', requiredPermission: 'submissions:read' },
  { id: 'production', label: 'Produksi buku', group: 'Kurasi & Produksi', requiredPermission: 'production:manage' },
  { id: 'services', label: 'Layanan', group: 'Layanan Karya', requiredPermission: 'services:manage' },
  { id: 'karya-scheme', label: 'Skema & Simulasi Karya', group: 'Layanan Karya', requiredPermission: 'services:manage' },
  { id: 'quotations', label: 'Quotation', group: 'Layanan Karya', requiredPermission: 'quotations:issue' },
  { id: 'client-projects', label: 'Proyek pelanggan', group: 'Layanan Karya', requiredPermission: 'quotations:issue' },
  { id: 'contracts', label: 'Kontrak', group: 'Layanan Karya', requiredPermission: 'quotations:issue' },
  { id: 'orders', label: 'Pesanan', group: 'Transaksi & Royalti', requiredPermission: 'orders:manage' },
  { id: 'payments', label: 'Pembayaran', group: 'Transaksi & Royalti', requiredPermission: 'payments:verify' },
  { id: 'finance-ledger', label: 'Keuangan & Honorarium', group: 'Transaksi & Royalti', requiredPermission: 'payments:verify' },
  { id: 'sales', label: 'Penjualan', group: 'Transaksi & Royalti', requiredPermission: 'reports:read' },
  { id: 'marketplace', label: 'Marketplace', group: 'Transaksi & Royalti', requiredPermission: 'marketplace:manage' },
  { id: 'royalties', label: 'Royalti', group: 'Transaksi & Royalti', requiredPermission: 'royalties:manage' },
  { id: 'certificates', label: 'Sertifikat', group: 'Transaksi & Royalti', requiredPermission: 'production:manage' },
  { id: 'articles', label: 'Artikel', group: 'Konten & Media', requiredPermission: 'cms:read' },
  { id: 'media', label: 'Media library', group: 'Konten & Media', requiredPermission: 'cms:read' },
  { id: 'users', label: 'Pengguna', group: 'Sistem & Akses', requiredPermission: 'users:manage' },
  { id: 'roles', label: 'Role dan permission', group: 'Sistem & Akses', requiredPermission: 'roles:manage' },
  { id: 'reports', label: 'Laporan', group: 'Sistem & Akses', requiredPermission: 'reports:read' },
  { id: 'settings', label: 'Pengaturan', group: 'Sistem & Akses', requiredPermission: 'settings:manage' },
  { id: 'audit-logs', label: 'Audit log', group: 'Sistem & Akses', requiredPermission: 'audit:read' },
];

export function hasPermission(
  userPermissions: readonly string[] | undefined | null,
  requiredPermission: string,
): boolean {
  if (!userPermissions || userPermissions.length === 0) return false;
  return userPermissions.includes(requiredPermission);
}

export function canAccessAdminMenu(
  userPermissions: readonly string[] | undefined | null,
  menuId: AdminMenuId,
): boolean {
  const spec = ADMIN_MENU_SPECS.find((m) => m.id === menuId);
  if (!spec) return false;
  return hasPermission(userPermissions, spec.requiredPermission);
}

export function filterAndPaginateRecords<T>(
  items: readonly T[],
  opts: {
    search?: string;
    searchFields?: Array<(item: T) => string | number | null | undefined>;
    predicate?: (item: T) => boolean;
    page?: number;
    pageSize?: number;
  },
): {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
} {
  const q = (opts.search ?? '').trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (opts.predicate && !opts.predicate(item)) return false;
    if (!q || !opts.searchFields || opts.searchFields.length === 0) return true;
    return opts.searchFields.some((fn) =>
      String(fn(item) ?? '')
        .toLowerCase()
        .includes(q),
    );
  });

  const pageSize = Math.max(1, opts.pageSize ?? 8);
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, opts.page ?? 1), totalPages);
  const offset = (page - 1) * pageSize;

  return {
    items: filtered.slice(offset, offset + pageSize),
    total,
    page,
    pageSize,
    totalPages,
  };
}

export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmedStart = raw.replace(/^[\u0000-\u0020]+/, '');
  const safe = /^[=+\-@\t\r]/.test(trimmedStart) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function serializeCsvRows(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<unknown>>,
): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return lines.join('\n');
}

export interface MonthlyRevenuePoint {
  month: string;
  label: string;
  bookstoreIdr: number;
  karyaIdr: number;
  totalIdr: number;
}

export function aggregateMonthlyRevenueSeries(
  entries: ReadonlyArray<{
    month: string;
    sourceType: 'BOOK_ORDER' | 'KARYA_SERVICE' | string;
    amountIdr: number;
  }>,
  monthsOrder: readonly string[],
): MonthlyRevenuePoint[] {
  const map = new Map<string, { bookstoreIdr: number; karyaIdr: number }>();
  for (const m of monthsOrder) {
    map.set(m, { bookstoreIdr: 0, karyaIdr: 0 });
  }
  for (const entry of entries) {
    const bucket = map.get(entry.month);
    if (!bucket) continue;
    if (entry.sourceType === 'KARYA_SERVICE') {
      bucket.karyaIdr += entry.amountIdr;
    } else {
      bucket.bookstoreIdr += entry.amountIdr;
    }
  }
  return monthsOrder.map((m) => {
    const b = map.get(m) ?? { bookstoreIdr: 0, karyaIdr: 0 };
    const [, mm] = m.split('-');
    const labels: Record<string, string> = {
      '01': 'Jan',
      '02': 'Feb',
      '03': 'Mar',
      '04': 'Apr',
      '05': 'Mei',
      '06': 'Jun',
      '07': 'Jul',
      '08': 'Agu',
      '09': 'Sep',
      '10': 'Okt',
      '11': 'Nov',
      '12': 'Des',
    };
    return {
      month: m,
      label: labels[mm ?? ''] ?? m,
      bookstoreIdr: b.bookstoreIdr,
      karyaIdr: b.karyaIdr,
      totalIdr: b.bookstoreIdr + b.karyaIdr,
    };
  });
}
