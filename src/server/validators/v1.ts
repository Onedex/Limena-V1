import { z } from 'zod';

// ========================
// 1. AUTH & USER SCHEMAS
// ========================
const strongPasswordSchema = z
  .string()
  .min(8, 'Kata sandi minimal 8 karakter.')
  .max(128, 'Kata sandi maksimal 128 karakter.')
  .refine(
    (v) => /[A-Za-z]/.test(v) && /[0-9]/.test(v),
    'Kata sandi harus mengandung kombinasi huruf dan angka.',
  );

export const registerSchema = z.object({
  email: z.string().trim().email('Alamat email tidak valid.').max(160),
  password: strongPasswordSchema,
  name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(120),
  phone: z.string().trim().max(40).optional().nullable(),
  organizationName: z.string().trim().max(160).optional().nullable(),
});

export const superadminSetupSchema = z.object({
  name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(120),
  email: z.string().trim().email('Alamat email tidak valid.').max(160),
  password: strongPasswordSchema,
  phone: z.string().trim().max(40).optional().nullable(),
  enableTwoFactor: z.boolean().optional(),
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(10, 'Token verifikasi tidak valid.').max(256),
});

export const resendVerificationSchema = z.object({
  email: z.string().trim().email('Alamat email tidak valid.').max(160),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Alamat email tidak valid.'),
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
  totpCode: z.string().trim().max(12).optional(),
});

export const login2faSchema = z.object({
  challengeToken: z.string().trim().min(10, 'Token tantangan 2FA tidak valid.'),
  totpCode: z.string().trim().min(6, 'Kode 2FA minimal 6 digit.').max(12),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Alamat email tidak valid.').max(160),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, 'Token reset tidak valid.').max(256),
  newPassword: strongPasswordSchema,
});

export const reauthSchema = z.object({
  password: z.string().min(1, 'Kata sandi konfirmasi wajib diisi.'),
  totpCode: z.string().trim().max(12).optional(),
});

export const totpVerifySchema = z.object({
  totpCode: z.string().trim().min(6, 'Kode 2FA minimal 6 digit.').max(12),
});

export const totpDisableSchema = z.object({
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
});

export const acceptInvitationSchema = z.object({
  token: z.string().trim().min(10, 'Token aktivasi tidak valid.').max(256),
  password: strongPasswordSchema,
  name: z.string().trim().min(2).max(120).optional(),
});

export const createWriterSchema = z.object({
  name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(120),
  email: z.string().trim().email('Alamat email tidak valid.').max(160),
  penName: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(40).optional().nullable(),
  expertise: z.string().trim().max(180).optional().nullable(),
  genreFocus: z.string().trim().max(180).optional().nullable(),
  affiliation: z.string().trim().max(180).optional().nullable(),
  biography: z.string().trim().max(2500).optional().nullable(),
  cooperationStatus: z.enum(['CANDIDATE', 'ACTIVE', 'CONTRACTED']).optional(),
});

export const adminDepartmentEnum = z.enum([
  'ADMIN_OPERASIONAL',
  'ADMIN_EDITORIAL',
  'ADMIN_PENULIS',
  'ADMIN_KEUANGAN',
  'ADMIN_MARKETING',
  'ADMIN_PRODUKSI',
]);

export const createAdminSchema = z.object({
  name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(120),
  email: z.string().trim().email('Alamat email tidak valid.').max(160),
  departmentCode: adminDepartmentEnum,
  jobTitle: z.string().trim().max(120).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  permissionCodes: z.array(z.string().trim().min(2)).optional(),
});

export const updateAdminPermissionsSchema = z.object({
  departmentCode: adminDepartmentEnum.optional(),
  jobTitle: z.string().trim().max(120).optional().nullable(),
  permissionCodes: z.array(z.string().trim().min(2)),
});

export const createSuperadminSchema = z.object({
  name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(120),
  email: z.string().trim().email('Alamat email tidak valid.').max(160),
  password: strongPasswordSchema,
  phone: z.string().trim().max(40).optional().nullable(),
  title: z.string().trim().max(120).optional().nullable(),
});

export const updateAccountStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'INACTIVE']),
});

export const resolveMigrationReviewSchema = z.object({
  note: z.string().trim().max(500).optional(),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(40).optional().nullable(),
  bio: z.string().trim().max(1000).optional().nullable(),
  bankAccount: z.string().trim().max(120).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const assignRoleSchema = z.object({
  role: z.enum(['ADMIN', 'EDITOR', 'AUTHOR', 'CUSTOMER', 'USER']),
});

export const createRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Z0-9_]+$/, 'Kode peran harus huruf kapital/angka/underscore.'),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional().nullable(),
  permissionCodes: z.array(z.string().trim().min(2)).optional(),
});

// ========================
// 2. BOOK & AUTHOR SCHEMAS
// ========================
export const createBookV1Schema = z.object({
  title: z.string().trim().min(3).max(180),
  subtitle: z.string().trim().max(240).optional().nullable(),
  imprint: z.enum(['PUSTAKA', 'KARYA']).default('PUSTAKA'),
  authorName: z.string().trim().min(2).max(120),
  authorUserId: z.number().int().positive().optional().nullable(),
  category: z.string().trim().min(2).max(80),
  isbn: z.string().trim().max(40).optional().nullable(),
  priceIdr: z.number().int().min(10000),
  stock: z.number().int().nonnegative().default(0),
  pages: z.number().int().min(16).default(200),
  publishYear: z.number().int().min(1990).max(2100).default(2026),
  synopsis: z.string().trim().min(20).max(4000),
  tableOfContents: z.string().trim().max(3000).optional().nullable(),
  royaltyRatePct: z.number().int().min(0).max(70).default(15),
  isFeatured: z.boolean().default(false),
  isPublished: z.boolean().default(true),
});

