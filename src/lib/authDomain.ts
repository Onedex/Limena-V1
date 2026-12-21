export type AccountType = 'CUSTOMER' | 'WRITER' | 'ADMIN' | 'SUPERADMIN';

export type AccountStatus =
  | 'PENDING_VERIFICATION'
  | 'PENDING_INVITATION'
  | 'INVITATION_SENT'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'INACTIVE';

export type AdminDepartmentCode =
  | 'ADMIN_OPERASIONAL'
  | 'ADMIN_EDITORIAL'
  | 'ADMIN_PENULIS'
  | 'ADMIN_KEUANGAN'
  | 'ADMIN_MARKETING'
  | 'ADMIN_PRODUKSI';

export type PermissionAction =
  | 'VIEW'
  | 'CREATE'
  | 'EDIT'
  | 'DELETE'
  | 'APPROVE'
  | 'EXPORT'
  | 'MANAGE';

export interface GranularPermissionDef {
  code: string;
  module: string;
  action: PermissionAction;
  description: string;
  legacyMappings: string[];
}

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  CUSTOMER: 'Pelanggan (Customer)',
  WRITER: 'Penulis Resmi (Writer)',
  ADMIN: 'Admin Operasional',
  SUPERADMIN: 'Superadmin',
};

export const ACCOUNT_STATUS_LABELS: Record<AccountStatus, string> = {
  PENDING_VERIFICATION: 'Menunggu Verifikasi Email',
  PENDING_INVITATION: 'Menunggu Pengiriman Undangan',
  INVITATION_SENT: 'Undangan Aktivasi Terkirim',
  ACTIVE: 'Aktif',
  SUSPENDED: 'Ditangguhkan',
  INACTIVE: 'Nonaktif',
};

