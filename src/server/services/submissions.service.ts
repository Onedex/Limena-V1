import crypto from 'node:crypto';
import type { Request } from 'express';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  contracts,
  editorialDecisions,
  editorialReviews,
  fileAssets,
  manuscriptVersions,
  manuscripts,
  notifications,
  productionJobs,
  serviceRequests,
  servicesCatalog,
  submissions,
  users,
} from '../../db/schema.ts';
import { ensureSeeded } from '../../db/seed.ts';
import {
  evaluateManuscriptTransition,
  getProductionProgress,
  resolveGradeBConsent,
} from '../../lib/domain.ts';
import { AppError, ForbiddenError, NotFoundError } from '../../lib/errors.ts';
import { recordAuditLog } from '../middleware/security.ts';

function makeCode(prefix: string): string {
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export async function listSubmissionsV1(actor: { id: number; role: string }) {
  await ensureSeeded();
  const isCurator = actor.role === 'ADMIN' || actor.role === 'EDITOR';

  const rows = isCurator
    ? await db
        .select({
          manuscript: manuscripts,
          authorName: users.name,
          authorEmail: users.email,
        })
        .from(manuscripts)
        .innerJoin(users, eq(manuscripts.authorUserId, users.id))
        .where(isNull(manuscripts.deletedAt))
        .orderBy(desc(manuscripts.createdAt))
    : await db
        .select({
          manuscript: manuscripts,
          authorName: users.name,
          authorEmail: users.email,
        })
        .from(manuscripts)
        .innerJoin(users, eq(manuscripts.authorUserId, users.id))
        .where(and(eq(manuscripts.authorUserId, actor.id), isNull(manuscripts.deletedAt)))
        .orderBy(desc(manuscripts.createdAt));

  const [allSubs, allVersions, allReviews, allDecisions] = await Promise.all([
    db.select().from(submissions).where(isNull(submissions.deletedAt)),
    db.select().from(manuscriptVersions).orderBy(desc(manuscriptVersions.versionNumber)),
    db.select().from(editorialReviews).orderBy(desc(editorialReviews.createdAt)),
    db.select().from(editorialDecisions).orderBy(desc(editorialDecisions.decidedAt)),
  ]);

  return rows.map((r) => ({
    ...r.manuscript,
    authorName: r.authorName,
    authorEmail: r.authorEmail,
    submission: allSubs.find((s) => s.manuscriptId === r.manuscript.id) ?? null,
    versions: allVersions.filter((v) => v.manuscriptId === r.manuscript.id),
    reviews: allReviews.filter((rv) => rv.manuscriptId === r.manuscript.id),
    decisions: allDecisions.filter((dc) => dc.manuscriptId === r.manuscript.id),
  }));
}

export async function createSubmissionV1(
  input: {
    title: string;
    genre: string;
    wordCount: number;
    synopsis: string;
    targetAudience?: string | null;
    fileAssetId?: number;
    changeSummary?: string;
  },
  actor: { id: number; role: string },
  req?: Request,
) {
  await ensureSeeded();

  const created = await db.transaction(async (tx) => {
    const msCode = makeCode('MS');
    const [ms] = await tx
      .insert(manuscripts)
      .values({
        code: msCode,
        authorUserId: actor.id,
        title: input.title,
        genre: input.genre,
        wordCount: input.wordCount,
        synopsis: input.synopsis,
        targetAudience: input.targetAudience ?? null,
        status: 'SUBMITTED',
        authorConsentStatus: 'NONE',
      })
      .returning();

    const [sub] = await tx
      .insert(submissions)
      .values({
        manuscriptId: ms.id,
        authorUserId: actor.id,
        imprintCode: 'PUSTAKA',
        trackingNumber: `TRK-${msCode}`,
        submissionType: 'NEW',
        currentStage: 'SUBMITTED',
      })
      .returning();

    const [version] = await tx
      .insert(manuscriptVersions)
      .values({
        manuscriptId: ms.id,
        versionNumber: 1,
        fileAssetId: input.fileAssetId ?? null,
        wordCount: input.wordCount,
        changeSummary: input.changeSummary ?? 'Pengiriman draf awal naskah.',
      })
      .returning();

    if (input.fileAssetId) {
      await tx
        .update(fileAssets)
        .set({ entityId: ms.id })
        .where(
          and(
            eq(fileAssets.id, input.fileAssetId),
            eq(fileAssets.uploadedByUserId, actor.id),
          ),
        );
    }

    return { manuscript: ms, submission: sub, initialVersion: version };
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'SUBMISSION_CREATE',
    entityType: 'MANUSCRIPT',
    entityId: created.manuscript.id,
    req,
    metadata: { code: created.manuscript.code },
  });

  return created;
}

export async function addManuscriptVersionV1(
  manuscriptId: number,
  input: {
    wordCount: number;
    fileAssetId?: number;
    changeSummary: string;
    synopsis?: string;
  },
  actor: { id: number; role: string },
  req?: Request,
) {
  const [ms] = await db
    .select()
    .from(manuscripts)
    .where(and(eq(manuscripts.id, manuscriptId), isNull(manuscripts.deletedAt)))
    .limit(1);

  if (!ms) throw new NotFoundError('Naskah tidak ditemukan.');
  if (ms.authorUserId !== actor.id && actor.role !== 'ADMIN') {
    throw new ForbiddenError('Anda tidak memiliki akses pada naskah ini.');
  }

  const existingVersions = await db
    .select()
    .from(manuscriptVersions)
    .where(eq(manuscriptVersions.manuscriptId, manuscriptId))
    .orderBy(desc(manuscriptVersions.versionNumber));

  const nextVersion = (existingVersions[0]?.versionNumber ?? 0) + 1;

  const result = await db.transaction(async (tx) => {
    const [ver] = await tx
      .insert(manuscriptVersions)
      .values({
        manuscriptId,
        versionNumber: nextVersion,
        fileAssetId: input.fileAssetId ?? null,
        wordCount: input.wordCount,
        changeSummary: input.changeSummary,
      })
      .returning();

    const nextStatus = ms.status === 'REVISION_REQUESTED' ? 'SUBMITTED' : ms.status;
    const [updatedMs] = await tx
      .update(manuscripts)
      .set({
        wordCount: input.wordCount,
        ...(input.synopsis ? { synopsis: input.synopsis } : {}),
        status: nextStatus,
        updatedAt: new Date(),
      })
      .where(eq(manuscripts.id, manuscriptId))
      .returning();

    await tx
      .update(submissions)
      .set({
        submissionType: 'REVISION',
        currentStage: nextStatus,
        updatedAt: new Date(),
      })
      .where(eq(submissions.manuscriptId, manuscriptId));

    return { version: ver, manuscript: updatedMs };
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'MANUSCRIPT_VERSION_ADD',
    entityType: 'MANUSCRIPT',
    entityId: manuscriptId,
    req,
    metadata: { versionNumber: nextVersion },
  });

  return result;
}

export async function addEditorialReviewV1(
  manuscriptId: number,
  input: {
    originalityScore: number;
    structureScore: number;
    marketScore: number;
    reviewNotes: string;
  },
  actorId: number,
  req?: Request,
) {
  const [ms] = await db
    .select()
    .from(manuscripts)
    .where(and(eq(manuscripts.id, manuscriptId), isNull(manuscripts.deletedAt)))
    .limit(1);
  if (!ms) throw new NotFoundError('Naskah tidak ditemukan.');

  const overallScore = Math.round(
    (input.originalityScore + input.structureScore + input.marketScore) / 3,
  );

  const [review] = await db
    .insert(editorialReviews)
    .values({
      manuscriptId,
      reviewerUserId: actorId,
      originalityScore: input.originalityScore,
      structureScore: input.structureScore,
      marketScore: input.marketScore,
      overallScore,
      reviewNotes: input.reviewNotes,
    })
    .returning();

  await recordAuditLog({
    actorUserId: actorId,
    action: 'EDITORIAL_REVIEW_CREATE',
    entityType: 'MANUSCRIPT',
    entityId: manuscriptId,
    req,
    metadata: { overallScore },
  });

  return review;
}

export async function decideManuscriptGradeV1(
  manuscriptId: number,
  input: {
    grade: 'A' | 'B' | 'C' | 'D';
    editorialScore: number;
    decisionSummary: string;
    createPublishingContract?: boolean;
  },
  actorId: number,
  req?: Request,
) {
  const [ms] = await db
    .select()
    .from(manuscripts)
    .where(and(eq(manuscripts.id, manuscriptId), isNull(manuscripts.deletedAt)))
    .limit(1);
  if (!ms) throw new NotFoundError('Naskah tidak ditemukan.');

  const transition = evaluateManuscriptTransition(input.grade);

  const result = await db.transaction(async (tx) => {
    const [updatedMs] = await tx
      .update(manuscripts)
      .set({
        grade: input.grade,
        editorialScore: input.editorialScore,
        editorialNotes: input.decisionSummary,
        status: transition.status,
        authorConsentStatus: transition.authorConsentStatus,
        evaluatedByUserId: actorId,
        evaluatedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(manuscripts.id, manuscriptId))
      .returning();

    await tx
      .update(submissions)
      .set({ currentStage: transition.status, updatedAt: new Date() })
      .where(eq(submissions.manuscriptId, manuscriptId));

    const [decision] = await tx
      .insert(editorialDecisions)
      .values({
        manuscriptId,
        decidedByUserId: actorId,
        grade: input.grade,
        decisionSummary: input.decisionSummary,
        requiresAuthorConsent: input.grade === 'B',
        authorConsentStatus: transition.authorConsentStatus,
      })
      .returning();

    if (input.grade === 'A' && input.createPublishingContract) {
      await tx.insert(contracts).values({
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

      await tx.insert(productionJobs).values({
        code: makeCode('PRD'),
        title: ms.title,
        imprint: 'PUSTAKA',
        manuscriptId: ms.id,
        ownerUserId: ms.authorUserId,
        stage: 'EDITING',
        progressPct: getProductionProgress('EDITING'),
        notes: 'Lolos kurasi Grade A Limena Pustaka.',
      });
    }

    await tx.insert(notifications).values({
      userId: ms.authorUserId,
      title: `Hasil Kurasi Naskah: Grade ${input.grade}`,
      message:
        input.grade === 'B'
          ? `Naskah "${ms.title}" mendapat Grade B. Anda dapat memilih menerima atau menolak penawaran layanan Limena Karya.`
          : `Naskah "${ms.title}" telah dinilai dengan Grade ${input.grade}.`,
      linkPath: '/portal-penulis',
    });

    return { manuscript: updatedMs, decision };
  });

  await recordAuditLog({
    actorUserId: actorId,
    action: 'MANUSCRIPT_DECISION',
    entityType: 'MANUSCRIPT',
    entityId: manuscriptId,
    req,
    metadata: { grade: input.grade, status: transition.status },
  });

  return result;
}

export async function recordGradeBConsentV1(
  manuscriptId: number,
  input: {
    decision: 'ACCEPT' | 'DECLINE';
    serviceId?: number;
    notes?: string;
  },
  actor: { id: number; role: string },
  req?: Request,
) {
  await ensureSeeded();
  const [ms] = await db
    .select()
    .from(manuscripts)
    .where(and(eq(manuscripts.id, manuscriptId), isNull(manuscripts.deletedAt)))
    .limit(1);
  if (!ms) throw new NotFoundError('Naskah tidak ditemukan.');

  if (ms.authorUserId !== actor.id && actor.role !== 'ADMIN') {
    throw new ForbiddenError('Hanya penulis pemilik naskah yang dapat memberi persetujuan.');
  }

  const resolution = resolveGradeBConsent(
    ms.status,
    ms.authorConsentStatus,
    input.decision,
  );
  if (!resolution.allowed) {
    throw new AppError(resolution.reason ?? 'Persetujuan Grade B tidak valid.', 400, 'VALIDATION_ERROR');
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
      .where(eq(manuscripts.id, manuscriptId))
      .returning();

    await tx
      .update(editorialDecisions)
      .set({ authorConsentStatus: resolution.nextConsent })
      .where(eq(editorialDecisions.manuscriptId, manuscriptId));

    let createdServiceRequest = null;
    if (resolution.shouldCreateKaryaRequest) {
      const allServices = await tx.select().from(servicesCatalog);
      const chosen =
        allServices.find((s) => s.id === input.serviceId) ??
        allServices.find((s) => s.code === 'LK-PKG') ??
        allServices.find((s) => s.code === 'LK-PK') ??
        allServices.find((s) => s.isActive) ??
        allServices[0];

      if (chosen) {
        const [sr] = await tx
          .insert(serviceRequests)
          .values({
            code: makeCode('LK'),
            customerUserId: ms.authorUserId,
            serviceId: chosen.id,
            sourceManuscriptId: ms.id,
            projectTitle: ms.title,
            requirements:
              input.notes ||
              `Pengembangan naskah hasil kurasi Grade B (${ms.code}). Catatan redaksi: ${ms.editorialNotes ?? '-'}`,
            wordCountEstimate: ms.wordCount,
            status: 'REQUESTED',
          })
          .returning();
        createdServiceRequest = sr;
      }
    }

    return { manuscript: updatedMs, serviceRequest: createdServiceRequest };
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'MANUSCRIPT_GRADE_B_CONSENT',
    entityType: 'MANUSCRIPT',
    entityId: manuscriptId,
    req,
    metadata: { decision: input.decision },
  });

  return result;
}
