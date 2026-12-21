import { Router } from 'express';
import { z } from 'zod';
import {
  requireAccountType,
  requireAuth,
  requirePermission,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { AppError } from '../../lib/errors.ts';
import * as karyaSvc from '../services/karya.service.ts';

export const karyaPublicRouter = Router();
export const karyaAdminRouter = Router();

const requestCreateSchema = z.object({
  serviceId: z.coerce.number().int().positive(),
  packageId: z.string().uuid().optional().nullable(),
  selectedAddonIds: z.array(z.string().uuid()).optional(),
  contactName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(120),
  contactEmail: z.string().trim().email('Email tidak valid').max(160),
  contactPhone: z.string().trim().max(40).optional().nullable(),
  projectTitle: z.string().trim().min(3, 'Judul proyek minimal 3 karakter').max(200),
  requirements: z.string().trim().min(10, 'Deskripsi kebutuhan minimal 10 karakter').max(4000),
  targetOutcome: z.string().trim().max(1000).optional().nullable(),
  wordCountEstimate: z.coerce.number().int().nonnegative().optional().nullable(),
  pageCountEstimate: z.coerce.number().int().nonnegative().optional().nullable(),
  referencesText: z.string().trim().max(2000).optional().nullable(),
  targetDeadline: z.string().trim().max(32).optional().nullable(),
  supportingFileAssetId: z.coerce.number().int().positive().optional().nullable(),
  ghostwritingBrief: z
    .object({
      bookIdea: z.string().trim().max(3000).optional(),
      targetAudience: z.string().trim().max(500).optional(),
      writingGoal: z.string().trim().max(1500).optional(),
      interviewNeeded: z.boolean().optional(),
      interviewNotes: z.string().trim().max(1000).optional(),
      references: z.string().trim().max(2000).optional(),
      targetWordCount: z.coerce.number().int().nonnegative().optional(),
      researchNeeded: z.boolean().optional(),
      researchNotes: z.string().trim().max(1000).optional(),
    })
    .optional()
    .nullable(),
});

// ========================
// PUBLIC & CUSTOMER ROUTES (/api/karya)
// ========================
karyaPublicRouter.get('/services', async (_req, res, next) => {
  try {
    const services = await karyaSvc.listPublicKaryaServices();
    res.json({ services });
  } catch (err) {
    next(err);
  }
});

karyaPublicRouter.get('/services/:slug', async (req, res, next) => {
  try {
    const service = await karyaSvc.getPublicKaryaServiceBySlug(String(req.params.slug || ''));
    if (!service) {
      throw new AppError('Layanan tidak ditemukan.', 404, 'NOT_FOUND');
    }
    res.json({ service });
  } catch (err) {
    next(err);
  }
});

karyaPublicRouter.get(
  '/requests',
  requireAuth,
  requireAccountType(['CUSTOMER', 'ADMIN', 'SUPERADMIN']),
  async (req: AuthRequest, res, next) => {
  try {
    const requests = await karyaSvc.listKaryaServiceRequestsForActor({
      id: req.dbUser!.id,
      role: req.dbUser!.role,
    });
    res.json({ serviceRequests: requests });
  } catch (err) {
    next(err);
  }
});

karyaPublicRouter.post(
  '/requests',
  requireAuth,
  requireAccountType(['CUSTOMER']),
  async (req: AuthRequest, res, next) => {
  try {
    const parsed = requestCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || 'Data permintaan layanan tidak valid.',
        400,
        'VALIDATION_ERROR',
      );
    }
    const created = await karyaSvc.createKaryaServiceRequest(
      parsed.data,
      {
        id: req.dbUser!.id,
        name: req.dbUser!.name,
        role: req.dbUser!.role,
      },
      req,
    );
    res.status(201).json({ serviceRequest: created });
  } catch (err) {
    next(err);
  }
});

const quotationRespondSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT', 'REQUEST_ADJUSTMENT']),
  customerNotes: z.string().trim().max(2000).optional(),
});

karyaPublicRouter.post(
  '/quotations/:id/respond',
  requireAuth,
  requireAccountType(['CUSTOMER', 'ADMIN', 'SUPERADMIN']),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError('ID quotation tidak valid.', 400, 'VALIDATION_ERROR');
      }
      const parsed = quotationRespondSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError('Respons quotation tidak valid.', 400, 'VALIDATION_ERROR');
      }
      const result = await karyaSvc.respondKaryaQuotation(
        id,
        parsed.data,
        {
          id: req.dbUser!.id,
          name: req.dbUser!.name,
          role: req.dbUser!.role,
        },
        req,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

const contractRespondSchema = z.object({
  decision: z.enum(['SIGN', 'REQUEST_REVISION']),
  signedName: z.string().trim().max(160).optional(),
  notes: z.string().trim().max(2000).optional(),
  copyrightTransferAgreed: z.boolean().optional(),
  termsAccepted: z.boolean().optional(),
});

karyaPublicRouter.post(
  '/contracts/:id/respond',
  requireAuth,
  requireAccountType(['CUSTOMER', 'ADMIN', 'SUPERADMIN']),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError('ID kontrak tidak valid.', 400, 'VALIDATION_ERROR');
      }
      const parsed = contractRespondSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError('Respons kontrak tidak valid.', 400, 'VALIDATION_ERROR');
      }
      const contract = await karyaSvc.respondKaryaContract(
        id,
        parsed.data,
        {
          id: req.dbUser!.id,
          name: req.dbUser!.name,
          role: req.dbUser!.role,
        },
        req,
      );
      res.json({ contract });
    } catch (err) {
      next(err);
    }
  },
);