export const GRANULAR_ADMIN_PERMISSIONS: GranularPermissionDef[] = [
  {
    code: 'dashboard:view',
    module: 'Dashboard',
    action: 'VIEW',
    description: 'Melihat ringkasan dashboard dan statistik operasional.',
    legacyMappings: ['dashboard:read'],
  },
  {
    code: 'books:view',
    module: 'Katalog Buku',
    action: 'VIEW',
    description: 'Melihat daftar buku, imprint, kategori, dan format.',
    legacyMappings: ['books:read'],
  },
  {
    code: 'books:create',
    module: 'Katalog Buku',
    action: 'CREATE',
    description: 'Menambahkan judul buku, kategori, dan format baru.',
    legacyMappings: ['books:write'],
  },
  {
    code: 'books:edit',
    module: 'Katalog Buku',
    action: 'EDIT',
    description: 'Mengubah detail buku, stok, harga, dan format.',
    legacyMappings: ['books:write'],
  },
  {
    code: 'books:delete',
    module: 'Katalog Buku',
    action: 'DELETE',
    description: 'Mengarsipkan atau menghapus buku dan kategori.',
    legacyMappings: ['books:delete'],
  },
  {
    code: 'writers:view',
    module: 'Manajemen Penulis',
    action: 'VIEW',
    description: 'Melihat direktori dan profil penulis resmi.',
    legacyMappings: ['authors:manage'],
  },
  {
    code: 'writers:create',
    module: 'Manajemen Penulis',
    action: 'CREATE',
    description: 'Membuat akun Writer baru dan mengirim undangan aktivasi.',
    legacyMappings: ['authors:manage'],
  },
  {
    code: 'writers:edit',
    module: 'Manajemen Penulis',
    action: 'EDIT',
    description: 'Memperbarui profil, keahlian, dan status kerja sama Writer.',
    legacyMappings: ['authors:manage'],
  },
  {
    code: 'writers:approve',
    module: 'Manajemen Penulis',
    action: 'APPROVE',
    description: 'Menyetujui kerja sama, kontrak, dan aktivasi Writer.',
    legacyMappings: ['authors:manage'],
  },
  {
    code: 'manuscripts:view',
    module: 'Editorial & Kurasi',
    action: 'VIEW',
    description: 'Melihat pengajuan naskah dan catatan redaksi.',
    legacyMappings: ['submissions:read'],
  },
  {
    code: 'manuscripts:approve',
    module: 'Editorial & Kurasi',
    action: 'APPROVE',
    description: 'Menilai kurasi Grade A/B/C/D dan keputusan editorial.',
    legacyMappings: ['submissions:evaluate'],
  },
  {
    code: 'production:view',
    module: 'Produksi Buku',
    action: 'VIEW',
    description: 'Melihat proyek produksi, ISBN, dan jadwal cetak.',
    legacyMappings: ['production:manage'],
  },
  {
    code: 'production:edit',
    module: 'Produksi Buku',
    action: 'EDIT',
    description: 'Memperbarui tahapan produksi, proof, dan cetak.',
    legacyMappings: ['production:manage'],
  },
  {
    code: 'karya:view',
    module: 'Layanan Limena Karya',
    action: 'VIEW',
    description: 'Melihat katalog layanan dan permintaan klien.',
    legacyMappings: ['services:manage', 'quotations:issue'],
  },
  {
    code: 'karya:edit',
    module: 'Layanan Limena Karya',
    action: 'EDIT',
    description: 'Mengelola quotation, proyek klien, dan kontrak layanan.',
    legacyMappings: ['services:manage', 'quotations:issue'],
  },
  {
    code: 'orders:view',
    module: 'Pesanan & Pengiriman',
    action: 'VIEW',
    description: 'Melihat pesanan toko buku dan status pengiriman.',
    legacyMappings: ['orders:manage'],
  },
  {
    code: 'orders:edit',
    module: 'Pesanan & Pengiriman',
    action: 'EDIT',
    description: 'Memperbarui resi dan status pengiriman pesanan.',
    legacyMappings: ['orders:manage'],
  },
  {
    code: 'finance:view',
    module: 'Keuangan & Royalti',
    action: 'VIEW',
    description: 'Melihat invoice, pembayaran, dan buku besar royalti.',
    legacyMappings: ['payments:verify', 'royalties:manage'],
  },
  {
    code: 'finance:approve',
    module: 'Keuangan & Royalti',
    action: 'APPROVE',
    description: 'Memverifikasi pembayaran dan menyetujui pencairan royalti.',
    legacyMappings: ['payments:verify', 'royalties:manage'],
  },
  {
    code: 'finance:export',
    module: 'Keuangan & Royalti',
    action: 'EXPORT',
    description: 'Mengekspor laporan keuangan dan pernyataan royalti.',
    legacyMappings: ['reports:read'],
  },
  {
    code: 'marketplace:manage',
    module: 'Marketing & Kanal',
    action: 'MANAGE',
    description: 'Mengelola kanal penjualan dan listing marketplace.',
    legacyMappings: ['marketplace:manage'],
  },
  {
    code: 'cms:view',
    module: 'Konten & Media',
    action: 'VIEW',
    description: 'Melihat artikel, media library, kontak, dan newsletter.',
    legacyMappings: ['cms:read'],
  },
  {
    code: 'cms:create',
    module: 'Konten & Media',
    action: 'CREATE',
    description: 'Membuat artikel, banner, dan FAQ baru.',
    legacyMappings: ['cms:publish'],
  },
  {
    code: 'cms:edit',
    module: 'Konten & Media',
    action: 'EDIT',
    description: 'Mengubah dan menerbitkan artikel dan konten CMS.',
    legacyMappings: ['cms:publish'],
  },
  {
    code: 'cms:delete',
    module: 'Konten & Media',
    action: 'DELETE',
    description: 'Mengarsipkan artikel dan aset media.',
    legacyMappings: ['cms:publish'],
  },
  {
    code: 'reports:view',
    module: 'Laporan Eksekutif',
    action: 'VIEW',
    description: 'Melihat laporan penjualan, produksi, dan royalti.',
    legacyMappings: ['reports:read'],
  },
  {
    code: 'reports:export',
    module: 'Laporan Eksekutif',
    action: 'EXPORT',
    description: 'Mengunduh data laporan dalam format CSV.',
    legacyMappings: ['reports:read'],
  },
  {
    code: 'settings:manage',
    module: 'Pengaturan Sistem',
    action: 'MANAGE',
    description: 'Mengelola konfigurasi website, menu, dan informasi perusahaan.',
    legacyMappings: ['settings:manage'],
  },
  {
    code: 'audit:view',
    module: 'Audit & Keamanan',
    action: 'VIEW',
    description: 'Melihat jejak audit aktivitas pengguna dan keamanan sistem.',
    legacyMappings: ['audit:read'],
  },
  {
    code: 'users:view',
    module: 'Manajemen Akun',
    action: 'VIEW',
    description: 'Melihat daftar akun Customer dan Writer.',
    legacyMappings: ['users:manage'],
  },
];

export interface AdminDepartmentPreset {
  code: AdminDepartmentCode;
  name: string;
  description: string;
  defaultPermissions: string[];
}

