import crypto from 'node:crypto';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  contracts,
  editorialAuditLogs,
  editorialDecisions,
  editorialNotes,
  editorialReviews,
  fileAssets,
  imprintTransfers,
  manuscripts,
  manuscriptStatusHistory,
  manuscriptVersions,
  notifications,
  productionJobs,
  siteSettings,
  submissions,
  users,
} from '../../db/schema.ts';
import { ensureSeeded } from '../../db/seed.ts';
import { getProductionProgress } from '../../lib/domain.ts';
import {
  calculateWeightedEditorialScore,
  DEFAULT_GRADE_THRESHOLDS,
  EDITORIAL_ASPECT_WEIGHTS,
  getGradeDecisionMeta,
  sanitizeGradeThresholds,
  suggestGradeFromScore,
  validateGradeThresholds,
  validateImprintTransferRequest,
  validateStatusTransition,
  type EditorialGrade,
  type EditorialNoteVisibility,
  type EditorialRecommendation,
  type EditorialWorkflowStatus,
  type GradeThresholds,
  type ImprintCode,
} from '../../lib/editorialDomain.ts';

const THRESHOLDS_SETTINGS_KEY = 'editorial_grade_thresholds';

export interface EditorialActor {
  id: number;
  name: string;
  role: string;
}

function makeCode(prefix: string): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${year}-${suffix}`;
}

function toAssetSummary(asset: typeof fileAssets.$inferSelect | undefined) {
  if (!asset || asset.deletedAt) return null;
  return {
    id: asset.id,
    originalName: asset.originalName,
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
    entityType: asset.entityType,
    createdAt: asset.createdAt,
    url: `/api/files/${asset.id}/content`,
  };
}

export async function getEditorialGradeThresholds(): Promise<GradeThresholds> {
  await ensureSeeded();
  const [row] = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, THRESHOLDS_SETTINGS_KEY))
    .limit(1);
  return sanitizeGradeThresholds(row?.value as Partial<GradeThresholds> | undefined);
}

export async function updateEditorialGradeThresholds(
  actor: EditorialActor,
  thresholds: GradeThresholds,
): Promise<GradeThresholds> {
  const check = validateGradeThresholds(thresholds);
  if (!check.valid) {
    throw Object.assign(new Error(check.error || 'Ambang batas grade tidak valid.'), {
      status: 400,
    });
  }
  const normalized: GradeThresholds = {
    minA: Math.round(thresholds.minA),
    minB: Math.round(thresholds.minB),
    minC: Math.round(thresholds.minC),
  };

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.key, THRESHOLDS_SETTINGS_KEY))
      .limit(1);
    const previous = sanitizeGradeThresholds(
      existing?.value as Partial<GradeThresholds> | undefined,
    );

    if (existing) {
      await tx
        .update(siteSettings)
        .set({ value: normalized as any, updatedAt: new Date() })
        .where(eq(siteSettings.key, THRESHOLDS_SETTINGS_KEY));
    } else {
      await tx.insert(siteSettings).values({
        key: THRESHOLDS_SETTINGS_KEY,
        value: normalized as any,
      });
    }

    await tx.insert(editorialAuditLogs).values({
      manuscriptId: null,
      actorUserId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'GRADE_THRESHOLDS_UPDATED',
      reason: `Ambang batas grade diperbarui: A >= ${normalized.minA}, B >= ${normalized.minB}, C >= ${normalized.minC}.`,
      metadata: { previous, next: normalized },
    });

    return normalized;
  });
}

async function hydrateManuscripts(
  rows: Array<{
    manuscript: typeof manuscripts.$inferSelect;
    authorName: string;
    authorEmail: string;
  }>,
  viewerRole: string,
) {
  if (rows.length === 0) return [];
  const msIds = rows.map((r) => r.manuscript.id);
  const canViewAdminNotes = viewerRole === 'ADMIN';

  const [
    versionRows,
    reviewRows,
    noteRows,
    decisionRows,
    transferRows,
    auditRows,
    historyRows,
    userRows,
  ] = await Promise.all([
    db
      .select()
      .from(manuscriptVersions)
      .where(inArray(manuscriptVersions.manuscriptId, msIds))
      .orderBy(desc(manuscriptVersions.versionNumber)),
    db
      .select({
        review: editorialReviews,
        reviewerName: users.name,
        reviewerRole: users.role,
      })
      .from(editorialReviews)
      .innerJoin(users, eq(editorialReviews.reviewerUserId, users.id))
      .where(inArray(editorialReviews.manuscriptId, msIds))
      .orderBy(desc(editorialReviews.createdAt)),
    db
      .select({
        note: editorialNotes,
        authorName: users.name,
        authorRole: users.role,
      })
      .from(editorialNotes)
      .innerJoin(users, eq(editorialNotes.authorUserId, users.id))
      .where(inArray(editorialNotes.manuscriptId, msIds))
      .orderBy(desc(editorialNotes.createdAt)),
    db
      .select({
        decision: editorialDecisions,
        deciderName: users.name,
      })
      .from(editorialDecisions)
      .innerJoin(users, eq(editorialDecisions.decidedByUserId, users.id))
      .where(inArray(editorialDecisions.manuscriptId, msIds))
      .orderBy(desc(editorialDecisions.decidedAt)),
    db
      .select()
      .from(imprintTransfers)
      .where(inArray(imprintTransfers.manuscriptId, msIds))
      .orderBy(desc(imprintTransfers.createdAt)),
    db
      .select()
      .from(editorialAuditLogs)
      .where(inArray(editorialAuditLogs.manuscriptId, msIds))
      .orderBy(desc(editorialAuditLogs.createdAt)),
    db
      .select()
      .from(manuscriptStatusHistory)
      .where(inArray(manuscriptStatusHistory.manuscriptId, msIds))
      .orderBy(desc(manuscriptStatusHistory.createdAt)),
    db.select({ id: users.id, name: users.name }).from(users),
  ]);

  const userNameMap = new Map(userRows.map((u) => [u.id, u.name]));

  const assetIds = new Set<number>();
  for (const r of rows) {
    if (r.manuscript.proposalAssetId) assetIds.add(r.manuscript.proposalAssetId);
    if (r.manuscript.manuscriptAssetId) assetIds.add(r.manuscript.manuscriptAssetId);
    if (r.manuscript.referenceAssetId) assetIds.add(r.manuscript.referenceAssetId);
  }
  for (const v of versionRows) {
    if (v.fileAssetId) assetIds.add(v.fileAssetId);
  }

  const assetRows =
    assetIds.size > 0
      ? await db
          .select()
          .from(fileAssets)
          .where(
            and(
              inArray(fileAssets.id, Array.from(assetIds)),
              isNull(fileAssets.deletedAt),
            ),
          )
      : [];
  const assetMap = new Map(assetRows.map((a) => [a.id, a]));

  return rows.map((r) => {
    const ms = r.manuscript;
    const versions = versionRows
      .filter((v) => v.manuscriptId === ms.id)
      .map((v) => ({
        ...v,
        file: v.fileAssetId ? toAssetSummary(assetMap.get(v.fileAssetId)) : null,
      }));
    const reviews = reviewRows
      .filter((rev) => rev.review.manuscriptId === ms.id)
      .map((rev) => ({
        ...rev.review,
        reviewerName: rev.reviewerName,
        reviewerRole: rev.reviewerRole,
      }));
    const notes = noteRows
      .filter((n) => n.note.manuscriptId === ms.id)
      .filter((n) => canViewAdminNotes || n.note.visibility !== 'ADMIN_ONLY')
      .map((n) => ({
        ...n.note,
        authorName: n.authorName,
        authorRole: n.authorRole,
      }));
    const decisions = decisionRows
      .filter((d) => d.decision.manuscriptId === ms.id)
      .map((d) => ({ ...d.decision, deciderName: d.deciderName }));
    const transfers = transferRows
      .filter((t) => t.manuscriptId === ms.id)
      .map((t) => ({
        ...t,
        requestedByName: userNameMap.get(t.requestedByUserId) ?? 'Editor',
        approvedByName: t.approvedByUserId
          ? userNameMap.get(t.approvedByUserId) ?? 'Administrator'
          : null,
      }));
    const auditLogs = auditRows.filter((a) => a.manuscriptId === ms.id);
    const statusHistory = historyRows.filter((h) => h.manuscriptId === ms.id);

    return {
      ...ms,
      adminNotes: canViewAdminNotes ? ms.adminNotes : null,
      authorName: r.authorName,
      authorEmail: r.authorEmail,
      proposalFile: ms.proposalAssetId
        ? toAssetSummary(assetMap.get(ms.proposalAssetId))
        : null,
      manuscriptFile: ms.manuscriptAssetId
        ? toAssetSummary(assetMap.get(ms.manuscriptAssetId))
        : null,
      referenceFile: ms.referenceAssetId
        ? toAssetSummary(assetMap.get(ms.referenceAssetId))
        : null,
      versions,
      reviews,
      notes,
      decisions,
      imprintTransfers: transfers,
      auditLogs,
      statusHistory,
    };
  });
}

export async function listEditorialManuscripts(viewerRole: string) {
  await ensureSeeded();
  const [thresholds, rows] = await Promise.all([
    getEditorialGradeThresholds(),
    db
      .select({
        manuscript: manuscripts,
        authorName: users.name,
        authorEmail: users.email,
      })
      .from(manuscripts)
      .innerJoin(users, eq(manuscripts.authorUserId, users.id))
      .where(isNull(manuscripts.deletedAt))
      .orderBy(desc(manuscripts.updatedAt)),
  ]);

  const hydrated = await hydrateManuscripts(rows, viewerRole);
  return {
    thresholds,
    weights: EDITORIAL_ASPECT_WEIGHTS,
    manuscripts: hydrated,
  };
}

export async function getEditorialManuscriptDetail(
  manuscriptId: number,
  viewerRole: string,
) {
  await ensureSeeded();
  const [thresholds, rows] = await Promise.all([
    getEditorialGradeThresholds(),
    db
      .select({
        manuscript: manuscripts,
        authorName: users.name,
        authorEmail: users.email,
      })
      .from(manuscripts)
      .innerJoin(users, eq(manuscripts.authorUserId, users.id))
      .where(and(eq(manuscripts.id, manuscriptId), isNull(manuscripts.deletedAt)))
      .limit(1),
  ]);

  if (rows.length === 0) return null;
  const [detail] = await hydrateManuscripts(rows, viewerRole);
  return {
    thresholds,
    weights: EDITORIAL_ASPECT_WEIGHTS,
    manuscript: detail,
  };
}

export async function transitionManuscriptStatus(
  actor: EditorialActor,
  manuscriptId: number,
  input: { toStatus: EditorialWorkflowStatus; reason: string; notifyAuthor?: boolean },
) {
  const [ms] = await db
    .select()
    .from(manuscripts)
    .where(and(eq(manuscripts.id, manuscriptId), isNull(manuscripts.deletedAt)))
    .limit(1);
  if (!ms) {
    throw Object.assign(new Error('Naskah tidak ditemukan.'), { status: 404 });
  }

  const check = validateStatusTransition(ms.status, input.toStatus);
  if (!check.allowed) {
    throw Object.assign(new Error(check.error || 'Transisi status ditolak.'), {
      status: 400,
    });
  }

  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(manuscripts)
      .set({
        status: input.toStatus,
        updatedAt: new Date(),
      })
      .where(eq(manuscripts.id, manuscriptId))
      .returning();

    await tx
      .update(submissions)
      .set({ currentStage: input.toStatus, updatedAt: new Date() })
      .where(eq(submissions.manuscriptId, manuscriptId));

    await tx.insert(manuscriptStatusHistory).values({
      manuscriptId,
      fromStatus: ms.status,
      toStatus: input.toStatus,
      actorUserId: actor.id,
      actorLabel: `${actor.name} (${actor.role})`,
      note: input.reason.trim(),
    });

    await tx.insert(editorialAuditLogs).values({
      manuscriptId,
      actorUserId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'STATUS_CHANGE',
      previousStatus: ms.status,
      newStatus: input.toStatus,
      previousGrade: ms.grade,
      newGrade: ms.grade,
      previousScore: ms.editorialScore,
      newScore: ms.editorialScore,
      reason: input.reason.trim(),
    });

    if (input.notifyAuthor) {
      await tx.insert(notifications).values({
        userId: ms.authorUserId,
        title: `Pembaruan Status Naskah ${ms.code}`,
        message: `Status naskah "${ms.title}" diperbarui menjadi ${input.toStatus}.`,
        linkPath: '/portal/penulis?tab=history',
      });
    }

    return updated;
  });
}

export async function addFiveAspectEditorialReview(
  actor: EditorialActor,
  manuscriptId: number,
  input: {
    substanceScore: number;
    structureScore: number;
    originalityScore: number;
    marketScore: number;
    readinessScore: number;
    recommendation: EditorialRecommendation;
    reviewNotes: string;
    shareNoteWithAuthor?: boolean;
  },
) {
  const [ms] = await db
    .select()
    .from(manuscripts)
    .where(and(eq(manuscripts.id, manuscriptId), isNull(manuscripts.deletedAt)))
    .limit(1);
  if (!ms) {
    throw Object.assign(new Error('Naskah tidak ditemukan.'), { status: 404 });
  }

  const thresholds = await getEditorialGradeThresholds();
  const weightedScore = calculateWeightedEditorialScore({
    substance: input.substanceScore,
    structure: input.structureScore,
    originality: input.originalityScore,
    market: input.marketScore,
    readiness: input.readinessScore,
  });
  const roundedScore = Math.round(weightedScore);
  const suggestedGrade = suggestGradeFromScore(weightedScore, thresholds);
  const shouldMoveToReview =
    ms.status === 'SUBMITTED' ||
    ms.status === 'INITIAL_SCREENING' ||
    ms.status === 'RESUBMITTED';
  const nextStatus = shouldMoveToReview ? 'UNDER_REVIEW' : ms.status;

  return db.transaction(async (tx) => {
    const [review] = await tx
      .insert(editorialReviews)
      .values({
        manuscriptId,
        reviewerUserId: actor.id,
        substanceScore: Math.round(input.substanceScore),
        structureScore: Math.round(input.structureScore),
        originalityScore: Math.round(input.originalityScore),
        marketScore: Math.round(input.marketScore),
        readinessScore: Math.round(input.readinessScore),
        overallScore: roundedScore,
        weightedScoreDecimal: weightedScore.toFixed(1),
        recommendation: input.recommendation,
        reviewCycle: ms.reviewCycle || 1,
        weightsSnapshot: EDITORIAL_ASPECT_WEIGHTS,
        reviewNotes: input.reviewNotes.trim(),
      })
      .returning();

    await tx
      .update(manuscripts)
      .set({
        editorialScore: roundedScore,
        latestRecommendation: input.recommendation,
        status: nextStatus,
        updatedAt: new Date(),
      })
      .where(eq(manuscripts.id, manuscriptId));

    // Store internal editor review note separately from author-facing notes
    await tx.insert(editorialNotes).values({
      manuscriptId,
      authorUserId: actor.id,
      visibility: 'INTERNAL_EDITOR',
      content: `[Review Siklus #${ms.reviewCycle || 1} · Skor ${weightedScore.toFixed(1)} · Rekomendasi ${input.recommendation}] ${input.reviewNotes.trim()}`,
      reviewCycle: ms.reviewCycle || 1,
    });

    if (input.shareNoteWithAuthor) {
      await tx.insert(editorialNotes).values({
        manuscriptId,
        authorUserId: actor.id,
        visibility: 'AUTHOR_FACING',
        content: input.reviewNotes.trim(),
        reviewCycle: ms.reviewCycle || 1,
      });
      await tx
        .update(manuscripts)
        .set({ publicEditorNotes: input.reviewNotes.trim() })
        .where(eq(manuscripts.id, manuscriptId));
    }

    if (shouldMoveToReview) {
      await tx
        .update(submissions)
        .set({ currentStage: 'UNDER_REVIEW', updatedAt: new Date() })
        .where(eq(submissions.manuscriptId, manuscriptId));
      await tx.insert(manuscriptStatusHistory).values({
        manuscriptId,
        fromStatus: ms.status,
        toStatus: 'UNDER_REVIEW',
        actorUserId: actor.id,
        actorLabel: `${actor.name} (${actor.role})`,
        note: `Review 5 aspek siklus #${ms.reviewCycle || 1} dimulai oleh dewan editorial.`,
      });
    }

    await tx.insert(editorialAuditLogs).values({
      manuscriptId,
      actorUserId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'REVIEW_SUBMITTED',
      previousStatus: ms.status,
      newStatus: nextStatus,
      previousGrade: ms.grade,
      newGrade: ms.grade,
      previousScore: ms.editorialScore,
      newScore: roundedScore,
      reason: `Penilaian 5 aspek siklus #${ms.reviewCycle || 1} (nilai ${weightedScore.toFixed(1)}, rekomendasi ${input.recommendation}, saran grade ${suggestedGrade}).`,
      metadata: {
        weightedScore,
        suggestedGrade,
        recommendation: input.recommendation,
        scores: {
          substance: input.substanceScore,
          structure: input.structureScore,
          originality: input.originalityScore,
          market: input.marketScore,
          readiness: input.readinessScore,
        },
      },
    });

    return {
      review,
      weightedScore,
      suggestedGrade,
      thresholds,
    };
  });
}

