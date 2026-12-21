import { Router } from 'express';
import { z } from 'zod';
import {
  requireAccountType,
  requireAuth,
  requirePermission,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { EDITORIAL_STATUSES } from '../../lib/editorialDomain.ts';
import {
  addEditorialNote,
  addFiveAspectEditorialReview,
  decideImprintTransfer,
  getEditorialGradeThresholds,
  getEditorialManuscriptDetail,
  listEditorialManuscripts,
  listGlobalEditorialAuditLogs,
  makeEditorialDecision,
  requestImprintTransfer,
  transitionManuscriptStatus,
  updateEditorialGradeThresholds,
} from '../services/editorial.service.ts';

export const editorialRouter = Router();

editorialRouter.use(requireAuth);
editorialRouter.use(requireAccountType(['ADMIN', 'SUPERADMIN']));

function actorFromReq(req: AuthRequest) {
  return {
    id: req.dbUser!.id,
    name: req.dbUser!.name,
    role: req.dbUser!.role,
  };
}

editorialRouter.get(
  '/thresholds',
  requirePermission('submissions:read'),
  async (_req, res) => {
    try {
      const thresholds = await getEditorialGradeThresholds();
      res.json({ thresholds });
    } catch (err) {
      console.error('Failed to load editorial thresholds:', err);
      res.status(500).json({ error: 'Gagal memuat ambang batas grade.' });
    }
  },
);

const thresholdsSchema = z.object({
  minA: z.coerce.number().int().min(1).max(100),
  minB: z.coerce.number().int().min(1).max(99),
  minC: z.coerce.number().int().min(0).max(98),
});

editorialRouter.put(
  '/thresholds',
  requirePermission('settings:manage'),
  async (req: AuthRequest, res) => {
    const parsed = thresholdsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data ambang batas grade tidak valid.' });
      return;
    }
    try {
      const thresholds = await updateEditorialGradeThresholds(
        actorFromReq(req),
        parsed.data,
      );
      res.json({ thresholds });
    } catch (err: any) {
      res.status(err?.status || 400).json({
        error: err?.message || 'Gagal memperbarui ambang batas grade.',
      });
    }
  },
);

editorialRouter.get(
  '/manuscripts',
  requirePermission('submissions:read'),
  async (req: AuthRequest, res) => {
    try {
      const data = await listEditorialManuscripts(req.dbUser!.role);
      res.json(data);
    } catch (err) {
      console.error('Failed to list editorial manuscripts:', err);
      res.status(500).json({ error: 'Gagal memuat antrean editorial.' });
    }
  },
);

editorialRouter.get(
  '/manuscripts/:id',
  requirePermission('submissions:read'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID naskah tidak valid.' });
      return;
    }
    try {
      const detail = await getEditorialManuscriptDetail(id, req.dbUser!.role);
      if (!detail) {
        res.status(404).json({ error: 'Naskah tidak ditemukan.' });
        return;
      }
      res.json(detail);
    } catch (err) {
      console.error('Failed to load manuscript detail:', err);
      res.status(500).json({ error: 'Gagal memuat detail naskah.' });
    }
  },
);

const statusSchema = z.object({
  toStatus: z.enum(EDITORIAL_STATUSES),
  reason: z.string().trim().min(5, 'Alasan perpindahan status minimal 5 karakter').max(1000),
  notifyAuthor: z.boolean().optional(),
});

editorialRouter.patch(
  '/manuscripts/:id/status',
  requirePermission('submissions:evaluate'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const parsed = statusSchema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({
        error: parsed.error?.issues[0]?.message || 'Data status tidak valid.',
      });
      return;
    }
    try {
      const manuscript = await transitionManuscriptStatus(
        actorFromReq(req),
        id,
        parsed.data,
      );
      res.json({ manuscript });
    } catch (err: any) {
      res.status(err?.status || 400).json({
        error: err?.message || 'Gagal memperbarui status naskah.',
      });
    }
  },
);

const fiveAspectReviewSchema = z.object({
  substanceScore: z.coerce.number().min(0).max(100),
  structureScore: z.coerce.number().min(0).max(100),
  originalityScore: z.coerce.number().min(0).max(100),
  marketScore: z.coerce.number().min(0).max(100),
  readinessScore: z.coerce.number().min(0).max(100),
  recommendation: z.enum([
    'ACCEPT_PUSTAKA',
    'OFFER_KARYA',
    'REQUEST_REVISION',
    'REJECT',
  ]),
  reviewNotes: z.string().trim().min(5, 'Catatan ulasan minimal 5 karakter').max(4000),
  shareNoteWithAuthor: z.boolean().optional(),
});

