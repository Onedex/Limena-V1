import { Router } from 'express';
import { z } from 'zod';
import { ensureSeeded } from '../../db/seed.ts';
import { PRODUCTION_STAGES } from '../../lib/domain.ts';
import {
  type AuthRequest,
  requireAccountType,
  requireAuth,
  requirePermission,
} from '../../middleware/auth.ts';
import { recordAuditLog } from '../middleware/security.ts';
import * as adminSvc from '../services/adminModules.service.ts';
import * as opsSvc from '../services/operations.service.ts';
import { recordPaymentVerifiedLog } from '../services/karya.service.ts';
import { recordPaymentVerificationEvent } from '../services/customerPortal.service.ts';

export const adminRouter = Router();

// Every admin API route requires authenticated ADMIN or SUPERADMIN user with explicit RBAC permission
adminRouter.use(requireAuth);
adminRouter.use(requireAccountType(['ADMIN', 'SUPERADMIN']));

// ============================================================
// OVERVIEW & ANALYTICS
// ============================================================
adminRouter.get(
  '/overview',
  requirePermission('dashboard:read'),
  async (_req, res) => {
    try {
      await ensureSeeded();
      const data = await adminSvc.getAdminOverviewData();
      res.json(data);
    } catch (err) {
      console.error('Admin overview failed:', err);
      res.status(500).json({ error: 'Gagal memuat ringkasan dashboard admin.' });
    }
  },
);

adminRouter.get(
  '/summary',
  requirePermission('dashboard:read'),
  async (_req, res) => {
    try {
      await ensureSeeded();
      const data = await adminSvc.getAdminOverviewData();
      res.json({
        manuscriptsTotal: data.manuscriptsTotal,
        serviceRequestsTotal: data.serviceRequestsTotal,
        pendingPaymentVerifications: data.pendingPaymentVerifications,
        activeProductionJobs: data.activeProductionJobs,
      });
    } catch (err) {
      console.error('Admin summary failed:', err);
      res.status(500).json({ error: 'Gagal memuat ringkasan dashboard.' });
    }
  },
);

// ============================================================
// BOOKS, FORMATS, CHANNELS, IMPRINTS, CATEGORIES, AUTHORS
// ============================================================
const bookPayloadSchema = z.object({
  title: z.string().trim().min(2).max(200),
  subtitle: z.string().trim().max(240).optional().nullable(),
  imprint: z.enum(['PUSTAKA', 'KARYA']),
  authorName: z.string().trim().min(2).max(140),
  authorUserId: z.number().int().positive().optional().nullable(),
  category: z.string().trim().min(2).max(100),
  isbn: z.string().trim().max(40).optional().nullable(),
  priceIdr: z.number().int().min(0),
  stock: z.number().int().min(0),
  pages: z.number().int().min(1),
  dimensions: z.string().trim().max(60).optional().nullable(),
  publishYear: z.number().int().min(1900).max(2100).optional(),
  coverUrl: z.string().trim().max(600).optional().nullable(),
  ebookAssetId: z.number().int().positive().optional().nullable(),
  ebookUrl: z.string().trim().max(600).optional().nullable(),
  synopsis: z.string().trim().min(10).max(5000),
  tableOfContents: z.string().trim().max(4000).optional().nullable(),
  previewExcerpt: z.string().trim().max(4000).optional().nullable(),
  royaltyRatePct: z.number().int().min(0).max(70).default(15),
  isFeatured: z.boolean().default(false),
  isPublished: z.boolean().default(true),
});

adminRouter.get('/books', requirePermission('books:read'), async (_req, res) => {
  try {
    await ensureSeeded();
    const data = await adminSvc.listAdminBooksData();
    res.json(data);
  } catch (err) {
    console.error('Admin books list failed:', err);
    res.status(500).json({ error: 'Gagal memuat daftar buku katalog.' });
  }
});

adminRouter.post(
  '/books',
  requirePermission('books:write'),
  async (req: AuthRequest, res) => {
    const parsed = bookPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data buku tidak valid.' });
      return;
    }
    try {
      const book = await adminSvc.createAdminBook(parsed.data);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'BOOK_CREATE',
        entityType: 'books',
        entityId: book.id,
        req,
        metadata: { title: book.title, imprint: book.imprint },
      });
      res.status(201).json({ book });
    } catch (err) {
      console.error('Admin book create failed:', err);
      res.status(500).json({ error: 'Gagal menambahkan buku baru.' });
    }
  },
);

adminRouter.patch(
  '/books/:id',
  requirePermission('books:write'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const parsed = bookPayloadSchema.partial().safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Data pembaruan buku tidak valid.' });
      return;
    }
    try {
      const book = await adminSvc.updateAdminBook(id, parsed.data);
      if (!book) {
        res.status(404).json({ error: 'Buku tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'BOOK_UPDATE',
        entityType: 'books',
        entityId: book.id,
        req,
        metadata: { title: book.title },
      });
      res.json({ book });
    } catch (err) {
      console.error('Admin book update failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui buku.' });
    }
  },
);

adminRouter.delete(
  '/books/:id',
  requirePermission('books:delete'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID buku tidak valid.' });
      return;
    }
    try {
      const book = await adminSvc.archiveAdminBook(id);
      if (!book) {
        res.status(404).json({ error: 'Buku tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'BOOK_ARCHIVE',
        entityType: 'books',
        entityId: book.id,
        req,
      });
      res.json({ book });
    } catch (err) {
      console.error('Admin book archive failed:', err);
      res.status(500).json({ error: 'Gagal mengarsipkan buku.' });
    }
  },
);

adminRouter.put(
  '/books/:id/formats',
  requirePermission('books:write'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      formats: z.array(
        z.object({
          formatType: z.enum(['PAPERBACK', 'HARDCOVER', 'EPUB', 'PDF']),
          isbn: z.string().trim().max(40).optional().nullable(),
          priceIdr: z.number().int().min(0),
          weightGrams: z.number().int().min(0).optional(),
          dimensions: z.string().trim().max(60).optional().nullable(),
          isAvailable: z.boolean().default(true),
        }),
      ),
    });
    const parsed = schema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Daftar format buku tidak valid.' });
      return;
    }
    try {
      const formats = await adminSvc.replaceBookFormats(id, parsed.data.formats);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'BOOK_FORMATS_UPDATE',
        entityType: 'books',
        entityId: id,
        req,
      });
      res.json({ formats });
    } catch (err) {
      console.error('Update book formats failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui format buku.' });
    }
  },
);

adminRouter.put(
  '/books/:id/channels',
  requirePermission('books:write'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      listings: z.array(
        z.object({
          channelId: z.string().uuid(),
          externalUrl: z.string().trim().max(400).optional().nullable(),
          channelPriceIdr: z.number().int().min(0).optional().nullable(),
          isListed: z.boolean().default(true),
        }),
      ),
    });
    const parsed = schema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Konfigurasi kanal marketplace tidak valid.' });
      return;
    }
    try {
      const listings = await adminSvc.replaceBookChannels(id, parsed.data.listings);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'BOOK_CHANNELS_UPDATE',
        entityType: 'books',
        entityId: id,
        req,
      });
      res.json({ listings });
    } catch (err) {
      console.error('Update book channels failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui kanal distribusi buku.' });
    }
  },
);

// Imprints
adminRouter.get('/imprints', requirePermission('books:read'), async (_req, res) => {
  try {
    const rows = await adminSvc.listImprints();
    res.json({ imprints: rows.filter((i) => !i.deletedAt) });
  } catch (err) {
    console.error('List imprints failed:', err);
    res.status(500).json({ error: 'Gagal memuat daftar imprint.' });
  }
});

const imprintSchema = z.object({
  code: z.string().trim().min(2).max(30),
  name: z.string().trim().min(2).max(120),
  tagline: z.string().trim().max(240).optional().nullable(),
  description: z.string().trim().min(4).max(1000),
  accentHex: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/),
  isActive: z.boolean().default(true),
});

adminRouter.post(
  '/imprints',
  requirePermission('books:write'),
  async (req: AuthRequest, res) => {
    const parsed = imprintSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data imprint tidak valid.' });
      return;
    }
    try {
      const imprint = await adminSvc.upsertImprint(parsed.data);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'IMPRINT_CREATE',
        entityType: 'imprints',
        entityId: imprint.id,
        req,
      });
      res.status(201).json({ imprint });
    } catch (err) {
      console.error('Create imprint failed:', err);
      res.status(500).json({ error: 'Gagal membuat imprint baru.' });
    }
  },
);

adminRouter.patch(
  '/imprints/:id',
  requirePermission('books:write'),
  async (req: AuthRequest, res) => {
    const parsed = imprintSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data imprint tidak valid.' });
      return;
    }
    try {
      const imprint = await adminSvc.upsertImprint({
        ...parsed.data,
        id: req.params.id,
      });
      if (!imprint) {
        res.status(404).json({ error: 'Imprint tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'IMPRINT_UPDATE',
        entityType: 'imprints',
        entityId: imprint.id,
        req,
      });
      res.json({ imprint });
    } catch (err) {
      console.error('Update imprint failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui imprint.' });
    }
  },
);

adminRouter.delete(
  '/imprints/:id',
  requirePermission('books:delete'),
  async (req: AuthRequest, res) => {
    try {
      const imprint = await adminSvc.archiveImprint(req.params.id);
      if (!imprint) {
        res.status(404).json({ error: 'Imprint tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'IMPRINT_ARCHIVE',
        entityType: 'imprints',
        entityId: imprint.id,
        req,
      });
      res.json({ imprint });
    } catch (err) {
      console.error('Archive imprint failed:', err);
      res.status(500).json({ error: 'Gagal mengarsipkan imprint.' });
    }
  },
);

// Categories
adminRouter.get('/categories', requirePermission('books:read'), async (_req, res) => {
  try {
    const rows = await adminSvc.listBookCategories();
    res.json({ categories: rows });
  } catch (err) {
    console.error('List categories failed:', err);
    res.status(500).json({ error: 'Gagal memuat kategori buku.' });
  }
});

const categorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().max(120).optional(),
  description: z.string().trim().max(400).optional().nullable(),
});