export async function addEditorialNote(
  actor: EditorialActor,
  manuscriptId: number,
  input: {
    visibility: EditorialNoteVisibility;
    content: string;
  },
) {
  if (input.visibility === 'ADMIN_ONLY' && actor.role !== 'ADMIN') {
    throw Object.assign(
      new Error('Hanya administrator yang dapat menulis catatan khusus administrator.'),
      { status: 403 },
    );
  }

  const [ms] = await db
    .select()
    .from(manuscripts)
    .where(and(eq(manuscripts.id, manuscriptId), isNull(manuscripts.deletedAt)))
    .limit(1);
  if (!ms) {
    throw Object.assign(new Error('Naskah tidak ditemukan.'), { status: 404 });
  }

  return db.transaction(async (tx) => {
    const [note] = await tx
      .insert(editorialNotes)
      .values({
        manuscriptId,
        authorUserId: actor.id,
        visibility: input.visibility,
        content: input.content.trim(),
        reviewCycle: ms.reviewCycle || 1,
      })
      .returning();

    if (input.visibility === 'AUTHOR_FACING') {
      await tx
        .update(manuscripts)
        .set({
          publicEditorNotes: input.content.trim(),
          updatedAt: new Date(),
        })
        .where(eq(manuscripts.id, manuscriptId));

      await tx.insert(notifications).values({
        userId: ms.authorUserId,
        title: `Catatan Editor untuk ${ms.code}`,
        message: `Editor meninggalkan catatan baru pada naskah "${ms.title}".`,
        linkPath: '/portal/penulis?tab=history',
      });
    } else if (input.visibility === 'ADMIN_ONLY') {
      await tx
        .update(manuscripts)
        .set({
          adminNotes: input.content.trim(),
          updatedAt: new Date(),
        })
        .where(eq(manuscripts.id, manuscriptId));
    }

    await tx.insert(editorialAuditLogs).values({
      manuscriptId,
      actorUserId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'NOTE_ADDED',
      previousStatus: ms.status,
      newStatus: ms.status,
      reason: `Catatan baru ditambahkan dengan visibilitas ${input.visibility}.`,
      metadata: { visibility: input.visibility, noteId: note.id },
    });

    return note;
  });
}

