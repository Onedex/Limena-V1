import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  books,
  contracts,
  fileAssets,
  invoices,
  manuscripts,
  orderItems,
  orders,
  productionJobs,
  productionProofs,
  quotations,
  royaltyLedger,
  serviceRequests,
  servicesCatalog,
  users,
} from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import {
  calculateOrderSubtotal,
  calculateRoyaltyAmount,
  evaluateManuscriptTransition,
  getNextServiceRequestStatusOnAction,
  getProductionProgress,
  PRODUCTION_STAGES,
  resolveGradeBConsent,
} from './src/lib/domain.ts';
import { storeObjectMetadataAndPayload } from './src/lib/storage.ts';
import { getServerConfig } from './src/config/env.ts';
import { apiErrorHandler, apiNotFoundHandler } from './src/lib/errors.ts';
import {
  type AuthRequest,
  optionalAuth,
  requireAccountType,
  requireAuth,
  requireRole,
} from './src/middleware/auth.ts';
import { resolveAccountType, resolvePortalRedirectForAccountType } from './src/lib/authDomain.ts';
import { calculateContractRoyalty } from './src/lib/productionDomain.ts';
import {
  corsAllowlistMiddleware,
  createRateLimiter,
  csrfOriginCheckMiddleware,
  securityHeadersMiddleware,
} from './src/server/middleware/security.ts';
import { publicWebsiteRouter } from './src/server/routes/publicWebsite.ts';
import { resolveUserDepartmentCode, sanitizePublicUser } from './src/server/services/auth.service.ts';
import { adminRouter } from './src/server/routes/admin.ts';
import { editorialRouter } from './src/server/routes/editorial.ts';
import { authorPortalRouter } from './src/server/routes/authorPortal.ts';
import { karyaAdminRouter, karyaPublicRouter } from './src/server/routes/karya.ts';
import {
  customerAdminRouter,
  customerPortalRouter,
} from './src/server/routes/customerPortal.ts';
import {
  ecommerceAdminRouter,
  ecommerceRouter,
} from './src/server/routes/ecommerce.ts';
import { reportsRouter } from './src/server/routes/reports.ts';
import {
  recordPaymentSubmittedLog,
  recordPaymentVerifiedLog,
} from './src/server/services/karya.service.ts';
import {
  checkAssetOwnershipForDownload,
  ensurePaymentRecordOnSubmit,
  recordPaymentVerificationEvent,
} from './src/server/services/customerPortal.service.ts';
import {
  isAllowedProjectDocumentFile,
  sanitizeDownloadFilename,
} from './src/lib/customerPortalDomain.ts';
import { v1Router } from './src/server/routes/v1.ts';
import {
  isAllowedAvatarFile,
  isAllowedDocumentFile,
} from './src/lib/authorPortalDomain.ts';

const v1ApiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 180,
  keyPrefix: 'v1-api',
});

const fileUploadLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  keyPrefix: 'file-upload',
});

const serverConfig = getServerConfig();
const app = express();
const PORT = serverConfig.port;

app.set('trust proxy', true);
app.use(securityHeadersMiddleware);
app.use(express.json({ limit: '6mb' }));
app.use(csrfOriginCheckMiddleware);