adminRouter.post(
  '/categories',
  requirePermission('books:write'),
  async (req: AuthRequest, res) => {
    const parsed = categorySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data kategori buku tidak valid.' });
      return;
    }
    try {
      const category = await adminSvc.createOrUpdateCategory(parsed.data);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'CATEGORY_CREATE',
        entityType: 'categories',
        entityId: category.id,
        req,
      });
      res.status(201).json({ category });
    } catch (err) {
      console.error('Create category failed:', err);
      res.status(500).json({ error: 'Gagal membuat kategori buku.' });
    }
  },
);

adminRouter.patch(
  '/categories/:id',
  requirePermission('books:write'),
  async (req: AuthRequest, res) => {
    const parsed = categorySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data kategori buku tidak valid.' });
      return;
    }
    try {
      const category = await adminSvc.createOrUpdateCategory({
        ...parsed.data,
        id: req.params.id,
      });
      if (!category) {
        res.status(404).json({ error: 'Kategori tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'CATEGORY_UPDATE',
        entityType: 'categories',
        entityId: category.id,
        req,
      });
      res.json({ category });
    } catch (err) {
      console.error('Update category failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui kategori buku.' });
    }
  },
);

adminRouter.delete(
  '/categories/:id',
  requirePermission('books:delete'),
  async (req: AuthRequest, res) => {
    try {
      const category = await adminSvc.archiveCategory(req.params.id);
      if (!category) {
        res.status(404).json({ error: 'Kategori tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'CATEGORY_ARCHIVE',
        entityType: 'categories',
        entityId: category.id,
        req,
      });
      res.json({ category });
    } catch (err) {
      console.error('Archive category failed:', err);
      res.status(500).json({ error: 'Gagal mengarsipkan kategori.' });
    }
  },
);

// Authors
adminRouter.get('/authors', requirePermission('authors:manage'), async (_req, res) => {
  try {
    const data = await adminSvc.listAdminAuthors();
    res.json({
      authors: data.authors.filter((a) => !a.deletedAt),
      candidateUsers: data.candidateUsers,
    });
  } catch (err) {
    console.error('List authors failed:', err);
    res.status(500).json({ error: 'Gagal memuat data penulis.' });
  }
});

const authorSchema = z.object({
  userId: z.number().int().positive().optional(),
  penName: z.string().trim().min(2).max(140),
  expertise: z.string().trim().max(180).optional().nullable(),
  biography: z.string().trim().max(2500).optional().nullable(),
  affiliation: z.string().trim().max(180).optional().nullable(),
  avatarUrl: z.string().trim().max(400).optional().nullable(),
  royaltyBankName: z.string().trim().max(80).optional().nullable(),
  royaltyAccountNumber: z.string().trim().max(80).optional().nullable(),
  npwp: z.string().trim().max(40).optional().nullable(),
});

adminRouter.post(
  '/authors',
  requirePermission('authors:manage'),
  async (req: AuthRequest, res) => {
    const parsed = authorSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data profil penulis tidak valid.' });
      return;
    }
    try {
      const author = await adminSvc.upsertAdminAuthor(parsed.data);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'AUTHOR_CREATE',
        entityType: 'author_profiles',
        entityId: author.id,
        req,
      });
      res.status(201).json({ author });
    } catch (err: any) {
      console.error('Create author failed:', err);
      res.status(400).json({ error: err?.message || 'Gagal menambah profil penulis.' });
    }
  },
);

adminRouter.patch(
  '/authors/:id',
  requirePermission('authors:manage'),
  async (req: AuthRequest, res) => {
    const parsed = authorSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data profil penulis tidak valid.' });
      return;
    }
    try {
      const author = await adminSvc.upsertAdminAuthor({
        ...parsed.data,
        id: req.params.id,
      });
      if (!author) {
        res.status(404).json({ error: 'Profil penulis tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'AUTHOR_UPDATE',
        entityType: 'author_profiles',
        entityId: author.id,
        req,
      });
      res.json({ author });
    } catch (err) {
      console.error('Update author failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui profil penulis.' });
    }
  },
);

adminRouter.delete(
  '/authors/:id',
  requirePermission('authors:manage'),
  async (req: AuthRequest, res) => {
    try {
      const author = await adminSvc.archiveAdminAuthor(req.params.id);
      if (!author) {
        res.status(404).json({ error: 'Profil penulis tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'AUTHOR_ARCHIVE',
        entityType: 'author_profiles',
        entityId: author.id,
        req,
      });
      res.json({ author });
    } catch (err) {
      console.error('Archive author failed:', err);
      res.status(500).json({ error: 'Gagal mengarsipkan profil penulis.' });
    }
  },
);

// ============================================================
// SUBMISSIONS, CURATION, EDITORIAL & PRODUCTION
// ============================================================
adminRouter.get(
  '/submissions',
  requirePermission('submissions:read'),
  async (_req, res) => {
    try {
      const data = await adminSvc.listSubmissionsAndEditorial();
      res.json(data);
    } catch (err) {
      console.error('List submissions failed:', err);
      res.status(500).json({ error: 'Gagal memuat antrean naskah.' });
    }
  },
);

adminRouter.post(
  '/submissions/:id/review',
  requirePermission('submissions:evaluate'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      originalityScore: z.number().int().min(0).max(100),
      structureScore: z.number().int().min(0).max(100),
      marketScore: z.number().int().min(0).max(100),
      reviewNotes: z.string().trim().min(5).max(3000),
    });
    const parsed = schema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Data review editorial tidak valid.' });
      return;
    }
    try {
      const review = await adminSvc.addEditorialReview(
        id,
        req.dbUser!.id,
        parsed.data,
      );
      if (!review) {
        res.status(404).json({ error: 'Naskah tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'EDITORIAL_REVIEW_CREATE',
        entityType: 'manuscripts',
        entityId: id,
        req,
      });
      res.status(201).json({ review });
    } catch (err) {
      console.error('Add editorial review failed:', err);
      res.status(500).json({ error: 'Gagal menyimpan catatan review editorial.' });
    }
  },
);

adminRouter.patch(
  '/submissions/:id/evaluate',
  requirePermission('submissions:evaluate'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      grade: z.enum(['A', 'B', 'C', 'D']),
      editorialScore: z.number().int().min(0).max(100),
      editorialNotes: z.string().trim().min(5).max(3000),
      createPublishingContract: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Data keputusan kurasi tidak valid.' });
      return;
    }
    try {
      const manuscript = await adminSvc.evaluateAdminManuscript(
        id,
        req.dbUser!.id,
        parsed.data,
      );
      if (!manuscript) {
        res.status(404).json({ error: 'Naskah tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'MANUSCRIPT_EVALUATE',
        entityType: 'manuscripts',
        entityId: id,
        req,
        metadata: { grade: parsed.data.grade, score: parsed.data.editorialScore },
      });
      res.json({ manuscript });
    } catch (err) {
      console.error('Evaluate manuscript failed:', err);
      res.status(500).json({ error: 'Gagal menyimpan keputusan kurasi.' });
    }
  },
);

adminRouter.patch(
  '/submissions/:id/archive',
  requirePermission('submissions:evaluate'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID naskah tidak valid.' });
      return;
    }
    try {
      const manuscript = await adminSvc.archiveManuscript(id);
      if (!manuscript) {
        res.status(404).json({ error: 'Naskah tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'MANUSCRIPT_ARCHIVE',
        entityType: 'manuscripts',
        entityId: id,
        req,
      });
      res.json({ manuscript });
    } catch (err) {
      console.error('Archive manuscript failed:', err);
      res.status(500).json({ error: 'Gagal mengarsipkan naskah.' });
    }
  },
);

// Production
adminRouter.get(
  '/production',
  requirePermission('production:manage'),
  async (_req, res) => {
    try {
      const data = await adminSvc.listProductionAndTasks();
      res.json(data);
    } catch (err) {
      console.error('List production failed:', err);
      res.status(500).json({ error: 'Gagal memuat data produksi buku.' });
    }
  },
);

adminRouter.post(
  '/production',
  requirePermission('production:manage'),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      title: z.string().trim().min(2).max(200),
      imprint: z.enum(['PUSTAKA', 'KARYA']),
      ownerUserId: z.number().int().positive(),
      stage: z.enum(PRODUCTION_STAGES as [string, ...string[]]).default('EDITING'),
      isbnAssigned: z.string().trim().max(40).optional().nullable(),
      printRun: z.number().int().positive().optional().nullable(),
      notes: z.string().trim().max(1000).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data proyek produksi tidak valid.' });
      return;
    }
    try {
      const job = await adminSvc.createProductionJob({
        ...parsed.data,
        stage: parsed.data.stage as any,
      });
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'PRODUCTION_CREATE',
        entityType: 'production_jobs',
        entityId: job.id,
        req,
      });
      res.status(201).json({ job });
    } catch (err) {
      console.error('Create production job failed:', err);
      res.status(500).json({ error: 'Gagal membuat proyek produksi baru.' });
    }
  },
);

adminRouter.patch(
  '/production/:id',
  requirePermission('production:manage'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      stage: z.enum(PRODUCTION_STAGES as [string, ...string[]]).optional(),
      isbnAssigned: z.string().trim().max(40).optional().nullable(),
      printRun: z.number().int().positive().optional().nullable(),
      notes: z.string().trim().max(1000).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Data pembaruan produksi tidak valid.' });
      return;
    }
    try {
      const job = await adminSvc.updateProductionJob(id, {
        ...parsed.data,
        stage: parsed.data.stage as any,
      });
      if (!job) {
        res.status(404).json({ error: 'Proyek produksi tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'PRODUCTION_UPDATE',
        entityType: 'production_jobs',
        entityId: id,
        req,
      });
      res.json({ job });
    } catch (err) {
      console.error('Update production job failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui proyek produksi.' });
    }
  },
);

