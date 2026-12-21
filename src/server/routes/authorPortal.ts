import { Router } from 'express';
import { z } from 'zod';
import {
  requireAccountType,
  requireAuth,
  type AuthRequest,
} from '../../middleware/auth.ts';
import {
  createAuthorSubmission,
  getAuthorContractsAndProduction,
  getAuthorDashboard,
  getAuthorProfile,
  getAuthorRoyalties,
  listAuthorSubmissions,
  listPublicCategories,
  markAllAuthorNotificationsRead,
  markAuthorNotificationRead,
  respondAuthorContract,
  respondAuthorGradeBConsent,
  respondAuthorProof,
  resubmitKaryaToPustakaCuration,
  submitAuthorRevision,
  updateAuthorProfile,
} from '../services/authorPortal.service.ts';
import * as opsSvc from '../services/operations.service.ts';

export const authorPortalRouter = Router();

authorPortalRouter.get('/categories', async (_req, res) => {
  try {
    const categories = await listPublicCategories();
    res.json({ categories });
  } catch (error) {
    console.error('Author portal categories error:', error);
    res.status(500).json({ error: 'Gagal memuat kategori buku.' });
  }
});

// Every route below requires authenticated WRITER account and isolates strictly to req.dbUser.id
authorPortalRouter.use(requireAuth);
authorPortalRouter.use(requireAccountType(['WRITER']));

authorPortalRouter.get('/dashboard', async (req: AuthRequest, res) => {
  try {
    const data = await getAuthorDashboard(req.dbUser!.id);
    res.json(data);
  } catch (error) {
    console.error('Author dashboard error:', error);
    res.status(500).json({ error: 'Gagal memuat ringkasan dashboard penulis.' });
  }
});

authorPortalRouter.patch(
  '/notifications/:id/read',
  async (req: AuthRequest, res) => {
    try {
      const notifId = z.string().uuid().safeParse(req.params.id);
      if (!notifId.success) {
        res.status(400).json({ error: 'ID notifikasi tidak valid.' });
        return;
      }
      const updated = await markAuthorNotificationRead(
        req.dbUser!.id,
        notifId.data,
      );
      if (!updated) {
        res.status(404).json({ error: 'Notifikasi tidak ditemukan.' });
        return;
      }
      res.json({ notification: updated });
    } catch (error) {
      console.error('Notification read error:', error);
      res.status(500).json({ error: 'Gagal memperbarui status notifikasi.' });
    }
  },
);

authorPortalRouter.post(
  '/notifications/read-all',
  async (req: AuthRequest, res) => {
    try {
      const result = await markAllAuthorNotificationsRead(req.dbUser!.id);
      res.json(result);
    } catch (error) {
      console.error('Notification read-all error:', error);
      res.status(500).json({ error: 'Gagal menandai notifikasi.' });
    }
  },
);

authorPortalRouter.get('/profile', async (req: AuthRequest, res) => {
  try {
    const profile = await getAuthorProfile(req.dbUser!.id);
    if (!profile) {
      res.status(404).json({ error: 'Profil penulis tidak ditemukan.' });
      return;
    }
    res.json({ profile });
  } catch (error) {
    console.error('Author profile GET error:', error);
    res.status(500).json({ error: 'Gagal memuat profil penulis.' });
  }
});

const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(120),
  phone: z.string().trim().max(40).optional().nullable(),
  avatarUrl: z.string().trim().max(500).optional().nullable(),
  avatarAssetId: z.number().int().positive().optional().nullable(),
  biography: z.string().trim().max(3000).optional().nullable(),
  expertise: z.string().trim().max(240).optional().nullable(),
  genreFocus: z.string().trim().max(240).optional().nullable(),
  affiliation: z.string().trim().max(240).optional().nullable(),
  education: z.string().trim().max(400).optional().nullable(),
  occupation: z.string().trim().max(200).optional().nullable(),
  writingExperience: z.string().trim().max(3000).optional().nullable(),
  socialLinks: z
    .object({
      website: z.string().trim().max(300).optional(),
      instagram: z.string().trim().max(300).optional(),
      linkedin: z.string().trim().max(300).optional(),
      x: z.string().trim().max(300).optional(),
      goodreads: z.string().trim().max(300).optional(),
    })
    .optional()
    .nullable(),
});