export const updateBookV1Schema = createBookV1Schema.partial();

export const upsertAuthorProfileSchema = z.object({
  penName: z.string().trim().min(2).max(120),
  biography: z.string().trim().max(2000).optional().nullable(),
  affiliation: z.string().trim().max(180).optional().nullable(),
  royaltyBankName: z.string().trim().max(80).optional().nullable(),
  royaltyAccountNumber: z.string().trim().max(60).optional().nullable(),
  npwp: z.string().trim().max(40).optional().nullable(),
});

// ========================
// 3. SUBMISSIONS & CURATION
// ========================
export const createSubmissionSchema = z.object({
  title: z.string().trim().min(3, 'Judul naskah minimal 3 karakter.').max(180),
  genre: z.string().trim().min(2).max(80),
  wordCount: z.number().int().min(1000, 'Minimal 1.000 kata.').max(500000),
  synopsis: z.string().trim().min(20, 'Sinopsis minimal 20 karakter.').max(4000),
  targetAudience: z.string().trim().max(300).optional().nullable(),
  fileAssetId: z.number().int().positive().optional(),
  changeSummary: z.string().trim().max(400).optional(),
});

export const addVersionSchema = z.object({
  wordCount: z.number().int().min(1000).max(500000),
  fileAssetId: z.number().int().positive().optional(),
  changeSummary: z.string().trim().min(5).max(500),
  synopsis: z.string().trim().min(20).max(4000).optional(),
});

export const createReviewSchema = z.object({
  originalityScore: z.number().int().min(0).max(100),
  structureScore: z.number().int().min(0).max(100),
  marketScore: z.number().int().min(0).max(100),
  reviewNotes: z.string().trim().min(10).max(3000),
});

export const createDecisionSchema = z.object({
  grade: z.enum(['A', 'B', 'C', 'D']),
  editorialScore: z.number().int().min(0).max(100),
  decisionSummary: z.string().trim().min(10).max(3000),
  createPublishingContract: z.boolean().optional(),
});

export const gradeBConsentV1Schema = z.object({
  decision: z.enum(['ACCEPT', 'DECLINE']),
  serviceId: z.number().int().positive().optional(),
  notes: z.string().trim().max(1500).optional(),
});

// ========================
// 4. SERVICES & QUOTATIONS
// ========================
export const createServiceRequestV1Schema = z.object({
  serviceId: z.number().int().positive(),
  projectTitle: z.string().trim().min(3).max(180),
  requirements: z.string().trim().min(15).max(4000),
  wordCountEstimate: z.number().int().positive().max(500000).optional().nullable(),
  targetDeadline: z.string().trim().max(40).optional().nullable(),
  fileAssetId: z.number().int().positive().optional(),
});

export const createQuotationV1Schema = z.object({
  serviceRequestId: z.number().int().positive(),
  scopeSummary: z.string().trim().min(10).max(3000),
  estimatedDays: z.number().int().min(1).max(365),
  validDays: z.number().int().min(3).max(90).default(14),
  items: z
    .array(
      z.object({
        description: z.string().trim().min(3).max(240),
        quantity: z.number().int().min(1).max(10000),
        unitPriceIdr: z.number().int().min(1000),
      }),
    )
    .min(1)
    .optional(),
  amountIdr: z.number().int().min(100000).optional(),
});

export const respondQuotationV1Schema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  customerNotes: z.string().trim().max(1000).optional(),
});

// ========================
// 5. CART, ORDERS & PAYMENTS
// ========================
export const cartItemSchema = z.object({
  bookId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(100),
});

export const createOrderV1Schema = z.object({
  recipientName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(40),
  shippingAddress: z.string().trim().min(10).max(500),
  courier: z.string().trim().min(2).max(80).default('JNE Reguler'),
  items: z
    .array(
      z.object({
        bookId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(100),
      }),
    )
    .min(1),
});

export const updateShipmentSchema = z.object({
  courier: z.string().trim().min(2).max(80).optional(),
  trackingNumber: z.string().trim().min(3).max(80).optional(),
  status: z.enum(['PREPARING', 'SHIPPED', 'DELIVERED']),
});

export const submitPaymentV1Schema = z.object({
  method: z.string().trim().min(2).max(80),
  referenceCode: z.string().trim().min(3).max(120),
  amountIdr: z.number().int().positive().optional(),
  proofAssetId: z.number().int().positive().optional(),
});

export const verifyPaymentV1Schema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  notes: z.string().trim().max(500).optional(),
});

// ========================
// 6. CMS ARTICLES
// ========================
export const createArticleSchema = z.object({
  title: z.string().trim().min(5).max(180),
  excerpt: z.string().trim().min(15).max(500),
  body: z.string().trim().min(30).max(20000),
  category: z.string().trim().min(2).max(80).default('Esai Redaksi'),
  imprintCode: z.enum(['PUSTAKA', 'KARYA']).default('PUSTAKA'),
  isPublished: z.boolean().default(false),
});

export const updateArticleSchema = createArticleSchema.partial();