adminRouter.post(
  '/production/:id/tasks',
  requirePermission('production:manage'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      stage: z.string().trim().min(2).max(50),
      title: z.string().trim().min(2).max(180),
      assigneeUserId: z.number().int().positive().optional().nullable(),
      dueDate: z.string().trim().max(30).optional().nullable(),
      description: z.string().trim().max(1000).optional().nullable(),
      fileAssetId: z.number().int().positive().optional().nullable(),
      fileName: z.string().trim().max(200).optional().nullable(),
      fileUrl: z.string().trim().max(500).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Data tugas produksi tidak valid.' });
      return;
    }
    try {
      const task = await adminSvc.addProductionTask(id, parsed.data);
      res.status(201).json({ task });
    } catch (err) {
      console.error('Add production task failed:', err);
      res.status(500).json({ error: 'Gagal menambahkan tugas produksi.' });
    }
  },
);

adminRouter.patch(
  '/production/:id/stages/:stageKey',
  requirePermission('production:manage'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const stageKey = String(req.params.stageKey || '').trim().toUpperCase();
    const validStages = [
      'FINALIZATION',
      'SUBSTANTIVE_EDITING',
      'COPYEDITING',
      'PROOFREADING',
      'COVER_DESIGN',
      'LAYOUT_TYPESETTING',
      'FINAL_PROOF',
      'AUTHOR_APPROVAL',
      'PUBLISHER_APPROVAL',
      'PUBLICATION',
      'DISTRIBUTION',
    ];
    if (!Number.isInteger(id) || id <= 0 || !validStages.includes(stageKey)) {
      res.status(400).json({ error: 'Tahap produksi tidak valid.' });
      return;
    }
    const schema = z.object({
      picUserId: z.number().int().positive().optional().nullable(),
      deadline: z.string().trim().max(30).optional().nullable(),
      status: z
        .enum([
          'NOT_STARTED',
          'IN_PROGRESS',
          'WAITING_APPROVAL',
          'REVISION',
          'APPROVED',
          'COMPLETED',
        ])
        .optional(),
      notes: z.string().trim().max(2000).optional(),
      approvalStatus: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
      approvalNote: z.string().trim().max(1000).optional().nullable(),
      commentBody: z.string().trim().max(1500).optional().nullable(),
      attachFile: z
        .object({
          fileAssetId: z.number().int().positive().optional().nullable(),
          name: z.string().trim().min(1).max(200),
          url: z.string().trim().min(1).max(500),
        })
        .optional()
        .nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data pembaruan tahap produksi tidak valid.' });
      return;
    }
    try {
      const job = await adminSvc.updateProductionStage(id, stageKey as any, {
        ...parsed.data,
        actorName: req.dbUser?.name || req.dbUser?.email || 'Admin',
      });
      if (!job) {
        res.status(404).json({ error: 'Proyek produksi tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'PRODUCTION_STAGE_UPDATE',
        entityType: 'production_jobs',
        entityId: id,
        metadata: { stageKey },
        req,
      });
      res.json({ job });
    } catch (err) {
      console.error('Update production stage failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui tahap produksi.' });
    }
  },
);

adminRouter.patch(
  '/production/tasks/:taskId',
  requirePermission('production:manage'),
  async (req, res) => {
    const schema = z.object({
      status: z.enum(['TODO', 'IN_PROGRESS', 'DONE']).optional(),
      title: z.string().trim().min(2).max(180).optional(),
      assigneeUserId: z.number().int().positive().optional().nullable(),
      dueDate: z.string().trim().max(30).optional().nullable(),
      description: z.string().trim().max(1000).optional().nullable(),
      fileAssetId: z.number().int().positive().optional().nullable(),
      fileName: z.string().trim().max(200).optional().nullable(),
      fileUrl: z.string().trim().max(500).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Status atau data tugas tidak valid.' });
      return;
    }
    try {
      const task = await adminSvc.updateProductionTask(
        req.params.taskId,
        parsed.data,
      );
      if (!task) {
        res.status(404).json({ error: 'Tugas tidak ditemukan.' });
        return;
      }
      res.json({ task });
    } catch (err) {
      console.error('Update production task failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui tugas produksi.' });
    }
  },
);

adminRouter.post(
  '/production/tasks/:taskId/comments',
  requirePermission('production:manage'),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      body: z.string().trim().min(1).max(1500),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Komentar tugas tidak boleh kosong.' });
      return;
    }
    try {
      const task = await adminSvc.addProductionTaskComment(req.params.taskId, {
        authorName: req.dbUser?.name || req.dbUser?.email || 'Admin',
        body: parsed.data.body,
      });
      if (!task) {
        res.status(404).json({ error: 'Tugas tidak ditemukan.' });
        return;
      }
      res.status(201).json({ task });
    } catch (err) {
      console.error('Add task comment failed:', err);
      res.status(500).json({ error: 'Gagal menambahkan komentar tugas.' });
    }
  },
);

adminRouter.delete(
  '/production/tasks/:taskId',
  requirePermission('production:manage'),
  async (req, res) => {
    try {
      const task = await adminSvc.deleteProductionTask(req.params.taskId);
      if (!task) {
        res.status(404).json({ error: 'Tugas tidak ditemukan.' });
        return;
      }
      res.json({ task });
    } catch (err) {
      console.error('Delete production task failed:', err);
      res.status(500).json({ error: 'Gagal menghapus tugas produksi.' });
    }
  },
);

// ============================================================
// SERVICES, QUOTATIONS, CLIENT PROJECTS & CONTRACTS
// ============================================================
adminRouter.get(
  '/services',
  requirePermission('services:manage'),
  async (_req, res) => {
    try {
      const data = await adminSvc.listServicesAndPackages();
      res.json(data);
    } catch (err) {
      console.error('List services failed:', err);
      res.status(500).json({ error: 'Gagal memuat layanan Limena Karya.' });
    }
  },
);

const serviceSchema = z.object({
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(140),
  category: z.string().trim().min(2).max(80),
  summary: z.string().trim().min(5).max(1500),
  deliverables: z.string().trim().min(5).max(1500),
  basePriceIdr: z.number().int().min(0),
  estimatedDays: z.number().int().min(1),
  isActive: z.boolean().default(true),
});

adminRouter.post(
  '/services',
  requirePermission('services:manage'),
  async (req: AuthRequest, res) => {
    const parsed = serviceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data layanan tidak valid.' });
      return;
    }
    try {
      const service = await adminSvc.upsertService(parsed.data);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'SERVICE_CREATE',
        entityType: 'services_catalog',
        entityId: service.id,
        req,
      });
      res.status(201).json({ service });
    } catch (err) {
      console.error('Create service failed:', err);
      res.status(500).json({ error: 'Gagal menambahkan layanan baru.' });
    }
  },
);

adminRouter.patch(
  '/services/:id',
  requirePermission('services:manage'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const parsed = serviceSchema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Data layanan tidak valid.' });
      return;
    }
    try {
      const service = await adminSvc.upsertService({ ...parsed.data, id });
      if (!service) {
        res.status(404).json({ error: 'Layanan tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'SERVICE_UPDATE',
        entityType: 'services_catalog',
        entityId: id,
        req,
      });
      res.json({ service });
    } catch (err) {
      console.error('Update service failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui layanan.' });
    }
  },
);

const packageSchema = z.object({
  serviceId: z.number().int().positive(),
  code: z.string().trim().min(2).max(50),
  name: z.string().trim().min(2).max(120),
  tier: z.enum(['STANDARD', 'PROFESSIONAL', 'INSTITUTIONAL']),
  priceIdr: z.number().int().min(0),
  turnaroundDays: z.number().int().min(1),
  featuresSummary: z.string().trim().min(4).max(800),
  isActive: z.boolean().default(true),
});

adminRouter.post(
  '/service-packages',
  requirePermission('services:manage'),
  async (req: AuthRequest, res) => {
    const parsed = packageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data paket layanan tidak valid.' });
      return;
    }
    try {
      const pkg = await adminSvc.upsertServicePackage(parsed.data);
      res.status(201).json({ package: pkg });
    } catch (err) {
      console.error('Create service package failed:', err);
      res.status(500).json({ error: 'Gagal menambahkan paket layanan.' });
    }
  },
);

adminRouter.delete(
  '/service-packages/:id',
  requirePermission('services:manage'),
  async (req, res) => {
    try {
      const pkg = await adminSvc.deleteServicePackage(req.params.id);
      if (!pkg) {
        res.status(404).json({ error: 'Paket layanan tidak ditemukan.' });
        return;
      }
      res.json({ package: pkg });
    } catch (err) {
      console.error('Delete service package failed:', err);
      res.status(500).json({ error: 'Gagal menghapus paket layanan.' });
    }
  },
);

// Quotations
adminRouter.get(
  '/quotations',
  requirePermission('quotations:issue'),
  async (_req, res) => {
    try {
      const data = await adminSvc.listQuotationsAndRequests();
      res.json(data);
    } catch (err) {
      console.error('List quotations failed:', err);
      res.status(500).json({ error: 'Gagal memuat permintaan layanan & quotation.' });
    }
  },
);

adminRouter.post(
  '/quotations',
  requirePermission('quotations:issue'),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      serviceRequestId: z.number().int().positive(),
      amountIdr: z.number().int().positive(),
      estimatedDays: z.number().int().positive(),
      scopeSummary: z.string().trim().min(5).max(2000),
      validDays: z.number().int().min(1).max(90).optional(),
      items: z
        .array(
          z.object({
            description: z.string().trim().min(2).max(200),
            quantity: z.number().int().positive(),
            unitPriceIdr: z.number().int().min(0),
          }),
        )
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data quotation tidak valid.' });
      return;
    }
    try {
      const quotation = await adminSvc.createQuotationForRequest(parsed.data);
      if (!quotation) {
        res.status(404).json({ error: 'Permintaan layanan tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'QUOTATION_ISSUE',
        entityType: 'quotations',
        entityId: quotation.id,
        req,
      });
      res.status(201).json({ quotation });
    } catch (err) {
      console.error('Create quotation failed:', err);
      res.status(500).json({ error: 'Gagal menerbitkan quotation.' });
    }
  },
);