// ========================
// ADMIN ROUTES (/api/admin/karya)
// ========================
karyaAdminRouter.use(requireAuth);
karyaAdminRouter.use(requireAccountType(['ADMIN', 'SUPERADMIN']));

karyaAdminRouter.get(
  '/catalog',
  requirePermission('services:manage'),
  async (_req, res, next) => {
    try {
      const data = await karyaSvc.listAdminKaryaCatalog();
      res.json(data);
    } catch (err) {
      next(err);
    }
  },
);

const serviceSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(160),
  category: z.string().trim().min(2).max(80),
  summary: z.string().trim().min(10).max(2000),
  deliverables: z.string().trim().min(5).max(2000),
  scopeItems: z.array(z.string().trim().min(1)).optional(),
  requirementsList: z.array(z.string().trim().min(1)).optional(),
  processSteps: z
    .array(z.object({ step: z.string().trim().min(1), detail: z.string().trim().min(1) }))
    .optional(),
  faqs: z
    .array(z.object({ question: z.string().trim().min(1), answer: z.string().trim().min(1) }))
    .optional(),
  basePriceIdr: z.coerce.number().int().min(0),
  estimatedDays: z.coerce.number().int().min(1).max(365),
  isActive: z.boolean().default(true),
});

karyaAdminRouter.post(
  '/services',
  requirePermission('services:manage'),
  async (req, res, next) => {
    try {
      const parsed = serviceSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          parsed.error.issues[0]?.message || 'Data layanan tidak valid.',
          400,
          'VALIDATION_ERROR',
        );
      }
      const service = await karyaSvc.upsertAdminKaryaService(parsed.data);
      res.status(parsed.data.id ? 200 : 201).json({ service });
    } catch (err) {
      next(err);
    }
  },
);

const addonSchema = z.object({
  id: z.string().uuid().optional(),
  serviceId: z.coerce.number().int().positive().optional().nullable(),
  code: z.string().trim().min(2).max(32),
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().min(5).max(600),
  priceIdr: z.coerce.number().int().min(0),
  estimatedDays: z.coerce.number().int().min(0).max(180).default(0),
  isActive: z.boolean().default(true),
});

karyaAdminRouter.post(
  '/addons',
  requirePermission('services:manage'),
  async (req, res, next) => {
    try {
      const parsed = addonSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          parsed.error.issues[0]?.message || 'Data add-on tidak valid.',
          400,
          'VALIDATION_ERROR',
        );
      }
      const addon = await karyaSvc.upsertAdminServiceAddon(parsed.data);
      res.status(parsed.data.id ? 200 : 201).json({ addon });
    } catch (err) {
      next(err);
    }
  },
);

karyaAdminRouter.delete(
  '/addons/:id',
  requirePermission('services:manage'),
  async (req, res, next) => {
    try {
      const addon = await karyaSvc.deleteAdminServiceAddon(String(req.params.id));
      res.json({ deleted: addon });
    } catch (err) {
      next(err);
    }
  },
);

karyaAdminRouter.get(
  '/requests',
  requirePermission('quotations:issue'),
  async (req: AuthRequest, res, next) => {
    try {
      const serviceRequests = await karyaSvc.listKaryaServiceRequestsForActor({
        id: req.dbUser!.id,
        role: req.dbUser!.role,
      });
      res.json({ serviceRequests });
    } catch (err) {
      next(err);
    }
  },
);

karyaAdminRouter.post(
  '/requests/:id/review',
  requirePermission('quotations:issue'),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);
      const adminNotes =
        typeof req.body?.adminNotes === 'string' ? req.body.adminNotes : undefined;
      const sr = await karyaSvc.startKaryaRequestReview(
        id,
        { id: req.dbUser!.id, name: req.dbUser!.name },
        adminNotes,
        req,
      );
      res.json({ serviceRequest: sr });
    } catch (err) {
      next(err);
    }
  },
);

const quotationCreateSchema = z.object({
  scopeSummary: z.string().trim().min(5).max(3000),
  estimatedDays: z.coerce.number().int().min(1).max(365),
  validUntil: z.string().trim().min(8).max(20),
  discountIdr: z.coerce.number().int().min(0).optional(),
  discountNote: z.string().trim().max(300).optional().nullable(),
  adminNotes: z.string().trim().max(2000).optional().nullable(),
  items: z
    .array(
      z.object({
        itemType: z.enum(['SERVICE', 'PACKAGE', 'ADDON', 'FEE']).optional(),
        description: z.string().trim().min(1).max(300),
        quantity: z.coerce.number().int().min(1).max(10000),
        unitPriceIdr: z.coerce.number().int().min(0),
      }),
    )
    .min(1, 'Minimal satu item pekerjaan wajib diisi.'),
});