export async function makeEditorialDecision(
  actor: EditorialActor,
  manuscriptId: number,
  input: {
    grade: EditorialGrade;
    finalScore: number;
    decisionReason: string;
    overrideReason?: string | null;
    authorFacingNote?: string | null;
    internalNote?: string | null;
    startContractProcess?: boolean;
  },
) {
  const [ms] = await db
    .select()
    .from(manuscripts)
    .where(and(eq(manuscripts.id, manuscriptId), isNull(manuscripts.deletedAt)))
    .limit(1);
  if (!ms) {
    throw Object.assign(new Error('Naskah tidak ditemukan.'), { status: 404 });
  }

  const thresholds = await getEditorialGradeThresholds();
  const suggestedGrade = suggestGradeFromScore(input.finalScore, thresholds);
  const isOverride = suggestedGrade !== input.grade;
  if (isOverride && (!input.overrideReason || input.overrideReason.trim().length < 8)) {
    throw Object.assign(
      new Error(
        `Grade ${input.grade} berbeda dari saran otomatis (Grade ${suggestedGrade}). Alasan penyesuaian keputusan wajib diisi (min. 8 karakter).`,
      ),
      { status: 400 },
    );
  }

  const decisionMeta = getGradeDecisionMeta(input.grade);
  const targetStatus =
    input.grade === 'A' && input.startContractProcess
      ? 'CONTRACT_PROCESS'
      : decisionMeta.targetStatus;

  return db.transaction(async (tx) => {
    const [updatedMs] = await tx
      .update(manuscripts)
      .set({
        grade: input.grade,
        editorialScore: Math.round(input.finalScore),
        status: targetStatus,
        // Never leak internal rationale into publicEditorNotes
        publicEditorNotes:
          input.authorFacingNote?.trim() || ms.publicEditorNotes || null,
        authorConsentStatus: decisionMeta.authorConsentStatus,
        evaluatedByUserId: actor.id,
        evaluatedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(manuscripts.id, manuscriptId))
      .returning();

    const [decision] = await tx
      .insert(editorialDecisions)
      .values({
        manuscriptId,
        decidedByUserId: actor.id,
        grade: input.grade,
        suggestedGrade,
        finalScore: Math.round(input.finalScore),
        previousStatus: ms.status,
        newStatus: targetStatus,
        previousGrade: ms.grade,
        decisionReason: input.decisionReason.trim(),
        overrideReason: isOverride ? input.overrideReason!.trim() : null,
        reviewCycle: ms.reviewCycle || 1,
        decisionSummary: input.authorFacingNote?.trim() || input.decisionReason.trim(),
        // CRITICAL: Grade B requires explicit separate author consent; never auto-convert!
        requiresAuthorConsent: input.grade === 'B',
        authorConsentStatus: decisionMeta.authorConsentStatus,
      })
      .returning();

    if (input.authorFacingNote?.trim()) {
      await tx.insert(editorialNotes).values({
        manuscriptId,
        authorUserId: actor.id,
        visibility: 'AUTHOR_FACING',
        content: input.authorFacingNote.trim(),
        reviewCycle: ms.reviewCycle || 1,
      });
    }

    if (input.internalNote?.trim()) {
      await tx.insert(editorialNotes).values({
        manuscriptId,
        authorUserId: actor.id,
        visibility: 'INTERNAL_EDITOR',
        content: input.internalNote.trim(),
        reviewCycle: ms.reviewCycle || 1,
      });
    }

    await tx
      .update(submissions)
      .set({ currentStage: targetStatus, updatedAt: new Date() })
      .where(eq(submissions.manuscriptId, manuscriptId));

    await tx.insert(manuscriptStatusHistory).values({
      manuscriptId,
      fromStatus: ms.status,
      toStatus: targetStatus,
      actorUserId: actor.id,
      actorLabel: `${actor.name} (${actor.role})`,
      note:
        input.authorFacingNote?.trim() ||
        `Keputusan kurasi Grade ${input.grade} telah ditetapkan.`,
    });

    const auditAction =
      input.grade === 'C'
        ? 'REVISION_REQUESTED'
        : ms.grade
          ? 'DECISION_UPDATED'
          : 'DECISION_MADE';

    await tx.insert(editorialAuditLogs).values({
      manuscriptId,
      actorUserId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: auditAction,
      previousStatus: ms.status,
      newStatus: targetStatus,
      previousGrade: ms.grade,
      newGrade: input.grade,
      previousScore: ms.editorialScore,
      newScore: Math.round(input.finalScore),
      reason: isOverride
        ? `${input.decisionReason.trim()} | Penyesuaian dari saran Grade ${suggestedGrade}: ${input.overrideReason!.trim()}`
        : input.decisionReason.trim(),
      metadata: {
        suggestedGrade,
        isOverride,
        reviewCycle: ms.reviewCycle || 1,
        autoCreatedKaryaOrder: false,
      },
    });

    // Only Grade A with explicit contract toggle creates Pustaka contract/production
    if (input.grade === 'A' && input.startContractProcess) {
      await tx.insert(contracts).values({
        code: makeCode('CTR'),
        type: 'PUSTAKA_PUBLISHING',
        userId: ms.authorUserId,
        manuscriptId: ms.id,
        title: `Kontrak Penerbitan Limena Pustaka: ${ms.title}`,
        termsSummary:
          'Penawaran penerbitan penuh Limena Pustaka berdasarkan kelulusan kurasi Grade A dengan royalti 15%.',
        publishingOfferSummary:
          'Editing, tata letak, desain sampul, ISBN, dan distribusi katalog Limena Pustaka.',
        royaltyPct: 15,
        approvalStatus: 'PENDING',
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
        notes: 'Lolos kurasi Grade A Limena Pustaka. Masuk tahap penyuntingan awal.',
      });
    }

    const notifMessage =
      input.grade === 'A'
        ? `Selamat! Naskah "${ms.title}" lulus kurasi Grade A untuk Limena Pustaka.`
        : input.grade === 'B'
          ? `Naskah "${ms.title}" memperoleh Grade B. Anda dapat meninjau penawaran opsional Limena Karya di Portal Penulis (memerlukan persetujuan terpisah).`
          : input.grade === 'C'
            ? `Naskah "${ms.title}" memerlukan revisi sebelum dapat dinilai ulang.`
            : `Naskah "${ms.title}" belum memenuhi kriteria kurasi saat ini.`;

    await tx.insert(notifications).values({
      userId: ms.authorUserId,
      title: `Keputusan Kurasi ${ms.code}: Grade ${input.grade}`,
      message: notifMessage,
      linkPath:
        input.grade === 'C'
          ? '/portal/penulis?tab=revisions'
          : '/portal/penulis?tab=history',
    });

    return {
      manuscript: updatedMs,
      decision,
      suggestedGrade,
      thresholds,
    };
  });
}

export async function requestImprintTransfer(
  actor: EditorialActor,
  manuscriptId: number,
  input: {
    toImprint: ImprintCode;
    reason: string;
    documentationNote: string;
  },
) {
  const [ms] = await db
    .select()
    .from(manuscripts)
    .where(and(eq(manuscripts.id, manuscriptId), isNull(manuscripts.deletedAt)))
    .limit(1);
  if (!ms) {
    throw Object.assign(new Error('Naskah tidak ditemukan.'), { status: 404 });
  }

  const fromImprint = (ms.currentImprint || 'PUSTAKA') as ImprintCode;
  const check = validateImprintTransferRequest({
    fromImprint,
    toImprint: input.toImprint,
    reason: input.reason,
    documentationNote: input.documentationNote,
  });
  if (!check.valid) {
    throw Object.assign(new Error(check.error || 'Permintaan perpindahan imprint tidak valid.'), {
      status: 400,
    });
  }

  return db.transaction(async (tx) => {
    const [transfer] = await tx
      .insert(imprintTransfers)
      .values({
        manuscriptId,
        fromImprint,
        toImprint: input.toImprint,
        reason: input.reason.trim(),
        documentationNote: input.documentationNote.trim(),
        status: 'PENDING_APPROVAL',
        requestedByUserId: actor.id,
      })
      .returning();

    await tx.insert(editorialAuditLogs).values({
      manuscriptId,
      actorUserId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'IMPRINT_TRANSFER_REQUESTED',
      previousStatus: ms.status,
      newStatus: ms.status,
      reason: `Permintaan perpindahan imprint ${fromImprint} → ${input.toImprint}: ${input.reason.trim()}`,
      metadata: {
        transferId: transfer.id,
        documentationNote: input.documentationNote.trim(),
      },
    });

    return transfer;
  });
}

export async function decideImprintTransfer(
  actor: EditorialActor,
  transferId: string,
  input: {
    decision: 'APPROVED' | 'REJECTED';
    decisionNote: string;
  },
) {
  if ((input.decisionNote || '').trim().length < 10) {
    throw Object.assign(
      new Error('Dokumentasi tertulis keputusan perpindahan imprint minimal 10 karakter.'),
      { status: 400 },
    );
  }

  const [transfer] = await db
    .select()
    .from(imprintTransfers)
    .where(eq(imprintTransfers.id, transferId))
    .limit(1);
  if (!transfer) {
    throw Object.assign(new Error('Permintaan perpindahan imprint tidak ditemukan.'), {
      status: 404,
    });
  }
  if (transfer.status !== 'PENDING_APPROVAL') {
    throw Object.assign(new Error('Permintaan perpindahan imprint ini sudah diputuskan.'), {
      status: 400,
    });
  }

  const [ms] = await db
    .select()
    .from(manuscripts)
    .where(eq(manuscripts.id, transfer.manuscriptId))
    .limit(1);
  if (!ms) {
    throw Object.assign(new Error('Naskah terkait tidak ditemukan.'), { status: 404 });
  }

  return db.transaction(async (tx) => {
    const [updatedTransfer] = await tx
      .update(imprintTransfers)
      .set({
        status: input.decision,
        approvedByUserId: actor.id,
        decisionNote: input.decisionNote.trim(),
        approvedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(imprintTransfers.id, transferId))
      .returning();

    if (input.decision === 'APPROVED') {
      await tx
        .update(manuscripts)
        .set({
          currentImprint: transfer.toImprint,
          updatedAt: new Date(),
        })
        .where(eq(manuscripts.id, transfer.manuscriptId));

      await tx
        .update(submissions)
        .set({
          imprintCode: transfer.toImprint,
          updatedAt: new Date(),
        })
        .where(eq(submissions.manuscriptId, transfer.manuscriptId));
    }

    await tx.insert(editorialAuditLogs).values({
      manuscriptId: transfer.manuscriptId,
      actorUserId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action:
        input.decision === 'APPROVED'
          ? 'IMPRINT_TRANSFER_APPROVED'
          : 'IMPRINT_TRANSFER_REJECTED',
      previousStatus: ms.status,
      newStatus: ms.status,
      reason: `${input.decision === 'APPROVED' ? 'Menyetujui' : 'Menolak'} perpindahan imprint ${transfer.fromImprint} → ${transfer.toImprint}: ${input.decisionNote.trim()}`,
      metadata: {
        transferId: transfer.id,
        fromImprint: transfer.fromImprint,
        toImprint: transfer.toImprint,
      },
    });

    return updatedTransfer;
  });
}

export async function listGlobalEditorialAuditLogs(limit = 60) {
  await ensureSeeded();
  return db
    .select({
      log: editorialAuditLogs,
      manuscriptCode: manuscripts.code,
      manuscriptTitle: manuscripts.title,
    })
    .from(editorialAuditLogs)
    .leftJoin(manuscripts, eq(editorialAuditLogs.manuscriptId, manuscripts.id))
    .orderBy(desc(editorialAuditLogs.createdAt))
    .limit(Math.min(200, Math.max(1, limit)));
}

export async function getDefaultThresholdsSnapshot(): Promise<GradeThresholds> {
  return DEFAULT_GRADE_THRESHOLDS;
}