adminRouter.post(
  '/service-requests/:id/issue-contract-invoice',
  requirePermission('quotations:issue'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID permintaan layanan tidak valid.' });
      return;
    }
    try {
      const result = await adminSvc.issueContractAndInvoiceForRequest(id);
      if (!result) {
        res.status(404).json({ error: 'Permintaan layanan tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'CONTRACT_INVOICE_ISSUE',
        entityType: 'service_requests',
        entityId: id,
        req,
      });
      res.status(201).json(result);
    } catch (err) {
      console.error('Issue contract and invoice failed:', err);
      res.status(500).json({ error: 'Gagal menerbitkan kontrak dan invoice.' });
    }
  },
);

// Client projects & contracts
adminRouter.get(
  '/client-projects',
  requirePermission('quotations:issue'),
  async (_req, res) => {
    try {
      const data = await adminSvc.listClientProjectsAndContracts();
      res.json(data);
    } catch (err) {
      console.error('List client projects failed:', err);
      res.status(500).json({ error: 'Gagal memuat proyek pelanggan & kontrak.' });
    }
  },
);

adminRouter.patch(
  '/client-projects/:id',
  requirePermission('quotations:issue'),
  async (req: AuthRequest, res) => {
    const schema = z.object({ status: z.enum(['ACTIVE', 'ON_HOLD', 'COMPLETED']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Status proyek tidak valid.' });
      return;
    }
    try {
      const project = await adminSvc.updateClientProjectStatus(
        req.params.id,
        parsed.data.status,
      );
      if (!project) {
        res.status(404).json({ error: 'Proyek pelanggan tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'CLIENT_PROJECT_UPDATE',
        entityType: 'client_projects',
        entityId: project.id,
        req,
      });
      res.json({ project });
    } catch (err) {
      console.error('Update client project failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui status proyek.' });
    }
  },
);

adminRouter.patch(
  '/contracts/:id',
  requirePermission('quotations:issue'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      status: z.enum(['DRAFT', 'ACTIVE', 'COMPLETED', 'TERMINATED']),
    });
    const parsed = schema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Status kontrak tidak valid.' });
      return;
    }
    try {
      const contract = await adminSvc.updateContractStatus(id, parsed.data.status);
      if (!contract) {
        res.status(404).json({ error: 'Kontrak tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'CONTRACT_STATUS_UPDATE',
        entityType: 'contracts',
        entityId: id,
        req,
      });
      res.json({ contract });
    } catch (err) {
      console.error('Update contract failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui status kontrak.' });
    }
  },
);

// ============================================================
// ORDERS, PAYMENTS, SALES, MARKETPLACE & ROYALTIES
// ============================================================
adminRouter.get('/orders', requirePermission('orders:manage'), async (_req, res) => {
  try {
    const data = await adminSvc.listOrdersAndShipments();
    res.json(data);
  } catch (err) {
    console.error('List orders failed:', err);
    res.status(500).json({ error: 'Gagal memuat pesanan toko buku.' });
  }
});

adminRouter.put(
  '/orders/:id/shipment',
  requirePermission('orders:manage'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      courier: z.string().trim().min(2).max(80),
      trackingNumber: z.string().trim().max(100).optional().nullable(),
      status: z.enum(['PREPARING', 'SHIPPED', 'DELIVERED']),
    });
    const parsed = schema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Data pengiriman pesanan tidak valid.' });
      return;
    }
    try {
      const shipment = await adminSvc.upsertOrderShipment(id, parsed.data);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'ORDER_SHIPMENT_UPDATE',
        entityType: 'orders',
        entityId: id,
        req,
        metadata: parsed.data,
      });
      res.json({ shipment });
    } catch (err) {
      console.error('Update order shipment failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui status pengiriman.' });
    }
  },
);

adminRouter.get(
  '/payments',
  requirePermission('payments:verify'),
  async (_req, res) => {
    try {
      const data = await adminSvc.listPaymentsAndInvoices();
      res.json(data);
    } catch (err) {
      console.error('List payments failed:', err);
      res.status(500).json({ error: 'Gagal memuat daftar invoice & pembayaran.' });
    }
  },
);

adminRouter.patch(
  '/invoices/:id/verify',
  requirePermission('payments:verify'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      decision: z.enum(['APPROVE', 'REJECT']),
      notes: z.string().trim().max(400).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Keputusan verifikasi pembayaran tidak valid.' });
      return;
    }
    try {
      const invoice = await adminSvc.verifyAdminInvoicePayment(
        id,
        req.dbUser!.id,
        parsed.data.decision,
        parsed.data.notes,
      );
      if (!invoice) {
        res.status(404).json({ error: 'Invoice tidak ditemukan.' });
        return;
      }
      await recordPaymentVerificationEvent({
        invoiceId: id,
        approved: parsed.data.decision === 'APPROVE',
        actorUserId: req.dbUser!.id,
        note: parsed.data.notes,
      });
      await recordPaymentVerifiedLog(id, parsed.data.decision === 'APPROVE', {
        id: req.dbUser!.id,
        name: req.dbUser!.name,
      });
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'INVOICE_VERIFY',
        entityType: 'invoices',
        entityId: id,
        req,
        metadata: { decision: parsed.data.decision },
      });
      res.json({ invoice });
    } catch (err) {
      console.error('Verify invoice failed:', err);
      res.status(500).json({ error: 'Gagal memverifikasi pembayaran invoice.' });
    }
  },
);

adminRouter.get('/sales', requirePermission('reports:read'), async (_req, res) => {
  try {
    const data = await adminSvc.listSalesAndMarketplaceData();
    res.json(data);
  } catch (err) {
    console.error('Sales summary failed:', err);
    res.status(500).json({ error: 'Gagal memuat ringkasan penjualan buku.' });
  }
});

adminRouter.get(
  '/marketplace',
  requirePermission('marketplace:manage'),
  async (_req, res) => {
    try {
      const data = await adminSvc.listSalesAndMarketplaceData();
      res.json(data);
    } catch (err) {
      console.error('Marketplace fetch failed:', err);
      res.status(500).json({ error: 'Gagal memuat data kanal marketplace.' });
    }
  },
);

const channelSchema = z.object({
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(120),
  channelType: z.enum(['DIRECT', 'MARKETPLACE', 'DISTRIBUTOR']),
  commissionPct: z.number().int().min(0).max(60),
  isActive: z.boolean().default(true),
});

adminRouter.post(
  '/marketplace/channels',
  requirePermission('marketplace:manage'),
  async (req: AuthRequest, res) => {
    const parsed = channelSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data kanal penjualan tidak valid.' });
      return;
    }
    try {
      const channel = await adminSvc.upsertSalesChannel(parsed.data);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'SALES_CHANNEL_CREATE',
        entityType: 'sales_channels',
        entityId: channel.id,
        req,
      });
      res.status(201).json({ channel });
    } catch (err) {
      console.error('Create channel failed:', err);
      res.status(500).json({ error: 'Gagal menambahkan kanal penjualan.' });
    }
  },
);

adminRouter.patch(
  '/marketplace/channels/:id',
  requirePermission('marketplace:manage'),
  async (req: AuthRequest, res) => {
    const parsed = channelSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data kanal penjualan tidak valid.' });
      return;
    }
    try {
      const channel = await adminSvc.upsertSalesChannel({
        ...parsed.data,
        id: req.params.id,
      });
      if (!channel) {
        res.status(404).json({ error: 'Kanal penjualan tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'SALES_CHANNEL_UPDATE',
        entityType: 'sales_channels',
        entityId: channel.id,
        req,
      });
      res.json({ channel });
    } catch (err) {
      console.error('Update channel failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui kanal penjualan.' });
    }
  },
);

adminRouter.post(
  '/marketplace/orders',
  requirePermission('marketplace:manage'),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      channelId: z.string().uuid(),
      externalOrderRef: z.string().trim().min(2).max(120),
      bookId: z.number().int().positive(),
      quantity: z.number().int().positive(),
      grossAmountIdr: z.number().int().min(0),
      orderDate: z.string().trim().min(8).max(20),
      status: z.enum(['PENDING', 'SETTLED', 'CANCELLED']).default('SETTLED'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data order marketplace tidak valid.' });
      return;
    }
    try {
      const order = await adminSvc.recordMarketplaceOrder(parsed.data);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'MARKETPLACE_ORDER_RECORD',
        entityType: 'marketplace_orders',
        entityId: order.id,
        req,
      });
      res.status(201).json({ order });
    } catch (err) {
      console.error('Record marketplace order failed:', err);
      res.status(500).json({ error: 'Gagal mencatat transaksi marketplace.' });
    }
  },
);

const listingSchema = z.object({
  bookId: z.number().int().positive(),
  channelId: z.string().uuid(),
  externalUrl: z.string().trim().max(500).optional().nullable(),
  channelPriceIdr: z.number().int().min(0).optional().nullable(),
  isListed: z.boolean().default(true),
});

adminRouter.post(
  '/marketplace/listings',
  requirePermission('marketplace:manage'),
  async (req: AuthRequest, res) => {
    const parsed = listingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data listing kanal buku tidak valid.' });
      return;
    }
    try {
      const listing = await adminSvc.upsertBookChannelListing(parsed.data);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'MARKETPLACE_LISTING_UPSERT',
        entityType: 'book_channel_listings',
        entityId: listing?.id,
        req,
      });
      res.status(201).json({ listing });
    } catch (err) {
      console.error('Upsert listing failed:', err);
      res.status(500).json({ error: 'Gagal menghubungkan buku dengan kanal.' });
    }
  },
);