export const ADMIN_DEPARTMENTS: AdminDepartmentPreset[] = [
  {
    code: 'ADMIN_OPERASIONAL',
    name: 'Admin Operasional',
    description:
      'Mengelola operasional harian, pesanan toko buku, layanan Limena Karya, dan koordinasi lintas divisi.',
    defaultPermissions: [
      'dashboard:view',
      'books:view',
      'books:create',
      'books:edit',
      'writers:view',
      'writers:create',
      'writers:edit',
      'karya:view',
      'karya:edit',
      'orders:view',
      'orders:edit',
      'reports:view',
      'users:view',
    ],
  },
  {
    code: 'ADMIN_EDITORIAL',
    name: 'Admin Editorial',
    description:
      'Mengelola kurasi naskah Limena Pustaka, evaluasi Grade A/B/C/D, dan konten artikel editorial.',
    defaultPermissions: [
      'dashboard:view',
      'books:view',
      'books:create',
      'books:edit',
      'writers:view',
      'manuscripts:view',
      'manuscripts:approve',
      'cms:view',
      'cms:create',
      'cms:edit',
    ],
  },
  {
    code: 'ADMIN_PENULIS',
    name: 'Admin Penulis',
    description:
      'Merekrut, mengundang, mengaktifkan, dan mengelola profil serta status kerja sama penulis (Writer).',
    defaultPermissions: [
      'dashboard:view',
      'writers:view',
      'writers:create',
      'writers:edit',
      'writers:approve',
      'manuscripts:view',
      'users:view',
    ],
  },
  {
    code: 'ADMIN_KEUANGAN',
    name: 'Admin Keuangan',
    description:
      'Memverifikasi pembayaran invoice, mengelola buku besar royalti, pernyataan royalti, dan ekspor laporan keuangan.',
    defaultPermissions: [
      'dashboard:view',
      'orders:view',
      'finance:view',
      'finance:approve',
      'finance:export',
      'reports:view',
      'reports:export',
    ],
  },
  {
    code: 'ADMIN_MARKETING',
    name: 'Admin Marketing',
    description:
      'Mengelola kampanye buku, kanal marketplace, artikel promosi, banner beranda, dan performa penjualan.',
    defaultPermissions: [
      'dashboard:view',
      'books:view',
      'marketplace:manage',
      'cms:view',
      'cms:create',
      'cms:edit',
      'reports:view',
    ],
  },
  {
    code: 'ADMIN_PRODUKSI',
    name: 'Admin Produksi',
    description:
      'Mengelola alur pracetak, ISBN, revisi proof, cetak offset/POD, dan kesiapan distribusi buku.',
    defaultPermissions: [
      'dashboard:view',
      'books:view',
      'books:edit',
      'manuscripts:view',
      'production:view',
      'production:edit',
      'orders:view',
    ],
  },
];

export const LEGACY_ALL_ADMIN_PERMISSIONS = [
  'dashboard:read',
  'books:read',
  'books:write',
  'books:delete',
  'authors:manage',
  'submissions:read',
  'submissions:evaluate',
  'production:manage',
  'services:manage',
  'quotations:issue',
  'orders:manage',
  'payments:verify',
  'marketplace:manage',
  'royalties:manage',
  'cms:read',
  'cms:publish',
  'users:manage',
  'roles:manage',
  'reports:read',
  'settings:manage',
  'audit:read',
] as const;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function resolveAccountType(user: {
  accountType?: string | null;
  role?: string | null;
}): AccountType {
  const rawType = (user.accountType || '').toUpperCase();
  if (
    rawType === 'CUSTOMER' ||
    rawType === 'WRITER' ||
    rawType === 'ADMIN' ||
    rawType === 'SUPERADMIN'
  ) {
    return rawType;
  }

  const rawRole = (user.role || '').toUpperCase();
  if (rawRole === 'SUPERADMIN') return 'SUPERADMIN';
  if (rawRole === 'ADMIN' || rawRole === 'EDITOR') return 'ADMIN';
  if (rawRole === 'AUTHOR' || rawRole === 'WRITER') return 'WRITER';
  return 'CUSTOMER';
}

export function resolveLegacyRoleForAccountType(
  accountType: AccountType,
  departmentCode?: string | null,
): string {
  if (accountType === 'SUPERADMIN') return 'ADMIN';
  if (accountType === 'ADMIN') {
    return departmentCode === 'ADMIN_EDITORIAL' ? 'EDITOR' : 'ADMIN';
  }
  if (accountType === 'WRITER') return 'AUTHOR';
  return 'CUSTOMER';
}

export function resolvePortalRedirectForAccountType(accountType: AccountType): string {
  switch (accountType) {
    case 'SUPERADMIN':
      return '/superadmin';
    case 'ADMIN':
      return '/admin';
    case 'WRITER':
      return '/penulis';
    case 'CUSTOMER':
    default:
      return '/pelanggan';
  }
}

export function expandGranularPermissionsWithLegacy(
  granularCodes: readonly string[],
  isSuperadmin = false,
): string[] {
  if (isSuperadmin) {
    return Array.from(
      new Set([
        ...GRANULAR_ADMIN_PERMISSIONS.map((p) => p.code),
        ...LEGACY_ALL_ADMIN_PERMISSIONS,
        'superadmin:manage',
      ]),
    );
  }
  const expanded = new Set<string>(granularCodes);
  for (const code of granularCodes) {
    const def = GRANULAR_ADMIN_PERMISSIONS.find((p) => p.code === code);
    if (def) {
      for (const leg of def.legacyMappings) {
        expanded.add(leg);
      }
    }
  }
  return Array.from(expanded);
}

export function validatePasswordStrength(password: string): {
  valid: boolean;
  error?: string;
} {
  if (!password || password.length < 8) {
    return { valid: false, error: 'Kata sandi minimal 8 karakter.' };
  }
  if (password.length > 128) {
    return { valid: false, error: 'Kata sandi maksimal 128 karakter.' };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return {
      valid: false,
      error: 'Kata sandi wajib mengandung kombinasi huruf dan angka.',
    };
  }
  return { valid: true };
}