authorPortalRouter.patch('/profile', async (req: AuthRequest, res) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Data profil penulis tidak valid.',
    });
    return;
  }
  try {
    const profile = await updateAuthorProfile(req.dbUser!.id, parsed.data);
    res.json({ profile });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal memperbarui profil penulis.';
    res.status(400).json({ error: message });
  }
});

authorPortalRouter.get('/submissions', async (req: AuthRequest, res) => {
  try {
    const submissions = await listAuthorSubmissions(req.dbUser!.id);
    res.json({ submissions });
  } catch (error) {
    console.error('Author submissions GET error:', error);
    res.status(500).json({ error: 'Gagal memuat riwayat pengajuan naskah.' });
  }
});

authorPortalRouter.get('/submissions/:id', async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'ID naskah tidak valid.' });
    return;
  }
  try {
    const list = await listAuthorSubmissions(req.dbUser!.id);
    const found = list.find((item) => item.id === id);
    if (!found) {
      res.status(404).json({ error: 'Naskah tidak ditemukan.' });
      return;
    }
    res.json({ submission: found });
  } catch (error) {
    console.error('Author submission detail error:', error);
    res.status(500).json({ error: 'Gagal memuat detail naskah.' });
  }
});

const createSubmissionSchema = z.object({
  title: z.string().trim().min(3, 'Judul naskah minimal 3 karakter').max(180),
  subtitle: z.string().trim().max(240).optional().nullable(),
  genre: z.string().trim().min(2, 'Kategori wajib dipilih').max(100),
  synopsis: z.string().trim().min(20, 'Sinopsis minimal 20 karakter').max(5000),
  targetAudience: z.string().trim().max(400).optional().nullable(),
  manuscriptStatus: z
    .enum(['COMPLETED', 'DRAFT', 'IN_PROGRESS', 'OUTLINE'])
    .default('COMPLETED'),
  wordCount: z.coerce
    .number()
    .int()
    .min(500, 'Jumlah kata minimal 500')
    .max(500000),
  pageCount: z.coerce.number().int().min(1).max(5000).optional().nullable(),
  writingHistory: z.string().trim().max(3000).optional().nullable(),
  proposalAssetId: z.number().int().positive().optional().nullable(),
  manuscriptAssetId: z.number().int().positive().optional().nullable(),
  referenceAssetId: z.number().int().positive().optional().nullable(),
  originalityConfirmed: z.boolean(),
  dataProcessingConsent: z.boolean(),
  submissionRightsConfirmed: z.boolean(),
});

authorPortalRouter.post('/submissions', async (req: AuthRequest, res) => {
  const parsed = createSubmissionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Formulir pengajuan tidak valid.',
    });
    return;
  }
  try {
    const submission = await createAuthorSubmission(
      req.dbUser!.id,
      req.dbUser!.role,
      parsed.data,
    );
    res.status(201).json({ submission });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Gagal mengirim naskah.';
    res.status(400).json({ error: message });
  }
});

const revisionSchema = z.object({
  wordCount: z.coerce.number().int().min(500).max(500000),
  pageCount: z.coerce.number().int().min(1).max(5000).optional().nullable(),
  synopsis: z.string().trim().min(20).max(5000).optional().nullable(),
  authorResponse: z
    .string()
    .trim()
    .min(5, 'Tanggapan revisi minimal 5 karakter')
    .max(3000),
  changeSummary: z.string().trim().max(1000).optional().nullable(),
  fileAssetId: z.number().int().positive().optional().nullable(),
});