adminRouter.patch(
  '/marketplace/listings/:id',
  requirePermission('marketplace:manage'),
  async (req: AuthRequest, res) => {
    const parsed = listingSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data pembaruan listing tidak valid.' });
      return;
    }
    try {
      const listing = await adminSvc.upsertBookChannelListing({
        id: req.params.id,
        bookId: parsed.data.bookId ?? 0,
        channelId: parsed.data.channelId ?? '',
        externalUrl: parsed.data.externalUrl,
        channelPriceIdr: parsed.data.channelPriceIdr,
        isListed: parsed.data.isListed ?? true,
      });
      if (!listing) {
        res.status(404).json({ error: 'Listing tidak ditemukan.' });
        return;
      }
      res.json({ listing });
    } catch (err) {
      console.error('Update listing failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui listing kanal.' });
    }
  },
);

adminRouter.delete(
  '/marketplace/listings/:id',
  requirePermission('marketplace:manage'),
  async (req, res) => {
    try {
      const deleted = await adminSvc.deleteBookChannelListing(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Listing tidak ditemukan.' });
        return;
      }
      res.json({ listing: deleted });
    } catch (err) {
      console.error('Delete listing failed:', err);
      res.status(500).json({ error: 'Gagal menghapus listing kanal.' });
    }
  },
);

adminRouter.get(
  '/marketplace/adapters',
  requirePermission('marketplace:manage'),
  async (_req, res) => {
    const data = await adminSvc.listSalesAndMarketplaceData();
    res.json({ adapters: data.adapters });
  },
);

adminRouter.get(
  '/royalties',
  requirePermission('royalties:manage'),
  async (_req, res) => {
    try {
      const data = await adminSvc.listRoyaltiesAndStatements();
      res.json(data);
    } catch (err) {
      console.error('List royalties failed:', err);
      res.status(500).json({ error: 'Gagal memuat buku besar royalti.' });
    }
  },
);

adminRouter.post(
  '/royalties/entries',
  requirePermission('royalties:manage'),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      bookId: z.number().int().positive(),
      authorUserId: z.number().int().positive().optional().nullable(),
      contractId: z.number().int().positive().optional().nullable(),
      periodMonth: z.string().trim().min(4).max(20),
      bookFormat: z.enum(['PAPERBACK', 'HARDCOVER', 'EPUB', 'PDF']).default('PAPERBACK'),
      calculationBasis: z.string().trim().min(3).max(120).default('Harga Jual Bersih'),
      unitsSold: z.number().int().min(1),
      grossRevenueIdr: z.number().int().min(0),
      royaltyPctOverride: z.number().min(0).max(100).optional().nullable(),
      contractDeductionIdr: z.number().int().min(0).default(0),
      contractDeductionNote: z.string().trim().max(300).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data pencatatan royalti tidak valid.' });
      return;
    }
    try {
      const entry = await adminSvc.createRoyaltyLedgerEntry(parsed.data);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'ROYALTY_ENTRY_CREATE',
        entityType: 'royalty_ledger',
        entityId: entry.id,
        req,
      });
      res.status(201).json({ entry });
    } catch (err) {
      console.error('Create royalty entry failed:', err);
      res.status(500).json({ error: 'Gagal mencatat entri royalti.' });
    }
  },
);

adminRouter.patch(
  '/royalties/:id/payout',
  requirePermission('royalties:manage'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID catatan royalti tidak valid.' });
      return;
    }
    const schema = z.object({
      payoutMethod: z.string().trim().max(80).optional().nullable(),
      payoutReference: z.string().trim().max(120).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body ?? {});
    try {
      const entry = await adminSvc.markRoyaltyPayoutPaid(
        id,
        parsed.success ? parsed.data : undefined,
      );
      if (!entry) {
        res.status(404).json({ error: 'Catatan royalti tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'ROYALTY_PAYOUT_PAID',
        entityType: 'royalty_ledger',
        entityId: id,
        req,
      });
      res.json({ entry });
    } catch (err) {
      console.error('Mark royalty paid failed:', err);
      res.status(500).json({ error: 'Gagal menandai pencairan royalti.' });
    }
  },
);

adminRouter.post(
  '/royalties/statements',
  requirePermission('royalties:manage'),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      authorUserId: z.number().int().positive(),
      periodLabel: z.string().trim().min(3).max(60),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data pernyataan royalti tidak valid.' });
      return;
    }
    try {
      const statement = await adminSvc.createRoyaltyStatement(parsed.data);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'ROYALTY_STATEMENT_CREATE',
        entityType: 'royalty_statements',
        entityId: statement.id,
        req,
      });
      res.status(201).json({ statement });
    } catch (err) {
      console.error('Create royalty statement failed:', err);
      res.status(500).json({ error: 'Gagal menerbitkan pernyataan royalti.' });
    }
  },
);

adminRouter.patch(
  '/royalties/statements/:id/pay',
  requirePermission('royalties:manage'),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      paymentMethod: z.string().trim().max(80).optional().nullable(),
      paymentReference: z.string().trim().max(120).optional().nullable(),
      note: z.string().trim().max(300).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body ?? {});
    try {
      const statement = await adminSvc.markRoyaltyStatementPaid(
        req.params.id,
        parsed.success ? parsed.data : undefined,
      );
      if (!statement) {
        res.status(404).json({ error: 'Pernyataan royalti tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'ROYALTY_STATEMENT_PAID',
        entityType: 'royalty_statements',
        entityId: statement.id,
        req,
      });
      res.json({ statement });
    } catch (err) {
      console.error('Pay royalty statement failed:', err);
      res.status(500).json({ error: 'Gagal melunasi pernyataan royalti.' });
    }
  },
);

// ============================================================
// CMS, MEDIA, SETTINGS, USERS, ROLES, REPORTS, AUDIT LOGS
// ============================================================
adminRouter.get('/cms', requirePermission('cms:read'), async (_req, res) => {
  try {
    const data = await adminSvc.listCmsBundle();
    res.json(data);
  } catch (err) {
    console.error('Load CMS bundle failed:', err);
    res.status(500).json({ error: 'Gagal memuat data CMS & media.' });
  }
});

const articleSchema = z.object({
  title: z.string().trim().min(3).max(200),
  slug: z.string().trim().max(200).optional(),
  excerpt: z.string().trim().min(5).max(500),
  body: z.string().trim().min(10).max(20000),
  category: z.string().trim().min(2).max(80),
  imprintCode: z.enum(['PUSTAKA', 'KARYA']).default('PUSTAKA'),
  coverImageUrl: z.string().trim().max(500).optional().nullable(),
  readMinutes: z.number().int().min(1).max(120).default(5),
  isFeatured: z.boolean().default(false),
  isPublished: z.boolean().default(true),
});

adminRouter.post(
  '/cms/articles',
  requirePermission('cms:publish'),
  async (req: AuthRequest, res) => {
    const parsed = articleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data artikel tidak valid.' });
      return;
    }
    try {
      const article = await adminSvc.upsertArticle(req.dbUser!.id, parsed.data);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'ARTICLE_CREATE',
        entityType: 'articles',
        entityId: article.id,
        req,
      });
      res.status(201).json({ article });
    } catch (err) {
      console.error('Create article failed:', err);
      res.status(500).json({ error: 'Gagal menyimpan artikel.' });
    }
  },
);

adminRouter.patch(
  '/cms/articles/:id',
  requirePermission('cms:publish'),
  async (req: AuthRequest, res) => {
    const parsed = articleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data artikel tidak valid.' });
      return;
    }
    try {
      const article = await adminSvc.upsertArticle(req.dbUser!.id, {
        ...parsed.data,
        id: req.params.id,
      });
      if (!article) {
        res.status(404).json({ error: 'Artikel tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'ARTICLE_UPDATE',
        entityType: 'articles',
        entityId: article.id,
        req,
      });
      res.json({ article });
    } catch (err) {
      console.error('Update article failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui artikel.' });
    }
  },
);

adminRouter.delete(
  '/cms/articles/:id',
  requirePermission('cms:publish'),
  async (req: AuthRequest, res) => {
    try {
      const article = await adminSvc.archiveArticle(req.params.id);
      if (!article) {
        res.status(404).json({ error: 'Artikel tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'ARTICLE_ARCHIVE',
        entityType: 'articles',
        entityId: article.id,
        req,
      });
      res.json({ article });
    } catch (err) {
      console.error('Archive article failed:', err);
      res.status(500).json({ error: 'Gagal mengarsipkan artikel.' });
    }
  },
);

adminRouter.post(
  '/cms/article-categories',
  requirePermission('cms:publish'),
  async (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(100),
      description: z.string().trim().max(400).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Kategori artikel tidak valid.' });
      return;
    }
    try {
      const category = await adminSvc.upsertArticleCategory(parsed.data);
      res.status(201).json({ category });
    } catch (err) {
      console.error('Create article category failed:', err);
      res.status(500).json({ error: 'Gagal menambah kategori artikel.' });
    }
  },
);

adminRouter.delete(
  '/cms/article-categories/:id',
  requirePermission('cms:publish'),
  async (req, res) => {
    try {
      const category = await adminSvc.deleteArticleCategory(req.params.id);
      res.json({ category });
    } catch (err) {
      console.error('Delete article category failed:', err);
      res.status(500).json({ error: 'Gagal menghapus kategori artikel.' });
    }
  },
);

const bannerSchema = z.object({
  title: z.string().trim().min(2).max(160),
  subtitle: z.string().trim().max(400).optional().nullable(),
  placement: z.enum(['HOMEPAGE_TOP', 'CATALOG', 'PROMO']).default('HOMEPAGE_TOP'),
  imageUrl: z.string().trim().max(500).optional().nullable(),
  ctaLabel: z.string().trim().max(60).optional().nullable(),
  ctaTo: z.string().trim().max(200).optional().nullable(),
  sortOrder: z.number().int().min(0).default(1),
  isActive: z.boolean().default(true),
});