editorialRouter.post(
  '/manuscripts/:id/reviews',
  requirePermission('submissions:evaluate'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const parsed = fiveAspectReviewSchema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({
        error: parsed.error?.issues[0]?.message || 'Data penilaian 5 aspek tidak valid.',
      });
      return;
    }
    try {
      const result = await addFiveAspectEditorialReview(
        actorFromReq(req),
        id,
        parsed.data,
      );
      res.status(201).json(result);
    } catch (err: any) {
      res.status(err?.status || 400).json({
        error: err?.message || 'Gagal menyimpan penilaian editorial.',
      });
    }
  },
);

const noteSchema = z.object({
  visibility: z.enum(['INTERNAL_EDITOR', 'AUTHOR_FACING', 'ADMIN_ONLY']),
  content: z.string().trim().min(3, 'Isi catatan minimal 3 karakter').max(4000),
});

editorialRouter.post(
  '/manuscripts/:id/notes',
  requirePermission('submissions:evaluate'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const parsed = noteSchema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({
        error: parsed.error?.issues[0]?.message || 'Data catatan tidak valid.',
      });
      return;
    }
    try {
      const note = await addEditorialNote(actorFromReq(req), id, parsed.data);
      res.status(201).json({ note });
    } catch (err: any) {
      res.status(err?.status || 400).json({
        error: err?.message || 'Gagal menyimpan catatan editorial.',
      });
    }
  },
);

const decisionSchema = z.object({
  grade: z.enum(['A', 'B', 'C', 'D']),
  finalScore: z.coerce.number().min(0).max(100),
  decisionReason: z.string().trim().min(5, 'Alasan keputusan minimal 5 karakter').max(3000),
  overrideReason: z.string().trim().max(2000).optional().nullable(),
  authorFacingNote: z.string().trim().max(3000).optional().nullable(),
  internalNote: z.string().trim().max(3000).optional().nullable(),
  startContractProcess: z.boolean().optional(),
});

editorialRouter.post(
  '/manuscripts/:id/decisions',
  requirePermission('submissions:evaluate'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const parsed = decisionSchema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({
        error: parsed.error?.issues[0]?.message || 'Data keputusan kurasi tidak valid.',
      });
      return;
    }
    try {
      const result = await makeEditorialDecision(
        actorFromReq(req),
        id,
        parsed.data,
      );
      res.status(201).json(result);
    } catch (err: any) {
      res.status(err?.status || 400).json({
        error: err?.message || 'Gagal menyimpan keputusan kurasi.',
      });
    }
  },
);

const transferRequestSchema = z.object({
  toImprint: z.enum(['PUSTAKA', 'KARYA']),
  reason: z.string().trim().min(10, 'Alasan perpindahan minimal 10 karakter').max(2000),
  documentationNote: z
    .string()
    .trim()
    .min(15, 'Dokumentasi tertulis minimal 15 karakter')
    .max(3000),
});

editorialRouter.post(
  '/manuscripts/:id/imprint-transfer',
  requirePermission('submissions:evaluate'),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const parsed = transferRequestSchema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({
        error:
          parsed.error?.issues[0]?.message ||
          'Data permintaan perpindahan imprint tidak valid.',
      });
      return;
    }
    try {
      const transfer = await requestImprintTransfer(
        actorFromReq(req),
        id,
        parsed.data,
      );
      res.status(201).json({ transfer });
    } catch (err: any) {
      res.status(err?.status || 400).json({
        error: err?.message || 'Gagal mengajukan perpindahan imprint.',
      });
    }
  },
);

const transferDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  decisionNote: z
    .string()
    .trim()
    .min(10, 'Dokumentasi keputusan tertulis minimal 10 karakter')
    .max(2000),
});

editorialRouter.patch(
  '/imprint-transfers/:transferId/decide',
  requirePermission('settings:manage'),
  async (req: AuthRequest, res) => {
    const transferId = z.string().uuid().safeParse(req.params.transferId);
    const parsed = transferDecisionSchema.safeParse(req.body);
    if (!transferId.success || !parsed.success) {
      res.status(400).json({
        error:
          parsed.error?.issues[0]?.message ||
          'Data persetujuan perpindahan imprint tidak valid.',
      });
      return;
    }
    try {
      const transfer = await decideImprintTransfer(
        actorFromReq(req),
        transferId.data,
        parsed.data,
      );
      res.json({ transfer });
    } catch (err: any) {
      res.status(err?.status || 400).json({
        error: err?.message || 'Gagal memproses perpindahan imprint.',
      });
    }
  },
);

editorialRouter.get(
  '/audit-logs',
  requirePermission('submissions:read'),
  async (_req, res) => {
    try {
      const logs = await listGlobalEditorialAuditLogs(80);
      res.json({ logs });
    } catch (err) {
      console.error('Failed to list editorial audit logs:', err);
      res.status(500).json({ error: 'Gagal memuat jejak audit editorial.' });
    }
  },
);
