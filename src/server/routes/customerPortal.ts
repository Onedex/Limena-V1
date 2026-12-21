import { Router } from 'express';
import { z } from 'zod';
import {
  requireAccountType,
  requireAuth,
  requirePermission,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { AppError } from '../../lib/errors.ts';
import {
  PROJECT_PROGRESS_STAGE_IDS,
  sanitizeDownloadFilename,
} from '../../lib/customerPortalDomain.ts';
import * as cpSvc from '../services/customerPortal.service.ts';

export const customerPortalRouter = Router();
export const customerAdminRouter = Router();

// Every customer portal route requires authenticated CUSTOMER account and enforces ownership on the server
customerPortalRouter.use(requireAuth);
customerPortalRouter.use(requireAccountType(['CUSTOMER']));

customerPortalRouter.get('/dashboard', async (req: AuthRequest, res, next) => {
  try {
    const data = await cpSvc.getCustomerDashboard(req.dbUser!.id);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

customerPortalRouter.get('/projects', async (req: AuthRequest, res, next) => {
  try {
    const projects = await cpSvc.listCustomerProjects(req.dbUser!.id);
    res.json({ projects });
  } catch (err) {
    next(err);
  }
});

customerPortalRouter.get('/projects/:id', async (req: AuthRequest, res, next) => {
  try {
    const idParsed = z.string().uuid().safeParse(req.params.id);
    if (!idParsed.success) {
      throw new AppError('ID proyek tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const detail = await cpSvc.getCustomerProjectDetail(idParsed.data, {
      id: req.dbUser!.id,
      role: req.dbUser!.role,
      permissions: req.permissions ?? [],
    });
    res.json(detail);
  } catch (err) {
    next(err);
  }
});

const docSchema = z.object({
  fileAssetId: z.coerce.number().int().positive(),
  category: z.enum(['BRIEF', 'REFERENCE', 'REVISION', 'DRAFT', 'OTHER']).default('BRIEF'),
  title: z.string().trim().min(2, 'Judul dokumen minimal 2 karakter').max(180),
  notes: z.string().trim().max(1000).optional().nullable(),
});

customerPortalRouter.post('/projects/:id/documents', async (req: AuthRequest, res, next) => {
  try {
    const idParsed = z.string().uuid().safeParse(req.params.id);
    if (!idParsed.success) {
      throw new AppError('ID proyek tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const parsed = docSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || 'Data dokumen tidak valid.',
        400,
        'VALIDATION_ERROR',
      );
    }
    const document = await cpSvc.addCustomerProjectDocument(
      idParsed.data,
      parsed.data,
      {
        id: req.dbUser!.id,
        name: req.dbUser!.name,
        role: req.dbUser!.role,
        permissions: req.permissions ?? [],
      },
      req,
    );
    res.status(201).json({ document });
  } catch (err) {
    next(err);
  }
});

const msgSchema = z.object({
  messageType: z.enum(['BRIEF', 'COMMENT', 'REVISION']).default('COMMENT'),
  body: z.string().trim().min(3, 'Isi pesan minimal 3 karakter').max(4000),
  attachmentAssetId: z.coerce.number().int().positive().optional().nullable(),
});

customerPortalRouter.post('/projects/:id/messages', async (req: AuthRequest, res, next) => {
  try {
    const idParsed = z.string().uuid().safeParse(req.params.id);
    if (!idParsed.success) {
      throw new AppError('ID proyek tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const parsed = msgSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || 'Isi pesan tidak valid.',
        400,
        'VALIDATION_ERROR',
      );
    }
    const message = await cpSvc.addCustomerProjectMessage(
      idParsed.data,
      parsed.data,
      {
        id: req.dbUser!.id,
        name: req.dbUser!.name,
        role: req.dbUser!.role,
        permissions: req.permissions ?? [],
      },
      req,
    );
    res.status(201).json({ message });
  } catch (err) {
    next(err);
  }
});

customerPortalRouter.post('/projects/:id/approve-result', async (req: AuthRequest, res, next) => {
  try {
    const idParsed = z.string().uuid().safeParse(req.params.id);
    if (!idParsed.success) {
      throw new AppError('ID proyek tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const note = typeof req.body?.note === 'string' ? req.body.note : undefined;
    const project = await cpSvc.approveProjectFinalResult(
      idParsed.data,
      note,
      { id: req.dbUser!.id, name: req.dbUser!.name, role: req.dbUser!.role },
      req,
    );
    res.json({ project });
  } catch (err) {
    next(err);
  }
});

customerPortalRouter.get('/deliverables', async (req: AuthRequest, res, next) => {
  try {
    const deliverables = await cpSvc.listCustomerDeliverables(req.dbUser!.id);
    res.json({ deliverables });
  } catch (err) {
    next(err);
  }
});

const deliverableRespondSchema = z.object({
  decision: z.enum(['APPROVE', 'REQUEST_REVISION']),
  feedback: z.string().trim().max(3000).optional().nullable(),
});

customerPortalRouter.post('/deliverables/:id/respond', async (req: AuthRequest, res, next) => {
  try {
    const idParsed = z.string().uuid().safeParse(req.params.id);
    if (!idParsed.success) {
      throw new AppError('ID deliverable tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const parsed = deliverableRespondSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError('Respons deliverable tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const deliverable = await cpSvc.respondToDeliverable(
      idParsed.data,
      parsed.data,
      { id: req.dbUser!.id, name: req.dbUser!.name, role: req.dbUser!.role },
      req,
    );
    res.json({ deliverable });
  } catch (err) {
    next(err);
  }
});

customerPortalRouter.get('/deliverables/:id/download', async (req: AuthRequest, res, next) => {
  try {
    const idParsed = z.string().uuid().safeParse(req.params.id);
    if (!idParsed.success) {
      throw new AppError('ID deliverable tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const { asset, resolvedPath } = await cpSvc.getDeliverableDownloadTarget(idParsed.data, {
      id: req.dbUser!.id,
      role: req.dbUser!.role,
      permissions: req.permissions ?? [],
    });
    const safeName = sanitizeDownloadFilename(asset.originalName);
    res.setHeader('Content-Type', asset.mimeType || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.sendFile(resolvedPath);
  } catch (err) {
    next(err);
  }
});

customerPortalRouter.get('/contracts', async (req: AuthRequest, res, next) => {
  try {
    const contracts = await cpSvc.listCustomerContractsWithVersions(req.dbUser!.id);
    res.json({ contracts });
  } catch (err) {
    next(err);
  }
});

customerPortalRouter.get('/invoices', async (req: AuthRequest, res, next) => {
  try {
    const invoices = await cpSvc.listCustomerInvoicesWithPayments(req.dbUser!.id);
    res.json({ invoices });
  } catch (err) {
    next(err);
  }
});

customerPortalRouter.get('/notifications', async (req: AuthRequest, res, next) => {
  try {
    const notifications = await cpSvc.listCustomerNotifications(req.dbUser!.id);
    res.json({ notifications });
  } catch (err) {
    next(err);
  }
});

customerPortalRouter.patch('/notifications/:id/read', async (req: AuthRequest, res, next) => {
  try {
    const idParsed = z.string().uuid().safeParse(req.params.id);
    if (!idParsed.success) {
      throw new AppError('ID notifikasi tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const notification = await cpSvc.markCustomerNotificationRead(req.dbUser!.id, idParsed.data);
    if (!notification) {
      throw new AppError('Notifikasi tidak ditemukan.', 404, 'NOT_FOUND');
    }
    res.json({ notification });
  } catch (err) {
    next(err);
  }
});

customerPortalRouter.post('/notifications/read-all', async (req: AuthRequest, res, next) => {
  try {
    const result = await cpSvc.markAllCustomerNotificationsRead(req.dbUser!.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// ========================
// ADMIN / STAFF ROUTES (/api/admin/customer-projects)
// ========================
customerAdminRouter.use(requireAuth);
customerAdminRouter.use(requireAccountType(['ADMIN', 'SUPERADMIN']));
customerAdminRouter.use(requirePermission('quotations:issue'));

customerAdminRouter.get('/', async (_req, res, next) => {
  try {
    const projects = await cpSvc.adminListAllClientProjects();
    res.json({ projects });
  } catch (err) {
    next(err);
  }
});

customerAdminRouter.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    const idParsed = z.string().uuid().safeParse(req.params.id);
    if (!idParsed.success) {
      throw new AppError('ID proyek tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const detail = await cpSvc.getCustomerProjectDetail(idParsed.data, {
      id: req.dbUser!.id,
      role: req.dbUser!.role,
      permissions: req.permissions ?? [],
    });
    res.json(detail);
  } catch (err) {
    next(err);
  }
});

const progressSchema = z.object({
  progressStage: z.enum(PROJECT_PROGRESS_STAGE_IDS),
  revisionLimit: z.coerce.number().int().min(0).max(20).optional(),
  note: z.string().trim().max(1000).optional(),
});

customerAdminRouter.patch('/:id/progress', async (req: AuthRequest, res, next) => {
  try {
    const idParsed = z.string().uuid().safeParse(req.params.id);
    if (!idParsed.success) {
      throw new AppError('ID proyek tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const parsed = progressSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || 'Data progres tidak valid.',
        400,
        'VALIDATION_ERROR',
      );
    }
    const project = await cpSvc.adminUpdateClientProjectProgress(
      idParsed.data,
      parsed.data,
      { id: req.dbUser!.id, name: req.dbUser!.name },
      req,
    );
    res.json({ project });
  } catch (err) {
    next(err);
  }
});

const deliverableSchema = z.object({
  title: z.string().trim().min(2, 'Judul deliverable minimal 2 karakter').max(180),
  versionLabel: z.string().trim().min(1).max(32).default('v1.0'),
  stage: z.enum(PROJECT_PROGRESS_STAGE_IDS).default('INTERNAL_REVIEW'),
  description: z.string().trim().max(1500).optional().nullable(),
  fileAssetId: z.coerce.number().int().positive().optional().nullable(),
});

customerAdminRouter.post('/:id/deliverables', async (req: AuthRequest, res, next) => {
  try {
    const idParsed = z.string().uuid().safeParse(req.params.id);
    if (!idParsed.success) {
      throw new AppError('ID proyek tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const parsed = deliverableSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || 'Data deliverable tidak valid.',
        400,
        'VALIDATION_ERROR',
      );
    }
    const deliverable = await cpSvc.adminCreateDeliverable(
      idParsed.data,
      parsed.data,
      { id: req.dbUser!.id, name: req.dbUser!.name },
      req,
    );
    res.status(201).json({ deliverable });
  } catch (err) {
    next(err);
  }
});

customerAdminRouter.post('/:id/messages', async (req: AuthRequest, res, next) => {
  try {
    const idParsed = z.string().uuid().safeParse(req.params.id);
    if (!idParsed.success) {
      throw new AppError('ID proyek tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const parsed = msgSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || 'Isi pesan tidak valid.',
        400,
        'VALIDATION_ERROR',
      );
    }
    const message = await cpSvc.addCustomerProjectMessage(
      idParsed.data,
      parsed.data,
      {
        id: req.dbUser!.id,
        name: req.dbUser!.name,
        role: req.dbUser!.role,
        permissions: req.permissions ?? [],
      },
      req,
    );
    res.status(201).json({ message });
  } catch (err) {
    next(err);
  }
});