adminRouter.post(
  '/cms/banners',
  requirePermission('cms:publish'),
  async (req, res) => {
    const parsed = bannerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data banner tidak valid.' });
      return;
    }
    try {
      const banner = await adminSvc.upsertBanner(parsed.data);
      res.status(201).json({ banner });
    } catch (err) {
      console.error('Create banner failed:', err);
      res.status(500).json({ error: 'Gagal menyimpan banner.' });
    }
  },
);

adminRouter.patch(
  '/cms/banners/:id',
  requirePermission('cms:publish'),
  async (req, res) => {
    const parsed = bannerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data banner tidak valid.' });
      return;
    }
    try {
      const banner = await adminSvc.upsertBanner({
        ...parsed.data,
        id: req.params.id,
      });
      res.json({ banner });
    } catch (err) {
      console.error('Update banner failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui banner.' });
    }
  },
);

adminRouter.delete(
  '/cms/banners/:id',
  requirePermission('cms:publish'),
  async (req, res) => {
    try {
      const banner = await adminSvc.deleteBanner(req.params.id);
      res.json({ banner });
    } catch (err) {
      console.error('Delete banner failed:', err);
      res.status(500).json({ error: 'Gagal menghapus banner.' });
    }
  },
);

const faqSchema = z.object({
  category: z.string().trim().min(2).max(80),
  question: z.string().trim().min(5).max(400),
  answer: z.string().trim().min(5).max(2500),
  sortOrder: z.number().int().min(0).default(1),
  isPublished: z.boolean().default(true),
});

adminRouter.post('/cms/faqs', requirePermission('cms:publish'), async (req, res) => {
  const parsed = faqSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data FAQ tidak valid.' });
    return;
  }
  try {
    const faq = await adminSvc.upsertFaq(parsed.data);
    res.status(201).json({ faq });
  } catch (err) {
    console.error('Create FAQ failed:', err);
    res.status(500).json({ error: 'Gagal menyimpan FAQ.' });
  }
});

adminRouter.patch('/cms/faqs/:id', requirePermission('cms:publish'), async (req, res) => {
  const parsed = faqSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data FAQ tidak valid.' });
    return;
  }
  try {
    const faq = await adminSvc.upsertFaq({ ...parsed.data, id: req.params.id });
    res.json({ faq });
  } catch (err) {
    console.error('Update FAQ failed:', err);
    res.status(500).json({ error: 'Gagal memperbarui FAQ.' });
  }
});

adminRouter.delete('/cms/faqs/:id', requirePermission('cms:publish'), async (req, res) => {
  try {
    const faq = await adminSvc.deleteFaq(req.params.id);
    res.json({ faq });
  } catch (err) {
    console.error('Delete FAQ failed:', err);
    res.status(500).json({ error: 'Gagal menghapus FAQ.' });
  }
});

const menuSchema = z.object({
  location: z.enum(['HEADER', 'FOOTER']),
  label: z.string().trim().min(1).max(80),
  url: z.string().trim().min(1).max(200),
  sortOrder: z.number().int().min(0).default(1),
  isActive: z.boolean().default(true),
});

adminRouter.post(
  '/cms/menus',
  requirePermission('settings:manage'),
  async (req, res) => {
    const parsed = menuSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data menu website tidak valid.' });
      return;
    }
    try {
      const menu = await adminSvc.upsertSiteMenu(parsed.data);
      res.status(201).json({ menu });
    } catch (err) {
      console.error('Create site menu failed:', err);
      res.status(500).json({ error: 'Gagal menambah menu website.' });
    }
  },
);

adminRouter.patch(
  '/cms/menus/:id',
  requirePermission('settings:manage'),
  async (req, res) => {
    const parsed = menuSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data menu website tidak valid.' });
      return;
    }
    try {
      const menu = await adminSvc.upsertSiteMenu({
        ...parsed.data,
        id: req.params.id,
      });
      res.json({ menu });
    } catch (err) {
      console.error('Update site menu failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui menu website.' });
    }
  },
);

adminRouter.delete(
  '/cms/menus/:id',
  requirePermission('settings:manage'),
  async (req, res) => {
    try {
      const menu = await adminSvc.deleteSiteMenu(req.params.id);
      res.json({ menu });
    } catch (err) {
      console.error('Delete site menu failed:', err);
      res.status(500).json({ error: 'Gagal menghapus menu website.' });
    }
  },
);

adminRouter.patch(
  '/cms/contacts/:id',
  requirePermission('cms:publish'),
  async (req, res) => {
    const schema = z.object({ status: z.enum(['NEW', 'IN_PROGRESS', 'RESOLVED']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Status pesan kontak tidak valid.' });
      return;
    }
    try {
      const contact = await adminSvc.updateContactStatus(
        req.params.id,
        parsed.data.status,
      );
      res.json({ contact });
    } catch (err) {
      console.error('Update contact inquiry failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui status pesan.' });
    }
  },
);

adminRouter.patch(
  '/cms/newsletter/:id',
  requirePermission('cms:publish'),
  async (req, res) => {
    const schema = z.object({ status: z.enum(['ACTIVE', 'UNSUBSCRIBED']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Status newsletter tidak valid.' });
      return;
    }
    try {
      const subscriber = await adminSvc.updateNewsletterSubscriber(
        req.params.id,
        parsed.data.status,
      );
      res.json({ subscriber });
    } catch (err) {
      console.error('Update newsletter failed:', err);
      res.status(500).json({ error: 'Gagal memperbarui status pelanggan newsletter.' });
    }
  },
);

adminRouter.delete(
  '/cms/newsletter/:id',
  requirePermission('cms:publish'),
  async (req, res) => {
    try {
      const subscriber = await adminSvc.deleteNewsletterSubscriber(req.params.id);
      res.json({ subscriber });
    } catch (err) {
      console.error('Delete newsletter subscriber failed:', err);
      res.status(500).json({ error: 'Gagal menghapus pelanggan newsletter.' });
    }
  },
);

adminRouter.get(
  '/settings',
  requirePermission('settings:manage'),
  async (_req, res) => {
    try {
      const data = await adminSvc.listCmsBundle();
      res.json({
        settings: data.settings,
        banners: data.banners,
        faqs: data.faqs,
        menus: data.menus,
        contacts: data.contacts,
        newsletter: data.newsletter,
      });
    } catch (err) {
      console.error('Get settings failed:', err);
      res.status(500).json({ error: 'Gagal memuat pengaturan platform.' });
    }
  },
);

adminRouter.patch(
  '/settings/:key',
  requirePermission('settings:manage'),
  async (req: AuthRequest, res) => {
    const keySchema = z.enum(['homepage', 'company_info', 'system_settings']);
    const parsedKey = keySchema.safeParse(req.params.key);
    if (!parsedKey.success || !req.body || typeof req.body !== 'object') {
      res.status(400).json({ error: 'Kunci atau isi pengaturan tidak valid.' });
      return;
    }
    try {
      const saved = await adminSvc.saveSiteSetting(parsedKey.data, req.body);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'SETTINGS_UPDATE',
        entityType: 'site_settings',
        entityId: parsedKey.data,
        req,
      });
      res.json({ setting: saved });
    } catch (err) {
      console.error('Save setting failed:', err);
      res.status(500).json({ error: 'Gagal menyimpan pengaturan.' });
    }
  },
);

// Media library
adminRouter.get('/media', requirePermission('cms:read'), async (_req, res) => {
  try {
    const data = await adminSvc.listCmsBundle();
    res.json({ media: data.media });
  } catch (err) {
    console.error('List media failed:', err);
    res.status(500).json({ error: 'Gagal memuat pustaka media.' });
  }
});

adminRouter.delete(
  '/media/:id',
  requirePermission('cms:publish'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID aset media tidak valid.' });
      return;
    }
    try {
      const asset = await adminSvc.archiveMediaFile(id);
      if (!asset) {
        res.status(404).json({ error: 'Aset media tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'MEDIA_ARCHIVE',
        entityType: 'file_assets',
        entityId: id,
        req,
      });
      res.json({ asset });
    } catch (err) {
      console.error('Archive media failed:', err);
      res.status(500).json({ error: 'Gagal mengarsipkan media.' });
    }
  },
);

// Users
adminRouter.get('/users', requirePermission('users:manage'), async (_req, res) => {
  try {
    const users = await adminSvc.listAdminUsers();
    res.json({ users });
  } catch (err) {
    console.error('List users failed:', err);
    res.status(500).json({ error: 'Gagal memuat daftar pengguna.' });
  }
});

adminRouter.post(
  '/users',
  requireAccountType(['SUPERADMIN']),
  requirePermission('users:manage'),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(120),
      email: z.string().trim().email().max(180),
      password: z.string().min(8).max(120),
      role: z.string().trim().min(2).max(40),
      phone: z.string().trim().max(40).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Data pengguna tidak valid (kata sandi minimal 8 karakter).',
      });
      return;
    }
    try {
      const user = await adminSvc.createAdminUser(parsed.data);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'USER_CREATE',
        entityType: 'users',
        entityId: user.id,
        req,
        metadata: { email: user.email, role: user.role },
      });
      res.status(201).json({ user });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Gagal membuat pengguna baru.' });
    }
  },
);

adminRouter.patch(
  '/users/:id/status',
  requirePermission('users:manage'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({ isActive: z.boolean() });
    const parsed = schema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Permintaan status akun tidak valid.' });
      return;
    }
    try {
      const user = await adminSvc.updateAdminUserStatus(
        id,
        req.dbUser!.id,
        parsed.data.isActive,
      );
      if (!user) {
        res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: parsed.data.isActive ? 'USER_ACTIVATE' : 'USER_DEACTIVATE',
        entityType: 'users',
        entityId: id,
        req,
      });
      res.json({ user });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Gagal mengubah status akun.' });
    }
  },
);