authorPortalRouter.post(
  '/submissions/:id/revisions',
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID naskah tidak valid.' });
      return;
    }
    const parsed = revisionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Data revisi tidak valid.',
      });
      return;
    }
    try {
      const result = await submitAuthorRevision(req.dbUser!.id, id, parsed.data);
      res.status(201).json(result);
    } catch (error: any) {
      res.status(error?.status || 400).json({
        error: error?.message || 'Gagal mengunggah revisi naskah.',
      });
    }
  },
);

const consentSchema = z.object({
  decision: z.enum(['ACCEPT', 'DECLINE']),
  notes: z.string().trim().max(1500).optional(),
});

authorPortalRouter.post(
  '/submissions/:id/grade-b-consent',
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const parsed = consentSchema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Keputusan persetujuan tidak valid.' });
      return;
    }
    try {
      const result = await respondAuthorGradeBConsent(
        req.dbUser!.id,
        id,
        parsed.data,
      );
      res.json(result);
    } catch (error: any) {
      res.status(error?.status || 400).json({
        error: error?.message || 'Gagal memproses keputusan.',
      });
    }
  },
);

const resubmitToPustakaSchema = z.object({
  justification: z
    .string()
    .trim()
    .min(10, 'Penjelasan perbaikan minimal 10 karakter')
    .max(3000),
  wordCount: z.coerce.number().int().min(500).max(500000).optional().nullable(),
  changeSummary: z.string().trim().max(1000).optional().nullable(),
  fileAssetId: z.number().int().positive().optional().nullable(),
});

authorPortalRouter.post(
  '/submissions/:id/resubmit-to-pustaka',
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const parsed = resubmitToPustakaSchema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({
        error:
          parsed.error?.issues[0]?.message ||
          'Data pengajuan ulang ke Limena Pustaka tidak valid.',
      });
      return;
    }
    try {
      const result = await resubmitKaryaToPustakaCuration(
        req.dbUser!.id,
        id,
        parsed.data,
      );
      res.status(201).json(result);
    } catch (error: any) {
      res.status(error?.status || 400).json({
        error:
          error?.message ||
          'Gagal mengajukan ulang naskah ke kurasi Limena Pustaka.',
      });
    }
  },
);

authorPortalRouter.get(
  '/contracts-production',
  async (req: AuthRequest, res) => {
    try {
      const data = await getAuthorContractsAndProduction(req.dbUser!.id);
      res.json(data);
    } catch (error) {
      console.error('Contracts production error:', error);
      res.status(500).json({ error: 'Gagal memuat data kontrak dan produksi.' });
    }
  },
);

const contractRespondSchema = z.object({
  decision: z.enum(['APPROVE', 'REQUEST_REVISION']),
  notes: z.string().trim().max(1500).optional(),
});

authorPortalRouter.post(
  '/contracts/:id/respond',
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const parsed = contractRespondSchema.safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Data respons kontrak tidak valid.' });
      return;
    }
    try {
      const contract = await respondAuthorContract(
        req.dbUser!.id,
        id,
        parsed.data,
      );
      res.json({ contract });
    } catch (error: any) {
      res.status(error?.status || 400).json({
        error: error?.message || 'Gagal menyimpan respons kontrak.',
      });
    }
  },
);

const proofRespondSchema = z.object({
  decision: z.enum(['APPROVED', 'CHANGES_REQUESTED']),
  feedback: z.string().trim().max(2000).optional(),
});

authorPortalRouter.post(
  '/proofs/:id/respond',
  async (req: AuthRequest, res) => {
    const proofId = z.string().uuid().safeParse(req.params.id);
    const parsed = proofRespondSchema.safeParse(req.body);
    if (!proofId.success || !parsed.success) {
      res.status(400).json({ error: 'Data persetujuan proof tidak valid.' });
      return;
    }
    try {
      const proof = await respondAuthorProof(
        req.dbUser!.id,
        proofId.data,
        parsed.data,
      );
      res.json({ proof });
    } catch (error: any) {
      res.status(error?.status || 400).json({
        error: error?.message || 'Gagal memproses respons proof.',
      });
    }
  },
);