karyaAdminRouter.post(
  '/requests/:id/quotations',
  requirePermission('quotations:issue'),
  async (req: AuthRequest, res, next) => {
    try {
      const serviceRequestId = Number(req.params.id);
      const parsed = quotationCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          parsed.error.issues[0]?.message || 'Data quotation tidak valid.',
          400,
          'VALIDATION_ERROR',
        );
      }
      const result = await karyaSvc.createKaryaQuotation(
        { serviceRequestId, ...parsed.data },
        { id: req.dbUser!.id, name: req.dbUser!.name },
        req,
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },
);

const contractCreateSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  clauses: z
    .object({
      scope: z.string().trim().min(5).optional(),
      rightsAndObligations: z.string().trim().min(5).optional(),
      timeline: z.string().trim().min(5).optional(),
      fees: z.string().trim().min(5).optional(),
      paymentTerms: z.string().trim().min(5).optional(),
      revisionTerms: z.string().trim().min(5).optional(),
      confidentiality: z.string().trim().min(5).optional(),
      termination: z.string().trim().min(5).optional(),
      ghostwriting: z
        .object({
          copyrightHolder: z.string().trim().min(5),
          copyrightTransferMode: z.enum([
            'EXPLICIT_WRITTEN_TRANSFER_AFTER_FULL_PAYMENT',
            'SHARED_LICENSE_NEGOTIATED',
            'RETAINED_BY_WRITER_UNTIL_AGREED',
          ]),
          manuscriptOwnership: z.string().trim().min(5),
          authorCredit: z.string().trim().min(5),
          confidentialityDetail: z.string().trim().min(5),
          clientMaterialUsage: z.string().trim().min(5),
          revisionLimit: z.string().trim().min(5),
          paymentSchedule: z.string().trim().min(5),
          terminationTerms: z.string().trim().min(5),
        })
        .optional(),
    })
    .optional(),
});

karyaAdminRouter.post(
  '/requests/:id/contract',
  requirePermission('quotations:issue'),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);
      const parsed = contractCreateSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        throw new AppError(
          parsed.error.issues[0]?.message || 'Data kontrak tidak valid.',
          400,
          'VALIDATION_ERROR',
        );
      }
      const contract = await karyaSvc.issueOrUpdateKaryaContract(
        id,
        parsed.data,
        { id: req.dbUser!.id, name: req.dbUser!.name },
        req,
      );
      res.status(201).json({ contract });
    } catch (err) {
      next(err);
    }
  },
);

const invoiceCreateSchema = z.object({
  amountIdr: z.coerce.number().int().min(1000).optional(),
  dueDays: z.coerce.number().int().min(1).max(90).optional(),
});

karyaAdminRouter.post(
  '/requests/:id/invoice',
  requirePermission('quotations:issue'),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);
      const parsed = invoiceCreateSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        throw new AppError('Data invoice tidak valid.', 400, 'VALIDATION_ERROR');
      }
      const result = await karyaSvc.issueKaryaInvoice(
        id,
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

karyaAdminRouter.get(
  '/scheme',
  requirePermission('services:manage'),
  async (_req, res, next) => {
    try {
      const { DEFAULT_KARYA_PARAMS, getBaseKaryaProducts, calculateProductEconomics } = await import('../../lib/karyaScheme.ts');
      const products = getBaseKaryaProducts(DEFAULT_KARYA_PARAMS).map((p) => calculateProductEconomics(p, DEFAULT_KARYA_PARAMS));
      res.json({
        params: DEFAULT_KARYA_PARAMS,
        products,
      });
    } catch (err) {
      next(err);
    }
  },
);

karyaAdminRouter.post(
  '/scheme/simulate',
  requirePermission('reports:read'),
  async (req, res, next) => {
    try {
      const { DEFAULT_KARYA_PARAMS, runMonthlySimulation } = await import('../../lib/karyaScheme.ts');
      const paramOverrides = req.body?.params ?? {};
      const volumes = req.body?.volumes ?? {
        P0: 1,
        P2: 1,
        P3: 1,
        P4: 4,
        P5: 1,
        GW: 2,
        'GW+P0': 0,
        'GW+P2': 0,
        'GW+P3': 0,
        'GW+P4': 0,
        'GW+P5': 0,
        BUKU: 60,
      };
      const params = { ...DEFAULT_KARYA_PARAMS, ...paramOverrides };
      const simulation = runMonthlySimulation({ volumes, params });
      res.json(simulation);
    } catch (err) {
      next(err);
    }
  },
);

karyaAdminRouter.patch(
  '/requests/:id/work-status',
  requirePermission('quotations:issue'),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);
      const status = z.enum(['IN_PROGRESS', 'COMPLETED']).parse(req.body?.status);
      const note = typeof req.body?.note === 'string' ? req.body.note : undefined;
      const sr = await karyaSvc.updateKaryaWorkStatus(
        id,
        status,
        note,
        { id: req.dbUser!.id, name: req.dbUser!.name },
        req,
      );
      res.json({ serviceRequest: sr });
    } catch (err) {
      next(err);
    }
  },
);