adminRouter.patch(
  '/users/:id/role',
  requireAccountType(['SUPERADMIN']),
  requirePermission('roles:manage'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({ role: z.string().trim().min(2).max(40) });
    const parsed = schema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Peran pengguna tidak valid.' });
      return;
    }
    try {
      const user = await adminSvc.updateAdminUserRole(id, parsed.data.role);
      if (!user) {
        res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'USER_ROLE_UPDATE',
        entityType: 'users',
        entityId: id,
        req,
        metadata: { role: parsed.data.role },
      });
      res.json({ user });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Gagal memperbarui peran.' });
    }
  },
);

adminRouter.get(
  '/users/:id/activity',
  requirePermission('users:manage'),
  async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID pengguna tidak valid.' });
      return;
    }
    try {
      const logs = await adminSvc.listUserActivityLogs(id);
      res.json({ logs });
    } catch (err) {
      console.error('List user activity failed:', err);
      res.status(500).json({ error: 'Gagal memuat log aktivitas pengguna.' });
    }
  },
);

// Roles & Permissions (mutations strictly locked to SUPERADMIN)
adminRouter.get('/roles', requirePermission('roles:manage'), async (_req, res) => {
  try {
    const data = await adminSvc.listRolesAndPermissionsMatrix();
    res.json(data);
  } catch (err) {
    console.error('List roles failed:', err);
    res.status(500).json({ error: 'Gagal memuat matriks role dan permission.' });
  }
});