authorPortalRouter.get('/royalties', async (req: AuthRequest, res) => {
  try {
    const data = await getAuthorRoyalties(req.dbUser!.id);
    res.json(data);
  } catch (error) {
    console.error('Author royalties error:', error);
    res.status(500).json({ error: 'Gagal memuat laporan royalti.' });
  }
});

// Penugasan Penulis (Master Prompt 2)
authorPortalRouter.get('/assignments', async (req: AuthRequest, res) => {
  try {
    const assignments = await opsSvc.listWriterAssignments(req.dbUser!.id);
    res.json({ assignments });
  } catch (error) {
    console.error('Writer assignments GET error:', error);
    res.status(500).json({ error: 'Gagal memuat daftar penugasan penulis.' });
  }
});

const respondAssignmentSchema = z.object({
  decision: z.enum(['ACCEPT', 'START', 'DECLINE']),
  notes: z.string().trim().max(1500).optional(),
});

authorPortalRouter.post('/assignments/:id/respond', async (req: AuthRequest, res) => {
  const idParsed = z.string().uuid().safeParse(req.params.id);
  const parsed = respondAssignmentSchema.safeParse(req.body);
  if (!idParsed.success || !parsed.success) {
    res.status(400).json({ error: 'Data respons penugasan tidak valid.' });
    return;
  }
  try {
    const assignment = await opsSvc.respondWriterAssignment(
      req.dbUser!.id,
      idParsed.data,
      parsed.data,
      req,
    );
    res.json({ assignment });
  } catch (error: any) {
    res.status(error?.statusCode || error?.status || 400).json({
      error: error?.message || 'Gagal memproses respons penugasan.',
    });
  }
});

const submitAssignmentWorkSchema = z.object({
  title: z.string().trim().min(3, 'Judul draf minimal 3 karakter').max(200),
  fileAssetId: z.coerce.number().int().positive(),
  writerNote: z.string().trim().max(3000).optional().nullable(),
});

authorPortalRouter.post('/assignments/:id/submissions', async (req: AuthRequest, res) => {
  const idParsed = z.string().uuid().safeParse(req.params.id);
  const parsed = submitAssignmentWorkSchema.safeParse(req.body);
  if (!idParsed.success || !parsed.success) {
    res.status(400).json({
      error: parsed.success ? 'ID penugasan tidak valid.' : parsed.error.issues[0]?.message || 'Data pengiriman draf tidak valid.',
    });
    return;
  }
  try {
    const submission = await opsSvc.submitWriterAssignmentWork(
      req.dbUser!.id,
      idParsed.data,
      parsed.data,
      req,
    );
    res.status(201).json({ submission });
  } catch (error: any) {
    res.status(error?.statusCode || error?.status || 400).json({
      error: error?.message || 'Gagal mengirim draf penugasan.',
    });
  }
});

authorPortalRouter.get('/portfolio', async (req: AuthRequest, res) => {
  try {
    const portfolio = await opsSvc.getWriterPortfolio(req.dbUser!.id);
    res.json(portfolio);
  } catch (error) {
    console.error('Writer portfolio GET error:', error);
    res.status(500).json({ error: 'Gagal memuat portofolio penulis.' });
  }
});

authorPortalRouter.get('/finance', async (req: AuthRequest, res) => {
  try {
    const finance = await opsSvc.getWriterFinanceSummary(req.dbUser!.id);
    res.json(finance);
  } catch (error) {
    console.error('Writer finance GET error:', error);
    res.status(500).json({ error: 'Gagal memuat rincian honorarium & komisi.' });
  }
});

authorPortalRouter.get('/certificates', async (req: AuthRequest, res) => {
  try {
    const certificates = await opsSvc.listUserCertificates(req.dbUser!.id);
    res.json({ certificates });
  } catch (error) {
    console.error('Writer certificates GET error:', error);
    res.status(500).json({ error: 'Gagal memuat sertifikat penulis.' });
  }
});