function makeCode(prefix: string): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${year}-${suffix}`;
}

function futureDateIso(daysAhead: number): string {
  const d = new Date(Date.now() + daysAhead * 86400000);
  return d.toISOString().slice(0, 10);
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'limena-platform' });
});

// ========================
// PUBLIC STOREFRONT & SEO ROUTES
// ========================
app.use(publicWebsiteRouter);

// ========================
// AUTH & PROFILE ROUTES
// ========================
app.get('/api/auth/session', optionalAuth, async (req: AuthRequest, res) => {
  if (!req.dbUser) {
    res.json({
      authenticated: false,
      user: null,
      accountType: null,
      redirectTo: null,
      permissions: [],
    });
    return;
  }
  const accountType = req.accountType ?? resolveAccountType(req.dbUser as any);
  const departmentCode =
    accountType === 'ADMIN' ? await resolveUserDepartmentCode(req.dbUser.id) : null;
  res.json({
    authenticated: true,
    user: sanitizePublicUser(req.dbUser as any, { departmentCode }),
    accountType,
    redirectTo: resolvePortalRedirectForAccountType(accountType),
    permissions: req.permissions ?? [],
  });
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  const accountType = req.accountType ?? resolveAccountType(req.dbUser as any);
  const departmentCode =
    accountType === 'ADMIN' ? await resolveUserDepartmentCode(req.dbUser!.id) : null;
  res.json({
    user: sanitizePublicUser(req.dbUser as any, { departmentCode }),
    accountType,
    redirectTo: resolvePortalRedirectForAccountType(accountType),
    permissions: req.permissions ?? [],
  });
});

const profileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(40).optional().nullable(),
  bio: z.string().trim().max(600).optional().nullable(),
  bankAccount: z.string().trim().max(120).optional().nullable(),
});

app.patch('/api/auth/profile', requireAuth, async (req: AuthRequest, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data profil tidak valid.' });
    return;
  }

  try {
    const updated = await db
      .update(users)
      .set({
        name: parsed.data.name,
        phone: parsed.data.phone ?? null,
        bio: parsed.data.bio ?? null,
        bankAccount: parsed.data.bankAccount ?? null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.dbUser!.id))
      .returning();

    res.json({ user: sanitizePublicUser(updated[0] as any) });
  } catch (error) {
    console.error('Failed to update profile:', error);
    res.status(500).json({ error: 'Gagal memperbarui profil pengguna.' });
  }
});

// ========================
// OBJECT STORAGE METADATA
// ========================
const uploadFileSchema = z.object({
  originalName: z.string().trim().min(1).max(180),
  mimeType: z.string().trim().min(3).max(100),
  sizeBytes: z.number().int().nonnegative().max(15 * 1024 * 1024),
  base64Content: z.string().max(6 * 1024 * 1024).optional(),
  entityType: z.enum([
    'MANUSCRIPT',
    'MANUSCRIPT_PROPOSAL',
    'MANUSCRIPT_REFERENCE',
    'AUTHOR_AVATAR',
    'SERVICE_REQUEST',
    'PROJECT_DOCUMENT',
    'PROJECT_DELIVERABLE',
    'INVOICE_PROOF',
    'PRODUCTION',
    'PRODUCTION_PROOF',
    'BOOK_COVER',
    'BOOK_EBOOK',
    'CMS_BANNER',
    'ARTICLE_COVER',
    'MEDIA',
    'WRITER_SUBMISSION',
  ]),
  entityId: z.number().int().positive().optional(),
});

const STAFF_ONLY_UPLOAD_TYPES = new Set([
  'BOOK_COVER',
  'BOOK_EBOOK',
  'CMS_BANNER',
  'ARTICLE_COVER',
  'MEDIA',
  'PRODUCTION',
  'PRODUCTION_PROOF',
  'PROJECT_DELIVERABLE',
]);

app.post('/api/files', fileUploadLimiter, requireAuth, async (req: AuthRequest, res) => {
  const parsed = uploadFileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Metadata file tidak valid atau ukuran melebihi batas.' });
    return;
  }

  if (
    STAFF_ONLY_UPLOAD_TYPES.has(parsed.data.entityType) &&
    req.accountType !== 'ADMIN' &&
    req.accountType !== 'SUPERADMIN'
  ) {
    res.status(403).json({
      error: 'Hanya Admin atau Superadmin yang dapat mengunggah aset katalog, CMS, atau produksi.',
    });
    return;
  }

  const docTypes = new Set([
    'MANUSCRIPT',
    'MANUSCRIPT_PROPOSAL',
    'MANUSCRIPT_REFERENCE',
    'PRODUCTION_PROOF',
    'WRITER_SUBMISSION',
  ]);
  if (
    docTypes.has(parsed.data.entityType) &&
    !isAllowedDocumentFile(parsed.data.originalName, parsed.data.mimeType)
  ) {
    res.status(400).json({
      error: 'Format berkas harus berupa PDF atau DOCX.',
    });
    return;
  }
  if (
    (parsed.data.entityType === 'PROJECT_DOCUMENT' ||
      parsed.data.entityType === 'PROJECT_DELIVERABLE' ||
      parsed.data.entityType === 'SERVICE_REQUEST' ||
      parsed.data.entityType === 'INVOICE_PROOF') &&
    !isAllowedProjectDocumentFile(parsed.data.originalName, parsed.data.mimeType)
  ) {
    res.status(400).json({
      error: 'Format berkas tidak didukung. Gunakan PDF, DOCX, DOC, PNG, JPG, WEBP, XLSX, PPTX, atau TXT.',
    });
    return;
  }
  if (
    parsed.data.entityType === 'AUTHOR_AVATAR' &&
    !isAllowedAvatarFile(parsed.data.originalName, parsed.data.mimeType)
  ) {
    res.status(400).json({
      error: 'Foto profil harus berformat PNG, JPG, atau WEBP.',
    });
    return;
  }

  try {
    const stored = await storeObjectMetadataAndPayload({
      originalName: parsed.data.originalName,
      mimeType: parsed.data.mimeType,
      base64Content: parsed.data.base64Content,
      declaredSizeBytes: parsed.data.sizeBytes,
      entityType: parsed.data.entityType,
    });

    const inserted = await db
      .insert(fileAssets)
      .values({
        storageProvider: stored.storageProvider,
        bucket: stored.bucket,
        storageKey: stored.storageKey,
        originalName: stored.originalName,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        uploadedByUserId: req.dbUser!.id,
        entityType: parsed.data.entityType,
        entityId: parsed.data.entityId ?? null,
      })
      .returning();

    const asset = inserted[0];
    res.status(201).json({
      file: asset,
      url: `/api/files/${asset.id}/content`,
    });
  } catch (error) {
    console.error('Failed to store object metadata:', error);
    res.status(500).json({ error: 'Gagal menyimpan dokumen ke penyimpanan objek.' });
  }
});

app.get('/api/files', requireAuth, async (req: AuthRequest, res) => {
  try {
    const isAdminOrEditor =
      req.dbUser!.role === 'ADMIN' || req.dbUser!.role === 'EDITOR';
    const rows = isAdminOrEditor
      ? await db.select().from(fileAssets).orderBy(desc(fileAssets.createdAt))
      : await db
          .select()
          .from(fileAssets)
          .where(eq(fileAssets.uploadedByUserId, req.dbUser!.id))
          .orderBy(desc(fileAssets.createdAt));

    res.json({ files: rows });
  } catch (error) {
    console.error('Failed to list files:', error);
    res.status(500).json({ error: 'Gagal memuat daftar dokumen.' });
  }
});

app.get('/api/files/:id/content', optionalAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'ID aset tidak valid.' });
    return;
  }
  try {
    const [asset] = await db
      .select()
      .from(fileAssets)
      .where(eq(fileAssets.id, id))
      .limit(1);
    if (!asset || asset.deletedAt) {
      res.status(404).json({ error: 'Aset file tidak ditemukan.' });
      return;
    }

    const publicImageTypes = new Set([
      'BOOK_COVER',
      'CMS_BANNER',
      'ARTICLE_COVER',
      'MEDIA',
      'AUTHOR_AVATAR',
    ]);
    const isPublicImage =
      publicImageTypes.has(asset.entityType) &&
      asset.mimeType.startsWith('image/');

    if (!isPublicImage) {
      if (!req.dbUser) {
        res.status(401).json({ error: 'Autentikasi diperlukan untuk mengunduh berkas ini.' });
        return;
      }
      let allowed = false;
      if (asset.entityType === 'PRODUCTION_PROOF') {
        const isOwner = asset.uploadedByUserId === req.dbUser.id;
        let isProofOwner = false;
        if (!isOwner) {
          const [proof] = await db
            .select({ productionJobId: productionProofs.productionJobId })
            .from(productionProofs)
            .where(eq(productionProofs.fileAssetId, asset.id))
            .limit(1);
          if (proof) {
            const [job] = await db
              .select({ ownerUserId: productionJobs.ownerUserId })
              .from(productionJobs)
              .where(eq(productionJobs.id, proof.productionJobId))
              .limit(1);
            isProofOwner = job?.ownerUserId === req.dbUser.id;
          }
        }
        const canInspectProd = (req.permissions ?? []).some((p) =>
          ['submissions:read', 'production:read', 'production:update'].includes(p),
        );
        allowed = isOwner || isProofOwner || canInspectProd || req.dbUser.role === 'ADMIN';
      } else {
        allowed = await checkAssetOwnershipForDownload(asset, {
          id: req.dbUser.id,
          role: req.dbUser.role,
          permissions: req.permissions ?? [],
        });
      }
      if (!allowed) {
        res.status(403).json({ error: 'Akses ditolak untuk berkas ini.' });
        return;
      }
    }

    const rootDir = path.resolve(process.cwd(), 'object_storage');
    const resolved = path.resolve(rootDir, asset.storageKey);
    if (!resolved.startsWith(rootDir + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Isi berkas tidak tersedia pada penyimpanan lokal.' });
      return;
    }

    const safeFilename = sanitizeDownloadFilename(asset.originalName);
    const asAttachment = req.query.download === '1';
    res.setHeader('Content-Type', asset.mimeType || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (!isPublicImage) {
      res.setHeader('Cache-Control', 'private, no-store');
    }
    res.setHeader(
      'Content-Disposition',
      `${asAttachment ? 'attachment' : 'inline'}; filename="${safeFilename}"`,
    );
    res.sendFile(resolved);
  } catch (error) {
    console.error('Failed to stream asset content:', error);
    res.status(500).json({ error: 'Gagal memuat konten berkas.' });
  }
});

// ========================
// LIMENA PUSTAKA: MANUSCRIPTS & CURATION
// ========================
app.get(
  '/api/manuscripts',
  requireAuth,
  requireAccountType(['WRITER', 'ADMIN', 'SUPERADMIN']),
  async (req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const isCurator =
      req.accountType === 'ADMIN' || req.accountType === 'SUPERADMIN';

    const rows = isCurator
      ? await db
          .select({
            manuscript: manuscripts,
            authorName: users.name,
            authorEmail: users.email,
          })
          .from(manuscripts)
          .innerJoin(users, eq(manuscripts.authorUserId, users.id))
          .orderBy(desc(manuscripts.createdAt))
      : await db
          .select({
            manuscript: manuscripts,
            authorName: users.name,
            authorEmail: users.email,
          })
          .from(manuscripts)
          .innerJoin(users, eq(manuscripts.authorUserId, users.id))
          .where(eq(manuscripts.authorUserId, req.dbUser!.id))
          .orderBy(desc(manuscripts.createdAt));

    const assets = await db
      .select()
      .from(fileAssets)
      .where(eq(fileAssets.entityType, 'MANUSCRIPT'));

    res.json({
      manuscripts: rows.map((r) => {
        const base = isCurator
          ? r.manuscript
          : {
              ...r.manuscript,
              editorialNotes: null,
              adminNotes: null,
            };
        return {
          ...base,
          authorName: r.authorName,
          authorEmail: r.authorEmail,
          attachments: assets.filter((a) => a.entityId === r.manuscript.id),
        };
      }),
    });
  } catch (error) {
    console.error('Failed to fetch manuscripts:', error);
    res.status(500).json({ error: 'Gagal memuat daftar naskah.' });
  }
});

const createManuscriptSchema = z.object({
  title: z.string().trim().min(3, 'Judul minimal 3 karakter').max(180),
  genre: z.string().trim().min(2).max(80),
  wordCount: z.number().int().min(1000, 'Minimal 1.000 kata').max(500000),
  synopsis: z.string().trim().min(20, 'Sinopsis minimal 20 karakter').max(4000),
  targetAudience: z.string().trim().max(300).optional(),
  fileAssetId: z.number().int().positive().optional(),
});

app.post(
  '/api/manuscripts',
  requireAuth,
  requireAccountType(['WRITER']),
  async (req: AuthRequest, res) => {
  const parsed = createManuscriptSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Data pengajuan naskah tidak valid.',
    });
    return;
  }

  try {
    const [created] = await db
      .insert(manuscripts)
      .values({
        code: makeCode('MS'),
        authorUserId: req.dbUser!.id,
        title: parsed.data.title,
        genre: parsed.data.genre,
        wordCount: parsed.data.wordCount,
        synopsis: parsed.data.synopsis,
        targetAudience: parsed.data.targetAudience ?? null,
        status: 'SUBMITTED',
        authorConsentStatus: 'NONE',
      })
      .returning();

    if (parsed.data.fileAssetId) {
      await db
        .update(fileAssets)
        .set({ entityId: created.id })
        .where(
          and(
            eq(fileAssets.id, parsed.data.fileAssetId),
            eq(fileAssets.uploadedByUserId, req.dbUser!.id),
          ),
        );
    }

    res.status(201).json({ manuscript: created });
  } catch (error) {
    console.error('Failed to submit manuscript:', error);
    res.status(500).json({ error: 'Gagal mengirim naskah ke redaksi.' });
  }
});

const evaluateManuscriptSchema = z.object({
  grade: z.enum(['A', 'B', 'C', 'D']),
  editorialScore: z.number().int().min(0).max(100),
  editorialNotes: z.string().trim().min(10, 'Catatan editorial minimal 10 karakter').max(3000),
  createPublishingContract: z.boolean().optional(),
});

app.patch(
  '/api/manuscripts/:id/evaluate',
  requireAuth,
  requireRole(['ADMIN', 'EDITOR']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID naskah tidak valid.' });
      return;
    }

    const parsed = evaluateManuscriptSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Data evaluasi tidak valid.',
      });
      return;
    }

    try {
      const existing = await db
        .select()
        .from(manuscripts)
        .where(eq(manuscripts.id, id))
        .limit(1);
      const ms = existing[0];
      if (!ms) {
        res.status(404).json({ error: 'Naskah tidak ditemukan.' });
        return;
      }

      const transition = evaluateManuscriptTransition(parsed.data.grade);

      const [updated] = await db
        .update(manuscripts)
        .set({
          grade: parsed.data.grade,
          editorialScore: parsed.data.editorialScore,
          editorialNotes: parsed.data.editorialNotes,
          status: transition.status,
          authorConsentStatus: transition.authorConsentStatus,
          evaluatedByUserId: req.dbUser!.id,
          evaluatedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(manuscripts.id, id))
        .returning();

      // Grade A can be offered publishing contract + production under Limena Pustaka
      if (parsed.data.grade === 'A' && parsed.data.createPublishingContract) {
        await db.insert(contracts).values({
          code: makeCode('CTR'),
          type: 'PUSTAKA_PUBLISHING',
          userId: ms.authorUserId,
          manuscriptId: ms.id,
          title: `Kontrak Penerbitan Limena Pustaka: ${ms.title}`,
          termsSummary:
            'Penawaran penerbitan penuh Limena Pustaka dengan royalti 15% dari harga jual eceran.',
          royaltyPct: 15,
          status: 'ACTIVE',
        });

        await db.insert(productionJobs).values({
          code: makeCode('PRD'),
          title: ms.title,
          imprint: 'PUSTAKA',
          manuscriptId: ms.id,
          ownerUserId: ms.authorUserId,
          stage: 'EDITING',
          progressPct: getProductionProgress('EDITING'),
          notes: 'Lolos kurasi Grade A Limena Pustaka. Masuk tahap penyuntingan awal.',
        });
      }

      res.json({ manuscript: updated });
    } catch (error) {
      console.error('Failed to evaluate manuscript:', error);
      res.status(500).json({ error: 'Gagal menyimpan hasil penilaian kurasi.' });
    }
  },
);

const resubmitSchema = z.object({
  wordCount: z.number().int().min(1000).max(500000),
  synopsis: z.string().trim().min(20).max(4000),
});

app.post(
  '/api/manuscripts/:id/resubmit',
  requireAuth,
  requireAccountType(['WRITER', 'ADMIN', 'SUPERADMIN']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const parsed = resubmitSchema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Data revisi naskah tidak valid.' });
      return;
    }

    try {
      const existing = await db
        .select()
        .from(manuscripts)
        .where(eq(manuscripts.id, id))
        .limit(1);
      const ms = existing[0];
      if (!ms) {
        res.status(404).json({ error: 'Naskah tidak ditemukan.' });
        return;
      }
      if (ms.authorUserId !== req.dbUser!.id && req.dbUser!.role !== 'ADMIN') {
        res.status(403).json({ error: 'Anda tidak memiliki akses pada naskah ini.' });
        return;
      }
      if (ms.status !== 'REVISION_REQUESTED') {
        res.status(400).json({ error: 'Hanya naskah berstatus revisi (Grade C) yang dapat dikirim ulang.' });
        return;
      }

      const [updated] = await db
        .update(manuscripts)
        .set({
          wordCount: parsed.data.wordCount,
          synopsis: parsed.data.synopsis,
          status: 'SUBMITTED',
          updatedAt: new Date(),
        })
        .where(eq(manuscripts.id, id))
        .returning();

      res.json({ manuscript: updated });
    } catch (error) {
      console.error('Failed to resubmit manuscript:', error);
      res.status(500).json({ error: 'Gagal mengirim revisi naskah.' });
    }
  },
);

const gradeBConsentSchema = z.object({
  decision: z.enum(['ACCEPT', 'DECLINE']),
  serviceId: z.number().int().positive().optional(),
  notes: z.string().trim().max(1500).optional(),
});

app.post(
  '/api/manuscripts/:id/grade-b-consent',
  requireAuth,
  requireAccountType(['WRITER', 'ADMIN', 'SUPERADMIN']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const parsed = gradeBConsentSchema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Data persetujuan Grade B tidak valid.' });
      return;
    }

    try {
      await ensureSeeded();
      const existing = await db
        .select()
        .from(manuscripts)
        .where(eq(manuscripts.id, id))
        .limit(1);
      const ms = existing[0];
      if (!ms) {
        res.status(404).json({ error: 'Naskah tidak ditemukan.' });
        return;
      }
      if (ms.authorUserId !== req.dbUser!.id && req.dbUser!.role !== 'ADMIN') {
        res.status(403).json({ error: 'Hanya penulis pemilik naskah yang dapat memberi persetujuan.' });
        return;
      }

      const resolution = resolveGradeBConsent(
        ms.status,
        ms.authorConsentStatus,
        parsed.data.decision,
      );
      if (!resolution.allowed) {
        res.status(400).json({ error: resolution.reason });
        return;
      }

      const result = await db.transaction(async (tx) => {
        const [updatedMs] = await tx
          .update(manuscripts)
          .set({
            status: resolution.nextStatus,
            authorConsentStatus: resolution.nextConsent,
            authorConsentAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(manuscripts.id, id))
          .returning();

        let createdServiceRequest = null;
        if (resolution.shouldCreateKaryaRequest) {
          const allServices = await tx.select().from(servicesCatalog);
          const chosenService =
            allServices.find((s) => s.id === parsed.data.serviceId) ??
            allServices.find((s) => s.code === 'LK-PK') ??
            allServices[0];

          if (chosenService) {
            const [sr] = await tx
              .insert(serviceRequests)
              .values({
                code: makeCode('LK'),
                customerUserId: ms.authorUserId,
                serviceId: chosenService.id,
                sourceManuscriptId: ms.id,
                projectTitle: ms.title,
                requirements:
                  parsed.data.notes ||
                  `Pengembangan naskah hasil kurasi Grade B (${ms.code}). Catatan redaksi: ${ms.editorialNotes ?? '-'}`,
                wordCountEstimate: ms.wordCount,
                status: 'REQUESTED',
              })
              .returning();
            createdServiceRequest = sr;
          }
        }

        return { updatedMs, createdServiceRequest };
      });

      res.json({
        manuscript: result.updatedMs,
        serviceRequest: result.createdServiceRequest,
      });
    } catch (error) {
      console.error('Failed to record Grade B consent:', error);
      res.status(500).json({ error: 'Gagal memproses persetujuan layanan Limena Karya.' });
    }
  },
);

// ========================
// LIMENA KARYA: PAID SERVICES WORKFLOW
// ========================
app.get(
  '/api/service-requests',
  requireAuth,
  requireAccountType(['CUSTOMER', 'ADMIN', 'SUPERADMIN']),
  async (req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const isAdmin = req.accountType === 'ADMIN' || req.accountType === 'SUPERADMIN';

    const rows = isAdmin
      ? await db
          .select({
            request: serviceRequests,
            serviceName: servicesCatalog.name,
            serviceCode: servicesCatalog.code,
            basePriceIdr: servicesCatalog.basePriceIdr,
            customerName: users.name,
            customerEmail: users.email,
          })
          .from(serviceRequests)
          .innerJoin(servicesCatalog, eq(serviceRequests.serviceId, servicesCatalog.id))
          .innerJoin(users, eq(serviceRequests.customerUserId, users.id))
          .orderBy(desc(serviceRequests.createdAt))
      : await db
          .select({
            request: serviceRequests,
            serviceName: servicesCatalog.name,
            serviceCode: servicesCatalog.code,
            basePriceIdr: servicesCatalog.basePriceIdr,
            customerName: users.name,
            customerEmail: users.email,
          })
          .from(serviceRequests)
          .innerJoin(servicesCatalog, eq(serviceRequests.serviceId, servicesCatalog.id))
          .innerJoin(users, eq(serviceRequests.customerUserId, users.id))
          .where(eq(serviceRequests.customerUserId, req.dbUser!.id))
          .orderBy(desc(serviceRequests.createdAt));

    const allQuotations = await db
      .select()
      .from(quotations)
      .orderBy(desc(quotations.createdAt));
    const allContracts = await db
      .select()
      .from(contracts)
      .orderBy(desc(contracts.createdAt));
    const allInvoices = await db
      .select()
      .from(invoices)
      .orderBy(desc(invoices.createdAt));

    res.json({
      serviceRequests: rows.map((r) => ({
        ...r.request,
        serviceName: r.serviceName,
        serviceCode: r.serviceCode,
        basePriceIdr: r.basePriceIdr,
        customerName: r.customerName,
        customerEmail: r.customerEmail,
        quotations: allQuotations.filter(
          (q) => q.serviceRequestId === r.request.id,
        ),
        contract:
          allContracts.find((c) => c.serviceRequestId === r.request.id) ?? null,
        invoice:
          allInvoices.find((inv) => inv.serviceRequestId === r.request.id) ?? null,
      })),
    });
  } catch (error) {
    console.error('Failed to load service requests:', error);
    res.status(500).json({ error: 'Gagal memuat permintaan layanan Limena Karya.' });
  }
});

const createServiceRequestSchema = z.object({
  serviceId: z.number().int().positive(),
  projectTitle: z.string().trim().min(3, 'Judul proyek minimal 3 karakter').max(180),
  requirements: z.string().trim().min(15, 'Deskripsikan kebutuhan minimal 15 karakter').max(4000),
  wordCountEstimate: z.number().int().positive().max(500000).optional(),
  targetDeadline: z.string().trim().max(40).optional(),
  fileAssetId: z.number().int().positive().optional(),
});

app.post(
  '/api/service-requests',
  requireAuth,
  requireAccountType(['CUSTOMER']),
  async (req: AuthRequest, res) => {
  const parsed = createServiceRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Permintaan layanan tidak valid.',
    });
    return;
  }

  try {
    await ensureSeeded();
    const svc = await db
      .select()
      .from(servicesCatalog)
      .where(eq(servicesCatalog.id, parsed.data.serviceId))
      .limit(1);
    if (!svc[0]) {
      res.status(404).json({ error: 'Layanan tidak ditemukan.' });
      return;
    }

    const [created] = await db
      .insert(serviceRequests)
      .values({
        code: makeCode('LK'),
        customerUserId: req.dbUser!.id,
        serviceId: parsed.data.serviceId,
        projectTitle: parsed.data.projectTitle,
        requirements: parsed.data.requirements,
        wordCountEstimate: parsed.data.wordCountEstimate ?? null,
        targetDeadline: parsed.data.targetDeadline ?? null,
        status: 'REQUESTED',
      })
      .returning();

    if (parsed.data.fileAssetId) {
      await db
        .update(fileAssets)
        .set({ entityId: created.id })
        .where(
          and(
            eq(fileAssets.id, parsed.data.fileAssetId),
            eq(fileAssets.uploadedByUserId, req.dbUser!.id),
          ),
        );
    }

    res.status(201).json({ serviceRequest: created });
  } catch (error) {
    console.error('Failed to create service request:', error);
    res.status(500).json({ error: 'Gagal mengirim permintaan layanan.' });
  }
});

const createQuotationSchema = z.object({
  amountIdr: z.number().int().min(100000, 'Nominal quotation minimal Rp 100.000'),
  scopeSummary: z.string().trim().min(10, 'Ringkasan lingkup minimal 10 karakter').max(3000),
  estimatedDays: z.number().int().min(1).max(365),
  validDays: z.number().int().min(3).max(90).default(14),
});

app.post(
  '/api/service-requests/:id/quotations',
  requireAuth,
  requireRole(['ADMIN']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const parsed = createQuotationSchema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID permintaan layanan tidak valid.' });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Data quotation tidak valid.',
      });
      return;
    }

    try {
      const existing = await db
        .select()
        .from(serviceRequests)
        .where(eq(serviceRequests.id, id))
        .limit(1);
      const sr = existing[0];
      if (!sr) {
        res.status(404).json({ error: 'Permintaan layanan tidak ditemukan.' });
        return;
      }

      const check = getNextServiceRequestStatusOnAction(
        sr.status as any,
        'SEND_QUOTATION',
      );
      if (!check.valid || !check.nextStatus) {
        res.status(400).json({ error: check.error });
        return;
      }

      const result = await db.transaction(async (tx) => {
        const [quo] = await tx
          .insert(quotations)
          .values({
            code: makeCode('QUO'),
            serviceRequestId: sr.id,
            amountIdr: parsed.data.amountIdr,
            scopeSummary: parsed.data.scopeSummary,
            estimatedDays: parsed.data.estimatedDays,
            validUntil: futureDateIso(parsed.data.validDays),
            status: 'SENT',
          })
          .returning();

        const [updatedSr] = await tx
          .update(serviceRequests)
          .set({
            status: check.nextStatus,
            updatedAt: new Date(),
          })
          .where(eq(serviceRequests.id, sr.id))
          .returning();

        return { quotation: quo, serviceRequest: updatedSr };
      });

      res.status(201).json(result);
    } catch (error) {
      console.error('Failed to create quotation:', error);
      res.status(500).json({ error: 'Gagal menerbitkan quotation.' });
    }
  },
);

const quotationRespondSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  customerNotes: z.string().trim().max(1000).optional(),
});

app.post(
  '/api/quotations/:id/respond',
  requireAuth,
  requireAccountType(['CUSTOMER', 'ADMIN', 'SUPERADMIN']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const parsed = quotationRespondSchema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Respon quotation tidak valid.' });
      return;
    }

    try {
      const found = await db
        .select()
        .from(quotations)
        .where(eq(quotations.id, id))
        .limit(1);
      const quo = found[0];
      if (!quo) {
        res.status(404).json({ error: 'Quotation tidak ditemukan.' });
        return;
      }

      const srRows = await db
        .select()
        .from(serviceRequests)
        .where(eq(serviceRequests.id, quo.serviceRequestId))
        .limit(1);
      const sr = srRows[0];
      if (!sr) {
        res.status(404).json({ error: 'Permintaan layanan terkait tidak ditemukan.' });
        return;
      }

      if (sr.customerUserId !== req.dbUser!.id && req.dbUser!.role !== 'ADMIN') {
        res.status(403).json({ error: 'Hanya pelanggan terkait yang dapat menyetujui quotation.' });
        return;
      }

      const action =
        parsed.data.decision === 'APPROVE'
          ? 'APPROVE_QUOTATION'
          : 'REJECT_QUOTATION';
      const check = getNextServiceRequestStatusOnAction(sr.status as any, action);
      if (!check.valid || !check.nextStatus) {
        res.status(400).json({ error: check.error });
        return;
      }

      const result = await db.transaction(async (tx) => {
        const [updatedQuo] = await tx
          .update(quotations)
          .set({
            status: parsed.data.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED',
            customerNotes: parsed.data.customerNotes ?? null,
            respondedAt: new Date(),
          })
          .where(eq(quotations.id, quo.id))
          .returning();

        const [updatedSr] = await tx
          .update(serviceRequests)
          .set({
            status: check.nextStatus,
            updatedAt: new Date(),
          })
          .where(eq(serviceRequests.id, sr.id))
          .returning();

        return { quotation: updatedQuo, serviceRequest: updatedSr };
      });

      res.json(result);
    } catch (error) {
      console.error('Failed to respond to quotation:', error);
      res.status(500).json({ error: 'Gagal memperbarui status quotation.' });
    }
  },
);

app.post(
  '/api/service-requests/:id/issue-contract-invoice',
  requireAuth,
  requireRole(['ADMIN']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID permintaan layanan tidak valid.' });
      return;
    }

    try {
      const srRows = await db
        .select()
        .from(serviceRequests)
        .where(eq(serviceRequests.id, id))
        .limit(1);
      const sr = srRows[0];
      if (!sr) {
        res.status(404).json({ error: 'Permintaan layanan tidak ditemukan.' });
        return;
      }

      const check = getNextServiceRequestStatusOnAction(
        sr.status as any,
        'ISSUE_CONTRACT_AND_INVOICE',
      );
      if (!check.valid || !check.nextStatus) {
        res.status(400).json({ error: check.error });
        return;
      }

      const approvedQuo = await db
        .select()
        .from(quotations)
        .where(
          and(
            eq(quotations.serviceRequestId, sr.id),
            eq(quotations.status, 'APPROVED'),
          ),
        )
        .orderBy(desc(quotations.createdAt))
        .limit(1);

      if (!approvedQuo[0]) {
        res.status(400).json({ error: 'Quotation yang disetujui belum ditemukan.' });
        return;
      }

      const result = await db.transaction(async (tx) => {
        const [contract] = await tx
          .insert(contracts)
          .values({
            code: makeCode('CTR'),
            type: 'KARYA_SERVICE',
            userId: sr.customerUserId,
            serviceRequestId: sr.id,
            title: `Kontrak Layanan Limena Karya: ${sr.projectTitle}`,
            termsSummary: approvedQuo[0].scopeSummary,
            totalValueIdr: approvedQuo[0].amountIdr,
            status: 'ACTIVE',
          })
          .returning();

        const [invoice] = await tx
          .insert(invoices)
          .values({
            code: makeCode('INV'),
            userId: sr.customerUserId,
            sourceType: 'KARYA_SERVICE',
            serviceRequestId: sr.id,
            amountIdr: approvedQuo[0].amountIdr,
            status: 'UNPAID',
            dueDate: futureDateIso(7),
          })
          .returning();

        const [updatedSr] = await tx
          .update(serviceRequests)
          .set({
            status: check.nextStatus,
            updatedAt: new Date(),
          })
          .where(eq(serviceRequests.id, sr.id))
          .returning();

        return { contract, invoice, serviceRequest: updatedSr };
      });

      res.status(201).json(result);
    } catch (error) {
      console.error('Failed to issue contract and invoice:', error);
      res.status(500).json({ error: 'Gagal menerbitkan kontrak dan invoice.' });
    }
  },
);

// ========================
// INVOICES & PAYMENT VERIFICATION
// ========================
app.get('/api/invoices', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const isAdmin = req.accountType === 'ADMIN' || req.accountType === 'SUPERADMIN';
    const rows = isAdmin
      ? await db
          .select({
            invoice: invoices,
            customerName: users.name,
            customerEmail: users.email,
          })
          .from(invoices)
          .innerJoin(users, eq(invoices.userId, users.id))
          .orderBy(desc(invoices.createdAt))
      : await db
          .select({
            invoice: invoices,
            customerName: users.name,
            customerEmail: users.email,
          })
          .from(invoices)
          .innerJoin(users, eq(invoices.userId, users.id))
          .where(eq(invoices.userId, req.dbUser!.id))
          .orderBy(desc(invoices.createdAt));

    res.json({
      invoices: rows.map((r) => ({
        ...r.invoice,
        customerName: r.customerName,
        customerEmail: r.customerEmail,
      })),
    });
  } catch (error) {
    console.error('Failed to list invoices:', error);
    res.status(500).json({ error: 'Gagal memuat daftar invoice.' });
  }
});

const submitPaymentSchema = z.object({
  paymentMethod: z.string().trim().min(2).max(80),
  paymentReference: z.string().trim().min(3).max(120),
  paymentProofAssetId: z.number().int().positive().optional(),
});

app.post(
  '/api/invoices/:id/submit-payment',
  requireAuth,
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const parsed = submitPaymentSchema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Informasi konfirmasi pembayaran tidak valid.' });
      return;
    }

    try {
      const existing = await db
        .select()
        .from(invoices)
        .where(eq(invoices.id, id))
        .limit(1);
      const inv = existing[0];
      if (!inv) {
        res.status(404).json({ error: 'Invoice tidak ditemukan.' });
        return;
      }
      if (inv.userId !== req.dbUser!.id && req.dbUser!.role !== 'ADMIN') {
        res.status(403).json({ error: 'Akses ditolak untuk invoice ini.' });
        return;
      }
      if (inv.status === 'PAID') {
        res.status(400).json({ error: 'Invoice ini sudah lunas diverifikasi.' });
        return;
      }

      if (parsed.data.paymentProofAssetId) {
        const [proofAsset] = await db
          .select({ id: fileAssets.id, uploadedByUserId: fileAssets.uploadedByUserId })
          .from(fileAssets)
          .where(eq(fileAssets.id, parsed.data.paymentProofAssetId))
          .limit(1);
        if (!proofAsset || (proofAsset.uploadedByUserId !== req.dbUser!.id && req.dbUser!.role !== 'ADMIN')) {
          res.status(403).json({ error: 'Bukti pembayaran tidak valid atau bukan milik Anda.' });
          return;
        }
      }

      const [updated] = await db
        .update(invoices)
        .set({
          status: 'AWAITING_VERIFICATION',
          paymentMethod: parsed.data.paymentMethod,
          paymentReference: parsed.data.paymentReference,
          paymentProofAssetId: parsed.data.paymentProofAssetId ?? null,
          paidAt: new Date(),
        })
        .where(eq(invoices.id, inv.id))
        .returning();

      const paymentRecord = await ensurePaymentRecordOnSubmit({
        invoiceId: inv.id,
        userId: req.dbUser!.id,
        amountIdr: inv.amountIdr,
        method: parsed.data.paymentMethod,
        referenceCode: parsed.data.paymentReference,
        proofAssetId: parsed.data.paymentProofAssetId ?? null,
      });

      await recordPaymentSubmittedLog(inv.id, {
        id: req.dbUser!.id,
        name: req.dbUser!.name,
      });

      res.json({ invoice: updated, payment: paymentRecord });
    } catch (error) {
      console.error('Failed to submit payment:', error);
      res.status(500).json({ error: 'Gagal mengirim konfirmasi pembayaran.' });
    }
  },
);

const verifyPaymentSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
});

app.patch(
  '/api/invoices/:id/verify',
  requireAuth,
  requireRole(['ADMIN']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const parsed = verifyPaymentSchema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Keputusan verifikasi tidak valid.' });
      return;
    }

    try {
      const existing = await db
        .select()
        .from(invoices)
        .where(eq(invoices.id, id))
        .limit(1);
      const inv = existing[0];
      if (!inv) {
        res.status(404).json({ error: 'Invoice tidak ditemukan.' });
        return;
      }

      if (parsed.data.decision === 'REJECT') {
        const [rejectedInv] = await db
          .update(invoices)
          .set({
            status: 'REJECTED',
            verifiedByUserId: req.dbUser!.id,
            verifiedAt: new Date(),
          })
          .where(eq(invoices.id, inv.id))
          .returning();
        await recordPaymentVerificationEvent({
          invoiceId: inv.id,
          approved: false,
          actorUserId: req.dbUser!.id,
        });
        await recordPaymentVerifiedLog(inv.id, false, {
          id: req.dbUser!.id,
          name: req.dbUser!.name,
        });
        res.json({ invoice: rejectedInv });
        return;
      }

      const result = await db.transaction(async (tx) => {
        const [paidInv] = await tx
          .update(invoices)
          .set({
            status: 'PAID',
            paidAt: inv.paidAt ?? new Date(),
            verifiedByUserId: req.dbUser!.id,
            verifiedAt: new Date(),
          })
          .where(eq(invoices.id, inv.id))
          .returning();

        // Trigger Limena Karya production start eligibility
        if (inv.sourceType === 'KARYA_SERVICE' && inv.serviceRequestId) {
          const [sr] = await tx
            .select()
            .from(serviceRequests)
            .where(eq(serviceRequests.id, inv.serviceRequestId))
            .limit(1);

          if (sr) {
            await tx
              .update(serviceRequests)
              .set({ status: 'IN_PROGRESS', updatedAt: new Date() })
              .where(eq(serviceRequests.id, sr.id));

            await tx
              .update(contracts)
              .set({ status: 'SIGNED', signedAt: new Date() })
              .where(eq(contracts.serviceRequestId, sr.id));

            const [existingJob] = await tx
              .select({ id: productionJobs.id })
              .from(productionJobs)
              .where(eq(productionJobs.serviceRequestId, sr.id))
              .limit(1);

            if (!existingJob) {
              await tx.insert(productionJobs).values({
                code: makeCode('PRD'),
                title: sr.projectTitle,
                imprint: 'KARYA',
                serviceRequestId: sr.id,
                ownerUserId: sr.customerUserId,
                stage: 'EDITING',
                progressPct: getProductionProgress('EDITING'),
                notes: 'Pembayaran terverifikasi. Pekerjaan layanan Limena Karya dimulai.',
              });
            }
          }
        }

        // Trigger Bookstore order fulfillment + contract-based royalty ledger entries
        if (inv.sourceType === 'BOOK_ORDER' && inv.orderId) {
          await tx
            .update(orders)
            .set({ status: 'PAID' })
            .where(eq(orders.id, inv.orderId));

          const items = await tx
            .select()
            .from(orderItems)
            .where(eq(orderItems.orderId, inv.orderId));

          const periodMonth = new Date().toISOString().slice(0, 7);
          for (const item of items) {
            const [book] = await tx
              .select()
              .from(books)
              .where(eq(books.id, item.bookId))
              .limit(1);

            if (book) {
              await tx
                .update(books)
                .set({
                  stock: Math.max(0, book.stock - item.quantity),
                })
                .where(eq(books.id, book.id));

              const [existingRoyalty] = await tx
                .select({ id: royaltyLedger.id })
                .from(royaltyLedger)
                .where(
                  and(
                    eq(royaltyLedger.orderId, inv.orderId),
                    eq(royaltyLedger.bookId, book.id),
                  ),
                )
                .limit(1);

              if (!existingRoyalty) {
                let effectiveRatePct = book.royaltyRatePct;
                let contractId: number | null = null;
                if (book.authorUserId) {
                  const [activeContract] = await tx
                    .select()
                    .from(contracts)
                    .where(
                      and(
                        eq(contracts.userId, book.authorUserId),
                        eq(contracts.type, 'PUSTAKA_PUBLISHING'),
                        isNull(contracts.deletedAt),
                      ),
                    )
                    .orderBy(desc(contracts.createdAt))
                    .limit(1);
                  if (activeContract && typeof activeContract.royaltyPct === 'number') {
                    effectiveRatePct = activeContract.royaltyPct;
                    contractId = activeContract.id;
                  }
                }
                const calc = calculateContractRoyalty({
                  grossRevenueIdr: item.subtotalIdr,
                  royaltyPct: effectiveRatePct,
                });
                await tx.insert(royaltyLedger).values({
                  bookId: book.id,
                  authorUserId: book.authorUserId,
                  orderId: inv.orderId,
                  contractId,
                  periodMonth,
                  unitsSold: item.quantity,
                  grossRevenueIdr: item.subtotalIdr,
                  royaltyPct: Math.round(calc.effectiveRoyaltyPct),
                  grossRoyaltyIdr: calc.grossRoyaltyIdr,
                  contractDeductionIdr: calc.deductionIdr,
                  royaltyAmountIdr: calc.netRoyaltyIdr,
                  payoutStatus: 'ACCRUED',
                });
              }
            }
          }
        }

        return paidInv;
      });

      await recordPaymentVerificationEvent({
        invoiceId: inv.id,
        approved: true,
        actorUserId: req.dbUser!.id,
      });
      await recordPaymentVerifiedLog(inv.id, true, {
        id: req.dbUser!.id,
        name: req.dbUser!.name,
      });

      res.json({ invoice: result });
    } catch (error) {
      console.error('Failed to verify payment:', error);
      res.status(500).json({ error: 'Gagal memverifikasi pembayaran.' });
    }
  },
);

// ========================
// PRODUCTION PIPELINE
// ========================
app.get('/api/production', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const isStaff =
      req.accountType === 'ADMIN' || req.accountType === 'SUPERADMIN';

    const rows = isStaff
      ? await db
          .select({
            job: productionJobs,
            ownerName: users.name,
          })
          .from(productionJobs)
          .innerJoin(users, eq(productionJobs.ownerUserId, users.id))
          .orderBy(desc(productionJobs.updatedAt))
      : await db
          .select({
            job: productionJobs,
            ownerName: users.name,
          })
          .from(productionJobs)
          .innerJoin(users, eq(productionJobs.ownerUserId, users.id))
          .where(eq(productionJobs.ownerUserId, req.dbUser!.id))
          .orderBy(desc(productionJobs.updatedAt));

    res.json({
      jobs: rows.map((r) => ({ ...r.job, ownerName: r.ownerName })),
    });
  } catch (error) {
    console.error('Failed to load production jobs:', error);
    res.status(500).json({ error: 'Gagal memuat lini produksi buku.' });
  }
});

const updateProductionSchema = z.object({
  stage: z.enum(PRODUCTION_STAGES as unknown as [string, ...string[]]),
  isbnAssigned: z.string().trim().max(40).optional().nullable(),
  printRun: z.number().int().nonnegative().max(100000).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

app.patch(
  '/api/production/:id',
  requireAuth,
  requireRole(['ADMIN', 'EDITOR']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const parsed = updateProductionSchema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Data pembaruan produksi tidak valid.' });
      return;
    }

    try {
      const stage = parsed.data.stage as any;
      const [updated] = await db
        .update(productionJobs)
        .set({
          stage,
          progressPct: getProductionProgress(stage),
          isbnAssigned: parsed.data.isbnAssigned ?? null,
          printRun: parsed.data.printRun ?? null,
          notes: parsed.data.notes ?? null,
          updatedAt: new Date(),
        })
        .where(eq(productionJobs.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Proyek produksi tidak ditemukan.' });
        return;
      }

      if (stage === 'DISTRIBUTION_READY' && updated.serviceRequestId) {
        await db
          .update(serviceRequests)
          .set({ status: 'COMPLETED', updatedAt: new Date() })
          .where(eq(serviceRequests.id, updated.serviceRequestId));
      }

      res.json({ job: updated });
    } catch (error) {
      console.error('Failed to update production job:', error);
      res.status(500).json({ error: 'Gagal memperbarui tahap produksi.' });
    }
  },
);

// ========================
// BOOKSTORE ORDERS
// ========================
app.get('/api/orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const isAdmin = req.accountType === 'ADMIN' || req.accountType === 'SUPERADMIN';
    const orderRows = isAdmin
      ? await db.select().from(orders).orderBy(desc(orders.createdAt))
      : await db
          .select()
          .from(orders)
          .where(eq(orders.userId, req.dbUser!.id))
          .orderBy(desc(orders.createdAt));

    const allItems = await db
      .select({
        item: orderItems,
        bookTitle: books.title,
        bookSlug: books.slug,
      })
      .from(orderItems)
      .innerJoin(books, eq(orderItems.bookId, books.id));

    const allInvoices = await db.select().from(invoices);

    res.json({
      orders: orderRows.map((o) => ({
        ...o,
        items: allItems
          .filter((i) => i.item.orderId === o.id)
          .map((i) => ({
            ...i.item,
            bookTitle: i.bookTitle,
            bookSlug: i.bookSlug,
          })),
        invoice: allInvoices.find((inv) => inv.orderId === o.id) ?? null,
      })),
    });
  } catch (error) {
    console.error('Failed to fetch orders:', error);
    res.status(500).json({ error: 'Gagal memuat riwayat pesanan.' });
  }
});

const createOrderSchema = z.object({
  recipientName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(40),
  shippingAddress: z.string().trim().min(10).max(500),
  items: z
    .array(
      z.object({
        bookId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(100),
      }),
    )
    .min(1),
});

app.post('/api/orders', requireAuth, async (req: AuthRequest, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data pengiriman atau keranjang tidak valid.' });
    return;
  }

  try {
    await ensureSeeded();
    const resolvedItems: Array<{
      bookId: number;
      quantity: number;
      unitPriceIdr: number;
      subtotalIdr: number;
    }> = [];

    for (const item of parsed.data.items) {
      const [book] = await db
        .select()
        .from(books)
        .where(and(eq(books.id, item.bookId), eq(books.isPublished, true)))
        .limit(1);

      if (!book) {
        res.status(404).json({ error: 'Salah satu buku tidak ditemukan.' });
        return;
      }
      if (book.stock < item.quantity) {
        res.status(400).json({
          error: `Stok buku "${book.title}" tersisa ${book.stock} eksemplar.`,
        });
        return;
      }
      resolvedItems.push({
        bookId: book.id,
        quantity: item.quantity,
        unitPriceIdr: book.priceIdr,
        subtotalIdr: book.priceIdr * item.quantity,
      });
    }

    const totalIdr = calculateOrderSubtotal(resolvedItems);

    const created = await db.transaction(async (tx) => {
      const [order] = await tx
        .insert(orders)
        .values({
          code: makeCode('ORD'),
          userId: req.dbUser!.id,
          recipientName: parsed.data.recipientName,
          phone: parsed.data.phone,
          shippingAddress: parsed.data.shippingAddress,
          totalIdr,
          status: 'PENDING_PAYMENT',
        })
        .returning();

      for (const item of resolvedItems) {
        await tx.insert(orderItems).values({
          orderId: order.id,
          bookId: item.bookId,
          quantity: item.quantity,
          unitPriceIdr: item.unitPriceIdr,
          subtotalIdr: item.subtotalIdr,
        });
      }

      const [invoice] = await tx
        .insert(invoices)
        .values({
          code: makeCode('INV'),
          userId: req.dbUser!.id,
          sourceType: 'BOOK_ORDER',
          orderId: order.id,
          amountIdr: totalIdr,
          status: 'UNPAID',
          dueDate: futureDateIso(3),
        })
        .returning();

      return { order, invoice };
    });

    res.status(201).json(created);
  } catch (error) {
    console.error('Failed to create bookstore order:', error);
    res.status(500).json({ error: 'Gagal membuat pesanan buku.' });
  }
});

// ========================
// REPORTS, CATALOG & ADMIN
// ========================
app.get('/api/reports/sales-royalties', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const isAdmin = req.accountType === 'ADMIN' || req.accountType === 'SUPERADMIN';

    const rows = isAdmin
      ? await db
          .select({
            entry: royaltyLedger,
            bookTitle: books.title,
            bookImprint: books.imprint,
            authorName: books.authorName,
          })
          .from(royaltyLedger)
          .innerJoin(books, eq(royaltyLedger.bookId, books.id))
          .orderBy(desc(royaltyLedger.createdAt))
      : await db
          .select({
            entry: royaltyLedger,
            bookTitle: books.title,
            bookImprint: books.imprint,
            authorName: books.authorName,
          })
          .from(royaltyLedger)
          .innerJoin(books, eq(royaltyLedger.bookId, books.id))
          .where(eq(royaltyLedger.authorUserId, req.dbUser!.id))
          .orderBy(desc(royaltyLedger.createdAt));

    const totals = rows.reduce(
      (acc, r) => {
        acc.totalUnits += r.entry.unitsSold;
        acc.totalRevenueIdr += r.entry.grossRevenueIdr;
        acc.totalRoyaltyIdr += r.entry.royaltyAmountIdr;
        if (r.entry.payoutStatus === 'PAID') {
          acc.paidRoyaltyIdr += r.entry.royaltyAmountIdr;
        } else {
          acc.accruedRoyaltyIdr += r.entry.royaltyAmountIdr;
        }
        return acc;
      },
      {
        totalUnits: 0,
        totalRevenueIdr: 0,
        totalRoyaltyIdr: 0,
        paidRoyaltyIdr: 0,
        accruedRoyaltyIdr: 0,
      },
    );

    res.json({
      entries: rows.map((r) => ({
        ...r.entry,
        bookTitle: r.bookTitle,
        bookImprint: r.bookImprint,
        authorName: r.authorName,
      })),
      totals,
    });
  } catch (error) {
    console.error('Failed to fetch royalty report:', error);
    res.status(500).json({ error: 'Gagal memuat laporan penjualan dan royalti.' });
  }
});

app.use('/api/author-portal', authorPortalRouter);
app.use('/api/customer', customerPortalRouter);
app.use('/api/karya', karyaPublicRouter);
app.use('/api/ecommerce', ecommerceRouter);
app.use('/api/admin/ecommerce', ecommerceAdminRouter);
app.use('/api/admin/customer-projects', customerAdminRouter);
app.use('/api/admin/karya', karyaAdminRouter);
app.use('/api/admin/editorial', editorialRouter);
app.use('/api/admin/reports', reportsRouter);
app.use('/api/admin', adminRouter);
app.use('/api/v1', corsAllowlistMiddleware, v1ApiLimiter, v1Router);

app.all('/api/*', apiNotFoundHandler);
app.use(apiErrorHandler);

async function startServer() {
  const isProd = serverConfig.isProduction;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `LIMENA server (${serverConfig.appEnv}) running on http://0.0.0.0:${PORT}`,
    );
  });
}

startServer();