adminRouter.post(
  '/roles',
  requireAccountType(['SUPERADMIN']),
  requirePermission('roles:manage'),
  async (req: AuthRequest, res) => {
  const schema = z.object({
    code: z.string().trim().min(2).max(40),
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(400).optional().nullable(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data role baru tidak valid.' });
    return;
  }
  try {
    const role = await adminSvc.createRole(parsed.data);
    await recordAuditLog({
      actorUserId: req.dbUser!.id,
      action: 'ROLE_CREATE',
      entityType: 'roles',
      entityId: role.id,
      req,
      metadata: { code: role.code },
    });
    res.status(201).json({ role });
  } catch (err) {
    console.error('Create role failed:', err);
    res.status(500).json({ error: 'Gagal membuat role baru (kode harus unik).' });
  }
});

adminRouter.patch(
  '/roles/:id/permissions',
  requireAccountType(['SUPERADMIN']),
  requirePermission('roles:manage'),
  async (req: AuthRequest, res) => {
    const schema = z.object({
      permissionCodes: z.array(z.string().trim().min(2)),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Daftar permission tidak valid.' });
      return;
    }
    try {
      const role = await adminSvc.updateRolePermissions(
        req.params.id,
        parsed.data.permissionCodes,
        req.dbUser!.role,
      );
      if (!role) {
        res.status(404).json({ error: 'Role tidak ditemukan.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        action: 'ROLE_PERMISSIONS_UPDATE',
        entityType: 'roles',
        entityId: role.id,
        req,
        metadata: { count: role.permissionCodes.length },
      });
      res.json({ role });
    } catch (err: any) {
      res.status(400).json({
        error: err?.message || 'Gagal memperbarui permission role.',
      });
    }
  },
);

// Reports & Audit Logs
adminRouter.get(
  '/reports/executive',
  requirePermission('reports:read'),
  async (_req, res) => {
    try {
      const data = await adminSvc.getExecutiveReportBundle();
      res.json(data);
    } catch (err) {
      console.error('Executive report failed:', err);
      res.status(500).json({ error: 'Gagal memuat laporan eksekutif.' });
    }
  },
);

adminRouter.get(
  '/audit-logs',
  requirePermission('audit:read'),
  async (_req, res) => {
    try {
      const logs = await adminSvc.listAuditLogsWithActors();
      res.json({ logs });
    } catch (err) {
      console.error('List audit logs failed:', err);
      res.status(500).json({ error: 'Gagal memuat audit log sistem.' });
    }
  },
);

// ============================================================
// MASTER PROMPT 2: PELANGGAN, KONSULTASI, BANTUAN & PESANAN MANUAL
// ============================================================
adminRouter.get(
  '/customers',
  requirePermission('users:manage'),
  async (_req, res) => {
    try {
      const data = await opsSvc.adminListCustomersWithSummary();
      res.json(data);
    } catch (err) {
      console.error('Admin customers list failed:', err);
      res.status(500).json({ error: 'Gagal memuat daftar pelanggan dan konsultasi.' });
    }
  },
);

adminRouter.get(
  '/customers/:id',
  requirePermission('users:manage'),
  async (req, res, next) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID pelanggan tidak valid.' });
      return;
    }
    try {
      const data = await opsSvc.adminGetCustomerDetail(id);
      res.json(data);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/consultations/:id/reply',
  requirePermission('users:manage'),
  async (req: AuthRequest, res, next) => {
    const idParsed = z.string().uuid().safeParse(req.params.id);
    const schema = z.object({
      adminReply: z.string().trim().min(3, 'Balasan minimal 3 karakter').max(3000),
      status: z.enum(['IN_REVIEW', 'REPLIED', 'CONVERTED', 'CLOSED']).default('REPLIED'),
    });
    const parsed = schema.safeParse(req.body);
    if (!idParsed.success || !parsed.success) {
      res.status(400).json({ error: 'Data balasan konsultasi tidak valid.' });
      return;
    }
    try {
      const consultation = await opsSvc.adminReplyConsultation(
        idParsed.data,
        parsed.data,
        { id: req.dbUser!.id, name: req.dbUser!.name },
        req,
      );
      res.json({ consultation });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/support-messages/:id/reply',
  requirePermission('users:manage'),
  async (req: AuthRequest, res, next) => {
    const idParsed = z.string().uuid().safeParse(req.params.id);
    const schema = z.object({
      adminReply: z.string().trim().min(3, 'Balasan minimal 3 karakter').max(3000),
      status: z.enum(['REPLIED', 'CLOSED']).default('REPLIED'),
    });
    const parsed = schema.safeParse(req.body);
    if (!idParsed.success || !parsed.success) {
      res.status(400).json({ error: 'Data balasan tiket bantuan tidak valid.' });
      return;
    }
    try {
      const message = await opsSvc.adminReplySupportMessage(
        idParsed.data,
        parsed.data,
        { id: req.dbUser!.id, name: req.dbUser!.name },
        req,
      );
      res.json({ message });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/orders/manual',
  requirePermission('quotations:issue'),
  async (req: AuthRequest, res, next) => {
    const schema = z.object({
      customerUserId: z.coerce.number().int().positive(),
      serviceId: z.coerce.number().int().positive(),
      packageId: z.string().uuid().optional().nullable(),
      projectTitle: z.string().trim().min(3, 'Judul proyek minimal 3 karakter').max(200),
      requirements: z.string().trim().min(5, 'Kebutuhan layanan minimal 5 karakter').max(4000),
      wordCountEstimate: z.coerce.number().int().min(0).optional().nullable(),
      pageCountEstimate: z.coerce.number().int().min(0).optional().nullable(),
      agreedAmountIdr: z.coerce.number().int().min(10000),
      targetDeadline: z.string().trim().max(40).optional().nullable(),
      revisionLimit: z.coerce.number().int().min(0).max(20).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Data pesanan manual tidak valid.',
      });
      return;
    }
    try {
      const result = await opsSvc.adminCreateManualServiceOrder(
        parsed.data,
        { id: req.dbUser!.id, name: req.dbUser!.name },
        req,
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================
// MASTER PROMPT 2: WRITER SCOUTING & PROVISIONING AKUN WRITER TERPISAH
// ============================================================
adminRouter.get(
  '/scouting',
  requirePermission('authors:manage'),
  async (_req, res) => {
    try {
      const scouting = await opsSvc.adminListScouting();
      res.json({ scouting });
    } catch (err) {
      console.error('Admin scouting list failed:', err);
      res.status(500).json({ error: 'Gagal memuat daftar scouting penulis.' });
    }
  },
);

adminRouter.post(
  '/scouting',
  requirePermission('authors:manage'),
  async (req: AuthRequest, res, next) => {
    const schema = z.object({
      customerUserId: z.coerce.number().int().positive(),
      serviceRequestId: z.coerce.number().int().positive().optional().nullable(),
      sourceProjectTitle: z.string().trim().min(3).max(200),
      writingSampleNotes: z.string().trim().max(2000).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data kandidat scouting tidak valid.' });
      return;
    }
    try {
      const candidate = await opsSvc.adminCreateScoutingCandidate(
        parsed.data,
        { id: req.dbUser!.id, name: req.dbUser!.name },
        req,
      );
      res.status(201).json({ candidate });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/scouting/:id/stage',
  requirePermission('authors:manage'),
  async (req: AuthRequest, res, next) => {
    const idParsed = z.string().uuid().safeParse(req.params.id);
    const schema = z.object({
      status: z.enum([
        'IDENTIFIED',
        'UNDER_REVIEW',
        'EVALUATED',
        'OFFERED',
        'ACCEPTED',
        'REJECTED',
        'ACTIVE_WRITER',
        'INACTIVE_WRITER',
      ]),
      writingSampleNotes: z.string().trim().max(2000).optional().nullable(),
      evaluationScore: z.coerce.number().int().min(0).max(100).optional().nullable(),
      evaluationNotes: z.string().trim().max(2000).optional().nullable(),
      offerTitle: z.string().trim().max(200).optional().nullable(),
      offerSummary: z.string().trim().max(2500).optional().nullable(),
      offeredCompensationIdr: z.coerce.number().int().min(0).optional().nullable(),
      customerResponseNote: z.string().trim().max(1500).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!idParsed.success || !parsed.success) {
      res.status(400).json({ error: 'Data pembaruan status scouting tidak valid.' });
      return;
    }
    try {
      const candidate = await opsSvc.adminUpdateScoutingStage(
        idParsed.data,
        parsed.data,
        { id: req.dbUser!.id, name: req.dbUser!.name },
        req,
      );
      res.json({ candidate });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/scouting/:id/provision-writer',
  requirePermission('authors:manage'),
  async (req: AuthRequest, res, next) => {
    const idParsed = z.string().uuid().safeParse(req.params.id);
    const schema = z.object({
      name: z.string().trim().min(2).max(120),
      writerEmail: z.string().trim().email('Email akun Writer wajib valid.'),
      penName: z.string().trim().max(120).optional(),
      phone: z.string().trim().max(40).optional().nullable(),
      expertise: z.string().trim().max(200).optional().nullable(),
      genreFocus: z.string().trim().max(200).optional().nullable(),
      biography: z.string().trim().max(2000).optional().nullable(),
      affiliation: z.string().trim().max(200).optional().nullable(),
      cooperationStatus: z.enum(['CANDIDATE', 'ACTIVE', 'CONTRACTED']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!idParsed.success || !parsed.success) {
      res.status(400).json({
        error: parsed.success ? 'ID scouting tidak valid.' : parsed.error.issues[0]?.message || 'Data akun Writer baru tidak valid.',
      });
      return;
    }
    try {
      const result = await opsSvc.adminProvisionWriterFromScouting(
        idParsed.data,
        parsed.data,
        { id: req.dbUser!.id, name: req.dbUser!.name },
        req,
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================
// MASTER PROMPT 2: PENUGASAN PENULIS, REVIEW DRAF & PENCAIRAN HONORARIUM
// ============================================================
adminRouter.get(
  '/writer-assignments',
  requirePermission('authors:manage'),
  async (_req, res) => {
    try {
      const data = await opsSvc.adminListWriterAssignments();
      res.json(data);
    } catch (err) {
      console.error('Admin writer assignments list failed:', err);
      res.status(500).json({ error: 'Gagal memuat daftar penugasan penulis.' });
    }
  },
);

adminRouter.post(
  '/writer-assignments',
  requirePermission('authors:manage'),
  async (req: AuthRequest, res, next) => {
    const schema = z.object({
      writerUserId: z.coerce.number().int().positive(),
      serviceRequestId: z.coerce.number().int().positive().optional().nullable(),
      productionJobId: z.coerce.number().int().positive().optional().nullable(),
      manuscriptId: z.coerce.number().int().positive().optional().nullable(),
      title: z.string().trim().min(3).max(200),
      projectCategory: z.string().trim().min(2).max(60).default('GHOSTWRITING'),
      brief: z.string().trim().min(10, 'Brief penugasan minimal 10 karakter').max(5000),
      targetWordCount: z.coerce.number().int().min(0).optional().nullable(),
      targetPageCount: z.coerce.number().int().min(0).optional().nullable(),
      deadline: z.string().trim().max(40).optional().nullable(),
      honorariumIdr: z.coerce.number().int().min(0),
      commissionPct: z.coerce.number().int().min(0).max(100).optional(),
      commissionAmountIdr: z.coerce.number().int().min(0).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Data penugasan tidak valid.',
      });
      return;
    }
    try {
      const assignment = await opsSvc.adminCreateWriterAssignment(
        parsed.data,
        { id: req.dbUser!.id, name: req.dbUser!.name },
        req,
      );
      res.status(201).json({ assignment });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/writer-assignments/:id/submissions/:subId/review',
  requirePermission('authors:manage'),
  async (req: AuthRequest, res, next) => {
    const asgId = z.string().uuid().safeParse(req.params.id);
    const subId = z.string().uuid().safeParse(req.params.subId);
    const schema = z.object({
      decision: z.enum(['APPROVE', 'REQUEST_REVISION']),
      feedback: z.string().trim().min(5, 'Catatan editor minimal 5 karakter').max(3000),
    });
    const parsed = schema.safeParse(req.body);
    if (!asgId.success || !subId.success || !parsed.success) {
      res.status(400).json({ error: 'Data review pengiriman penulis tidak valid.' });
      return;
    }
    try {
      const result = await opsSvc.adminReviewWriterSubmission(
        asgId.data,
        subId.data,
        parsed.data,
        { id: req.dbUser!.id, name: req.dbUser!.name },
        req,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/writer-assignments/:id/pay',
  requirePermission('payments:verify'),
  async (req: AuthRequest, res, next) => {
    const asgId = z.string().uuid().safeParse(req.params.id);
    const schema = z.object({
      paymentMethod: z.string().trim().min(2).max(100),
      paymentReference: z.string().trim().max(120).optional().nullable(),
      notes: z.string().trim().max(1000).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!asgId.success || !parsed.success) {
      res.status(400).json({ error: 'Data pembayaran honorarium tidak valid.' });
      return;
    }
    try {
      const result = await opsSvc.adminPayWriterHonorarium(
        asgId.data,
        parsed.data,
        { id: req.dbUser!.id, name: req.dbUser!.name },
        req,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================
// MASTER PROMPT 2: SERTIFIKAT & BUKU BESAR KEUANGAN
// ============================================================
adminRouter.get(
  '/certificates',
  requirePermission('production:manage'),
  async (_req, res) => {
    try {
      const data = await opsSvc.adminListCertificates();
      res.json(data);
    } catch (err) {
      console.error('Admin certificates list failed:', err);
      res.status(500).json({ error: 'Gagal memuat daftar sertifikat.' });
    }
  },
);

adminRouter.post(
  '/certificates',
  requirePermission('production:manage'),
  async (req: AuthRequest, res, next) => {
    const schema = z.object({
      recipientUserId: z.coerce.number().int().positive(),
      recipientName: z.string().trim().max(140).optional(),
      certificateType: z
        .enum([
          'PUBLICATION_DIGITAL',
          'PUBLICATION_PHYSICAL',
          'HKI_COPYRIGHT',
          'WRITER_APPRECIATION',
        ])
        .default('PUBLICATION_DIGITAL'),
      title: z.string().trim().min(3).max(200),
      subtitle: z.string().trim().max(240).optional().nullable(),
      imprint: z.enum(['PUSTAKA', 'KARYA']).default('KARYA'),
      isbnOrHkiNumber: z.string().trim().max(80).optional().nullable(),
      serviceRequestId: z.coerce.number().int().positive().optional().nullable(),
      bookId: z.coerce.number().int().positive().optional().nullable(),
      clientProjectId: z.string().uuid().optional().nullable(),
      templateStyle: z.string().trim().max(60).optional(),
      issueDate: z.string().trim().max(20).optional(),
      shippingAddress: z.string().trim().max(500).optional().nullable(),
      notes: z.string().trim().max(1000).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Data sertifikat tidak valid.',
      });
      return;
    }
    try {
      const certificate = await opsSvc.adminIssueCertificate(
        parsed.data,
        { id: req.dbUser!.id, name: req.dbUser!.name },
        req,
      );
      res.status(201).json({ certificate });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/certificates/:id',
  requirePermission('production:manage'),
  async (req: AuthRequest, res, next) => {
    const idParsed = z.string().uuid().safeParse(req.params.id);
    const schema = z.object({
      status: z.enum(['DRAFT', 'ISSUED', 'SHIPPED', 'REVOKED']),
      shippingTracking: z.string().trim().max(120).optional().nullable(),
      notes: z.string().trim().max(1000).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!idParsed.success || !parsed.success) {
      res.status(400).json({ error: 'Data pembaruan sertifikat tidak valid.' });
      return;
    }
    try {
      const certificate = await opsSvc.adminUpdateCertificate(
        idParsed.data,
        parsed.data,
        { id: req.dbUser!.id, name: req.dbUser!.name },
        req,
      );
      res.json({ certificate });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get(
  '/finance-ledger',
  requirePermission('payments:verify'),
  async (_req, res) => {
    try {
      const data = await opsSvc.adminGetFinanceLedger();
      res.json(data);
    } catch (err) {
      console.error('Admin finance ledger failed:', err);
      res.status(500).json({ error: 'Gagal memuat buku besar keuangan.' });
    }
  },
);

adminRouter.post(
  '/finance-ledger',
  requirePermission('payments:verify'),
  async (req: AuthRequest, res, next) => {
    const schema = z.object({
      direction: z.enum(['INCOME', 'EXPENSE']),
      category: z.enum([
        'ORDER_PAYMENT',
        'SERVICE_PAYMENT',
        'WRITER_HONORARIUM',
        'EDITOR_COMMISSION',
        'PRODUCTION_COST',
        'PRINTING_COST',
        'OPERATIONAL_FEE',
        'OTHER',
      ]),
      title: z.string().trim().min(3).max(200),
      amountIdr: z.coerce.number().int().min(1000),
      recipientUserId: z.coerce.number().int().positive().optional().nullable(),
      transactionDate: z.string().trim().max(20).optional(),
      status: z.enum(['RECORDED', 'APPROVED', 'PAID']).optional(),
      notes: z.string().trim().max(1500).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data transaksi keuangan tidak valid.' });
      return;
    }
    try {
      const transaction = await opsSvc.adminCreateFinancialTransaction(
        parsed.data,
        { id: req.dbUser!.id, name: req.dbUser!.name },
        req,
      );
      res.status(201).json({ transaction });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/finance-ledger/:id/status',
  requirePermission('payments:verify'),
  async (req: AuthRequest, res, next) => {
    const idParsed = z.string().uuid().safeParse(req.params.id);
    const schema = z.object({
      status: z.enum(['RECORDED', 'APPROVED', 'PAID']),
    });
    const parsed = schema.safeParse(req.body);
    if (!idParsed.success || !parsed.success) {
      res.status(400).json({ error: 'Status transaksi tidak valid.' });
      return;
    }
    try {
      const transaction = await opsSvc.adminUpdateFinancialTransactionStatus(
        idParsed.data,
        parsed.data.status,
        { id: req.dbUser!.id, name: req.dbUser!.name },
        req,
      );
      res.json({ transaction });
    } catch (err) {
      next(err);
    }
  },
);
