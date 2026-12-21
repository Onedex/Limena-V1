import crypto from 'node:crypto';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  authorProfiles,
  books,
  categories,
  contracts,
  editorialAuditLogs,
  editorialNotes,
  fileAssets,
  manuscripts,
  manuscriptStatusHistory,
  manuscriptVersions,
  notifications,
  productionJobs,
  productionProofs,
  royaltyLedger,
  royaltyStatements,
  serviceRequests,
  servicesCatalog,
  submissions,
  users,
  writerAssignments,
  writerProfiles,
} from '../../db/schema.ts';
import {
  buildDefaultMilestones,
  calculateNetRoyalty,
  computeAuthorDashboardMetrics,
  isSafeHttpUrl,
  type AuthorSocialLinks,
} from '../../lib/authorPortalDomain.ts';
import {
  canResubmitKaryaToPustaka,
  filterNotesForAuthor,
} from '../../lib/editorialDomain.ts';
import { resolveGradeBConsent } from '../../lib/domain.ts';
import { ensureSeeded } from '../../db/seed.ts';
import { ensureAuthorPortalSeeded } from '../../db/seedAuthorPortal.ts';

function makeCode(prefix: string): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${year}-${suffix}`;
}

function slugifyPenName(name: string, userId: number): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60);
  return `${base || 'penulis'}-${userId}`;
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

export async function getAuthorDashboard(userId: number) {
  await ensureSeeded();
  await ensureAuthorPortalSeeded();

  const [msRows, prodRows, bookRows, notifRows, assignmentRows] = await Promise.all([
    db
      .select({
        id: manuscripts.id,
        code: manuscripts.code,
        title: manuscripts.title,
        subtitle: manuscripts.subtitle,
        genre: manuscripts.genre,
        status: manuscripts.status,
        grade: manuscripts.grade,
        createdAt: manuscripts.createdAt,
        updatedAt: manuscripts.updatedAt,
      })
      .from(manuscripts)
      .where(
        and(eq(manuscripts.authorUserId, userId), isNull(manuscripts.deletedAt)),
      )
      .orderBy(desc(manuscripts.updatedAt)),
    db
      .select({
        id: productionJobs.id,
        stage: productionJobs.stage,
        publicationStatus: productionJobs.publicationStatus,
      })
      .from(productionJobs)
      .where(
        and(
          eq(productionJobs.ownerUserId, userId),
          isNull(productionJobs.deletedAt),
        ),
      ),
    db
      .select({ id: books.id })
      .from(books)
      .where(
        and(
          eq(books.authorUserId, userId),
          eq(books.isPublished, true),
          isNull(books.deletedAt),
        ),
      ),
    db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(10),
    db
      .select()
      .from(writerAssignments)
      .where(eq(writerAssignments.writerUserId, userId))
      .orderBy(desc(writerAssignments.updatedAt)),
  ]);

  const metrics = computeAuthorDashboardMetrics({
    manuscriptStatuses: msRows.map((m) => m.status),
    productionStages: prodRows.map((p) => p.stage),
    publishedBooksCount: bookRows.length,
  });

  const activeAssignments = assignmentRows.filter((a) =>
    ['ASSIGNED', 'IN_PROGRESS', 'SUBMITTED', 'REVISION_REQUESTED'].includes(a.status),
  );
  const completedAssignments = assignmentRows.filter((a) =>
    ['APPROVED', 'COMPLETED'].includes(a.status),
  );
  const sortedDeadlines = activeAssignments
    .map((a) => a.deadline)
    .filter((d): d is string => Boolean(d))
    .sort();
  const totalHonorariumIdr = assignmentRows.reduce(
    (sum, a) => sum + Number(a.honorariumIdr || 0) + Number(a.commissionAmountIdr || 0),
    0,
  );
  const paidHonorariumIdr = assignmentRows
    .filter((a) => a.honorariumStatus === 'PAID')
    .reduce(
      (sum, a) => sum + Number(a.honorariumIdr || 0) + Number(a.commissionAmountIdr || 0),
      0,
    );

  const unreadCount = notifRows.filter((n) => !n.isRead).length;

  return {
    metrics,
    assignmentMetrics: {
      totalAssignments: assignmentRows.length,
      activeAssignments: activeAssignments.length,
      completedAssignments: completedAssignments.length,
      nearestDeadline: sortedDeadlines[0] ?? null,
      totalHonorariumIdr,
      paidHonorariumIdr,
      pendingHonorariumIdr: Math.max(0, totalHonorariumIdr - paidHonorariumIdr),
    },
    recentAssignments: assignmentRows.slice(0, 4),
    recentSubmissions: msRows.slice(0, 5),
    notifications: notifRows,
    unreadCount,
  };
}

export async function markAuthorNotificationRead(
  userId: number,
  notificationId: string,
) {
  const [updated] = await db
    .update(notifications)
    .set({ isRead: true })
    .where(
      and(eq(notifications.id, notificationId), eq(notifications.userId, userId)),
    )
    .returning();
  return updated ?? null;
}

export async function markAllAuthorNotificationsRead(userId: number) {
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
  return { ok: true };
}

export async function getAuthorProfile(userId: number) {
  await ensureSeeded();
  const [userRow] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      phone: users.phone,
      bio: users.bio,
      role: users.role,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!userRow) return null;

  const [[profile], [writerProf]] = await Promise.all([
    db
      .select()
      .from(authorProfiles)
      .where(
        and(eq(authorProfiles.userId, userId), isNull(authorProfiles.deletedAt)),
      )
      .limit(1),
    db
      .select()
      .from(writerProfiles)
      .where(eq(writerProfiles.userId, userId))
      .limit(1),
  ]);

  return {
    fullName: profile?.penName || writerProf?.penName || userRow.name,
    email: userRow.email,
    phone: profile?.phone || userRow.phone || '',
    avatarUrl: profile?.avatarUrl || '',
    avatarAssetId: profile?.avatarAssetId ?? null,
    biography: profile?.biography || writerProf?.biography || userRow.bio || '',
    expertise: profile?.expertise || writerProf?.expertise || '',
    genreFocus: writerProf?.genreFocus || '',
    affiliation: profile?.affiliation || writerProf?.affiliation || '',
    education: profile?.education || writerProf?.education || '',
    occupation: profile?.occupation || writerProf?.occupation || '',
    writingExperience:
      profile?.writingExperience || writerProf?.writingExperience || '',
    cooperationStatus: writerProf?.cooperationStatus || 'ACTIVE',
    socialLinks: (profile?.socialLinks ?? {}) as AuthorSocialLinks,
  };
}

export async function updateAuthorProfile(
  userId: number,
  input: {
    fullName: string;
    phone?: string | null;
    avatarUrl?: string | null;
    avatarAssetId?: number | null;
    biography?: string | null;
    expertise?: string | null;
    genreFocus?: string | null;
    affiliation?: string | null;
    education?: string | null;
    occupation?: string | null;
    writingExperience?: string | null;
    socialLinks?: AuthorSocialLinks | null;
  },
) {
  // Validate URL safety
  if (input.avatarUrl && !isSafeHttpUrl(input.avatarUrl) && !input.avatarUrl.startsWith('/api/files/')) {
    throw new Error('URL foto profil tidak valid.');
  }
  const cleanSocial: AuthorSocialLinks = {};
  if (input.socialLinks) {
    for (const key of [
      'website',
      'instagram',
      'linkedin',
      'x',
      'goodreads',
    ] as const) {
      const val = input.socialLinks[key]?.trim();
      if (val) {
        if (!isSafeHttpUrl(val)) {
          throw new Error(`Tautan ${key} harus diawali http:// atau https://.`);
        }
        cleanSocial[key] = val;
      }
    }
  }

  // Verify avatarAssetId belongs to caller if provided
  let resolvedAvatarUrl = input.avatarUrl?.trim() || null;
  let resolvedAvatarAssetId: number | null = null;
  if (input.avatarAssetId) {
    const [asset] = await db
      .select()
      .from(fileAssets)
      .where(
        and(
          eq(fileAssets.id, input.avatarAssetId),
          eq(fileAssets.uploadedByUserId, userId),
          isNull(fileAssets.deletedAt),
        ),
      )
      .limit(1);
    if (!asset) {
      throw new Error('Berkas foto profil tidak ditemukan atau bukan milik akun Anda.');
    }
    resolvedAvatarAssetId = asset.id;
    resolvedAvatarUrl = `/api/files/${asset.id}/content`;
  }

  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({
        name: input.fullName,
        phone: input.phone?.trim() || null,
        bio: input.biography?.trim() || null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));

    const [existing] = await tx
      .select()
      .from(authorProfiles)
      .where(eq(authorProfiles.userId, userId))
      .limit(1);

    if (existing) {
      await tx
        .update(authorProfiles)
        .set({
          penName: input.fullName,
          phone: input.phone?.trim() || null,
          biography: input.biography?.trim() || null,
          expertise: input.expertise?.trim() || null,
          affiliation: input.affiliation?.trim() || null,
          education: input.education?.trim() || null,
          occupation: input.occupation?.trim() || null,
          writingExperience: input.writingExperience?.trim() || null,
          socialLinks: cleanSocial,
          avatarUrl: resolvedAvatarUrl ?? existing.avatarUrl,
          avatarAssetId: resolvedAvatarAssetId ?? existing.avatarAssetId,
          updatedAt: new Date(),
        })
        .where(eq(authorProfiles.id, existing.id));
    } else {
      await tx.insert(authorProfiles).values({
        userId,
        slug: slugifyPenName(input.fullName, userId),
        penName: input.fullName,
        phone: input.phone?.trim() || null,
        biography: input.biography?.trim() || null,
        expertise: input.expertise?.trim() || null,
        affiliation: input.affiliation?.trim() || null,
        education: input.education?.trim() || null,
        occupation: input.occupation?.trim() || null,
        writingExperience: input.writingExperience?.trim() || null,
        socialLinks: cleanSocial,
        avatarUrl: resolvedAvatarUrl,
        avatarAssetId: resolvedAvatarAssetId,
      });
    }

    const [existingWriterProf] = await tx
      .select()
      .from(writerProfiles)
      .where(eq(writerProfiles.userId, userId))
      .limit(1);
    if (existingWriterProf) {
      await tx
        .update(writerProfiles)
        .set({
          penName: input.fullName,
          expertise: input.expertise?.trim() || null,
          genreFocus: input.genreFocus?.trim() || existingWriterProf.genreFocus,
          biography: input.biography?.trim() || null,
          affiliation: input.affiliation?.trim() || null,
          education: input.education?.trim() || null,
          occupation: input.occupation?.trim() || null,
          writingExperience: input.writingExperience?.trim() || null,
          updatedAt: new Date(),
        })
        .where(eq(writerProfiles.userId, userId));
    }
  });

  return getAuthorProfile(userId);
}

export async function listPublicCategories() {
  await ensureSeeded();
  return db
    .select({
      id: categories.id,
      slug: categories.slug,
      name: categories.name,
    })
    .from(categories)
    .where(isNull(categories.deletedAt))
    .orderBy(categories.name);
}

export async function listAuthorSubmissions(userId: number) {
  await ensureSeeded();
  await ensureAuthorPortalSeeded();

  const msRows = await db
    .select({
      id: manuscripts.id,
      code: manuscripts.code,
      title: manuscripts.title,
      subtitle: manuscripts.subtitle,
      genre: manuscripts.genre,
      wordCount: manuscripts.wordCount,
      pageCount: manuscripts.pageCount,
      manuscriptStatus: manuscripts.manuscriptStatus,
      writingHistory: manuscripts.writingHistory,
      synopsis: manuscripts.synopsis,
      targetAudience: manuscripts.targetAudience,
      proposalAssetId: manuscripts.proposalAssetId,
      manuscriptAssetId: manuscripts.manuscriptAssetId,
      referenceAssetId: manuscripts.referenceAssetId,
      originalityConfirmed: manuscripts.originalityConfirmed,
      dataProcessingConsent: manuscripts.dataProcessingConsent,
      submissionRightsConfirmed: manuscripts.submissionRightsConfirmed,
      status: manuscripts.status,
      currentImprint: manuscripts.currentImprint,
      reviewCycle: manuscripts.reviewCycle,
      grade: manuscripts.grade,
      editorialScore: manuscripts.editorialScore,
      publicEditorNotes: manuscripts.publicEditorNotes,
      evaluatedAt: manuscripts.evaluatedAt,
      authorConsentStatus: manuscripts.authorConsentStatus,
      createdAt: manuscripts.createdAt,
      updatedAt: manuscripts.updatedAt,
    })
    .from(manuscripts)
    .where(
      and(eq(manuscripts.authorUserId, userId), isNull(manuscripts.deletedAt)),
    )
    .orderBy(desc(manuscripts.createdAt));

  if (msRows.length === 0) return [];

  const msIds = msRows.map((m) => m.id);

  const [subRows, versionRows, historyRows, authorFacingNoteRows] = await Promise.all([
    db
      .select()
      .from(submissions)
      .where(
        and(
          inArray(submissions.manuscriptId, msIds),
          eq(submissions.authorUserId, userId),
        ),
      ),
    db
      .select()
      .from(manuscriptVersions)
      .where(inArray(manuscriptVersions.manuscriptId, msIds))
      .orderBy(desc(manuscriptVersions.versionNumber)),
    db
      .select({
        id: manuscriptStatusHistory.id,
        manuscriptId: manuscriptStatusHistory.manuscriptId,
        fromStatus: manuscriptStatusHistory.fromStatus,
        toStatus: manuscriptStatusHistory.toStatus,
        actorLabel: manuscriptStatusHistory.actorLabel,
        note: manuscriptStatusHistory.note,
        createdAt: manuscriptStatusHistory.createdAt,
      })
      .from(manuscriptStatusHistory)
      .where(inArray(manuscriptStatusHistory.manuscriptId, msIds))
      .orderBy(desc(manuscriptStatusHistory.createdAt)),
    db
      .select({
        id: editorialNotes.id,
        manuscriptId: editorialNotes.manuscriptId,
        visibility: editorialNotes.visibility,
        content: editorialNotes.content,
        reviewCycle: editorialNotes.reviewCycle,
        createdAt: editorialNotes.createdAt,
      })
      .from(editorialNotes)
      .where(
        and(
          inArray(editorialNotes.manuscriptId, msIds),
          eq(editorialNotes.visibility, 'AUTHOR_FACING'),
        ),
      )
      .orderBy(desc(editorialNotes.createdAt)),
  ]);

  const assetIds = new Set<number>();
  for (const m of msRows) {
    if (m.proposalAssetId) assetIds.add(m.proposalAssetId);
    if (m.manuscriptAssetId) assetIds.add(m.manuscriptAssetId);
    if (m.referenceAssetId) assetIds.add(m.referenceAssetId);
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
              eq(fileAssets.uploadedByUserId, userId),
              isNull(fileAssets.deletedAt),
            ),
          )
      : [];

  const assetMap = new Map(assetRows.map((a) => [a.id, a]));

  return msRows.map((m) => {
    const sub = subRows.find((s) => s.manuscriptId === m.id);
    const versions = versionRows
      .filter((v) => v.manuscriptId === m.id)
      .map((v) => ({
        ...v,
        file: v.fileAssetId ? toAssetSummary(assetMap.get(v.fileAssetId)) : null,
      }));
    const statusHistory = historyRows.filter((h) => h.manuscriptId === m.id);
    // Double defense-in-depth: strictly keep AUTHOR_FACING notes only; never leak INTERNAL_EDITOR or ADMIN_ONLY
    const notesForAuthor = filterNotesForAuthor(
      authorFacingNoteRows.filter((n) => n.manuscriptId === m.id),
    ).map((n) => ({
      id: n.id,
      content: n.content,
      reviewCycle: n.reviewCycle,
      createdAt: n.createdAt,
    }));

    return {
      ...m,
      trackingNumber: sub?.trackingNumber || m.code,
      editorNotesForAuthor:
        notesForAuthor[0]?.content || m.publicEditorNotes || null,
      notesForAuthor,
      canResubmitToPustaka: canResubmitKaryaToPustaka({
        status: m.status,
        currentImprint: m.currentImprint,
        grade: m.grade,
        authorConsentStatus: m.authorConsentStatus,
      }),
      proposalFile: m.proposalAssetId
        ? toAssetSummary(assetMap.get(m.proposalAssetId))
        : null,
      manuscriptFile: m.manuscriptAssetId
        ? toAssetSummary(assetMap.get(m.manuscriptAssetId))
        : null,
      referenceFile: m.referenceAssetId
        ? toAssetSummary(assetMap.get(m.referenceAssetId))
        : null,
      versions,
      statusHistory,
    };
  });
}

async function verifyUserAssetIds(
  userId: number,
  assetIds: Array<number | null | undefined>,
): Promise<Map<number, typeof fileAssets.$inferSelect>> {
  const uniqueIds = Array.from(
    new Set(assetIds.filter((x): x is number => typeof x === 'number' && x > 0)),
  );
  if (uniqueIds.length === 0) return new Map();

  const rows = await db
    .select()
    .from(fileAssets)
    .where(
      and(
        inArray(fileAssets.id, uniqueIds),
        eq(fileAssets.uploadedByUserId, userId),
        isNull(fileAssets.deletedAt),
      ),
    );
  if (rows.length !== uniqueIds.length) {
    throw new Error('Salah satu berkas lampiran tidak ditemukan atau bukan milik akun Anda.');
  }
  return new Map(rows.map((r) => [r.id, r]));
}

export async function createAuthorSubmission(
  userId: number,
  userRole: string,
  input: {
    title: string;
    subtitle?: string | null;
    genre: string;
    synopsis: string;
    targetAudience?: string | null;
    manuscriptStatus: 'COMPLETED' | 'DRAFT' | 'IN_PROGRESS' | 'OUTLINE';
    wordCount: number;
    pageCount?: number | null;
    writingHistory?: string | null;
    proposalAssetId?: number | null;
    manuscriptAssetId?: number | null;
    referenceAssetId?: number | null;
    originalityConfirmed: boolean;
    dataProcessingConsent: boolean;
    submissionRightsConfirmed: boolean;
  },
) {
  if (
    !input.originalityConfirmed ||
    !input.dataProcessingConsent ||
    !input.submissionRightsConfirmed
  ) {
    throw new Error(
      'Seluruh pernyataan (orisinalitas, pemrosesan data, dan hak pengiriman naskah) wajib disetujui.',
    );
  }

  await verifyUserAssetIds(userId, [
    input.proposalAssetId,
    input.manuscriptAssetId,
    input.referenceAssetId,
  ]);

  const code = makeCode('MS');

  const created = await db.transaction(async (tx) => {
    const [ms] = await tx
      .insert(manuscripts)
      .values({
        code,
        authorUserId: userId,
        title: input.title,
        subtitle: input.subtitle?.trim() || null,
        genre: input.genre,
        wordCount: input.wordCount,
        pageCount: input.pageCount ?? null,
        manuscriptStatus: input.manuscriptStatus,
        writingHistory: input.writingHistory?.trim() || null,
        synopsis: input.synopsis,
        targetAudience: input.targetAudience?.trim() || null,
        proposalAssetId: input.proposalAssetId ?? null,
        manuscriptAssetId: input.manuscriptAssetId ?? null,
        referenceAssetId: input.referenceAssetId ?? null,
        originalityConfirmed: true,
        dataProcessingConsent: true,
        submissionRightsConfirmed: true,
        status: 'SUBMITTED',
        authorConsentStatus: 'NONE',
      })
      .returning();

    await tx.insert(submissions).values({
      manuscriptId: ms.id,
      authorUserId: userId,
      imprintCode: 'PUSTAKA',
      trackingNumber: code,
      submissionType: 'NEW',
      currentStage: 'SUBMITTED',
    });

    await tx.insert(manuscriptVersions).values({
      manuscriptId: ms.id,
      versionNumber: 1,
      fileAssetId: input.manuscriptAssetId ?? input.proposalAssetId ?? null,
      wordCount: input.wordCount,
      pageCount: input.pageCount ?? null,
      changeSummary: 'Pengiriman naskah awal (versi 1).',
      revisionStatus: 'SUBMITTED',
    });

    await tx.insert(manuscriptStatusHistory).values({
      manuscriptId: ms.id,
      fromStatus: null,
      toStatus: 'SUBMITTED',
      actorUserId: userId,
      actorLabel: 'Penulis',
      note: `Pengajuan naskah ${code} diterima sistem redaksi Limena Pustaka.`,
    });

    // Attach entityId to uploaded files owned by this author
    const toAttach = [
      input.proposalAssetId,
      input.manuscriptAssetId,
      input.referenceAssetId,
    ].filter((x): x is number => typeof x === 'number' && x > 0);
    if (toAttach.length > 0) {
      await tx
        .update(fileAssets)
        .set({ entityId: ms.id })
        .where(
          and(
            inArray(fileAssets.id, toAttach),
            eq(fileAssets.uploadedByUserId, userId),
          ),
        );
    }

    await tx.insert(notifications).values({
      userId,
      title: `Pengajuan Naskah ${code} Berhasil`,
      message: `Naskah "${input.title}" telah masuk antrean kurasi awal dewan editorial Limena Pustaka.`,
      linkPath: '/portal/penulis?tab=history',
    });

    return ms;
  });

  return created;
}

export async function submitAuthorRevision(
  userId: number,
  manuscriptId: number,
  input: {
    wordCount: number;
    pageCount?: number | null;
    synopsis?: string | null;
    authorResponse: string;
    changeSummary?: string | null;
    fileAssetId?: number | null;
  },
) {
  const [ms] = await db
    .select()
    .from(manuscripts)
    .where(
      and(
        eq(manuscripts.id, manuscriptId),
        eq(manuscripts.authorUserId, userId),
        isNull(manuscripts.deletedAt),
      ),
    )
    .limit(1);

  if (!ms) {
    throw Object.assign(new Error('Naskah tidak ditemukan.'), { status: 404 });
  }
  if (ms.status !== 'REVISION_REQUESTED') {
    throw Object.assign(
      new Error('Revisi hanya dapat dikirim untuk naskah berstatus Perlu Revisi.'),
      { status: 400 },
    );
  }

  if (input.fileAssetId) {
    await verifyUserAssetIds(userId, [input.fileAssetId]);
  }

  const existingVersions = await db
    .select({ versionNumber: manuscriptVersions.versionNumber })
    .from(manuscriptVersions)
    .where(eq(manuscriptVersions.manuscriptId, manuscriptId))
    .orderBy(desc(manuscriptVersions.versionNumber))
    .limit(1);

  const nextVersion = (existingVersions[0]?.versionNumber ?? 1) + 1;

  const updated = await db.transaction(async (tx) => {
    const [newVersion] = await tx
      .insert(manuscriptVersions)
      .values({
        manuscriptId,
        versionNumber: nextVersion,
        fileAssetId: input.fileAssetId ?? null,
        wordCount: input.wordCount,
        pageCount: input.pageCount ?? ms.pageCount ?? null,
        changeSummary:
          input.changeSummary?.trim() ||
          `Pengiriman revisi versi ${nextVersion} oleh penulis.`,
        authorResponse: input.authorResponse.trim(),
        revisionStatus: 'SUBMITTED',
      })
      .returning();

    const [updatedMs] = await tx
      .update(manuscripts)
      .set({
        wordCount: input.wordCount,
        pageCount: input.pageCount ?? ms.pageCount,
        synopsis: input.synopsis?.trim() || ms.synopsis,
        manuscriptAssetId: input.fileAssetId ?? ms.manuscriptAssetId,
        status: 'RESUBMITTED',
        reviewCycle: (ms.reviewCycle || 1) + 1,
        updatedAt: new Date(),
      })
      .where(
        and(eq(manuscripts.id, manuscriptId), eq(manuscripts.authorUserId, userId)),
      )
      .returning();

    await tx
      .update(submissions)
      .set({
        submissionType: 'REVISION',
        currentStage: 'RESUBMITTED',
        updatedAt: new Date(),
      })
      .where(eq(submissions.manuscriptId, manuscriptId));

    if (input.fileAssetId) {
      await tx
        .update(fileAssets)
        .set({ entityId: manuscriptId })
        .where(
          and(
            eq(fileAssets.id, input.fileAssetId),
            eq(fileAssets.uploadedByUserId, userId),
          ),
        );
    }

    await tx.insert(manuscriptStatusHistory).values({
      manuscriptId,
      fromStatus: 'REVISION_REQUESTED',
      toStatus: 'RESUBMITTED',
      actorUserId: userId,
      actorLabel: 'Penulis',
      note: `Versi ${nextVersion} dikirim ulang (siklus review #${(ms.reviewCycle || 1) + 1}). Tanggapan penulis: ${input.authorResponse.trim().slice(0, 240)}`,
    });

    const [authorRow] = await tx
      .select({ name: users.name, role: users.role })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    await tx.insert(editorialAuditLogs).values({
      manuscriptId,
      actorUserId: userId,
      actorName: authorRow?.name || 'Penulis',
      actorRole: authorRow?.role || 'AUTHOR',
      action: 'REVISION_RESUBMITTED',
      previousStatus: 'REVISION_REQUESTED',
      newStatus: 'RESUBMITTED',
      previousGrade: ms.grade,
      newGrade: ms.grade,
      previousScore: ms.editorialScore,
      newScore: ms.editorialScore,
      reason: `Penulis mengirim revisi versi ${nextVersion} (siklus review baru #${(ms.reviewCycle || 1) + 1}).`,
    });

    await tx.insert(notifications).values({
      userId,
      title: `Revisi Versi ${nextVersion} Terkirim`,
      message: `Revisi untuk "${ms.title}" telah diterima dan masuk kembali ke antrean review baru editor.`,
      linkPath: '/portal/penulis?tab=revisions',
    });

    return { manuscript: updatedMs, version: newVersion };
  });

  return updated;
}

export async function respondAuthorGradeBConsent(
  userId: number,
  manuscriptId: number,
  input: { decision: 'ACCEPT' | 'DECLINE'; notes?: string },
) {
  await ensureSeeded();
  const [ms] = await db
    .select()
    .from(manuscripts)
    .where(
      and(
        eq(manuscripts.id, manuscriptId),
        eq(manuscripts.authorUserId, userId),
        isNull(manuscripts.deletedAt),
      ),
    )
    .limit(1);

  if (!ms) {
    throw Object.assign(new Error('Naskah tidak ditemukan.'), { status: 404 });
  }

  const outcome = resolveGradeBConsent(
    ms.status,
    ms.authorConsentStatus,
    input.decision,
  );
  if (!outcome.allowed) {
    throw Object.assign(
      new Error(outcome.reason || 'Persetujuan tidak dapat diproses.'),
      { status: 400 },
    );
  }

  return db.transaction(async (tx) => {
    const [updatedMs] = await tx
      .update(manuscripts)
      .set({
        status: outcome.nextStatus,
        authorConsentStatus: outcome.nextConsent,
        authorConsentAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(eq(manuscripts.id, manuscriptId), eq(manuscripts.authorUserId, userId)),
      )
      .returning();

    let createdServiceRequest = null;
    if (outcome.shouldCreateKaryaRequest) {
      const [defaultSvc] = await tx
        .select()
        .from(servicesCatalog)
        .orderBy(servicesCatalog.id)
        .limit(1);
      if (defaultSvc) {
        const [sr] = await tx
          .insert(serviceRequests)
          .values({
            code: makeCode('SR'),
            customerUserId: userId,
            serviceId: defaultSvc.id,
            sourceManuscriptId: ms.id,
            projectTitle: `Pengembangan Naskah: ${ms.title}`,
            requirements:
              input.notes?.trim() ||
              'Rujukan naskah Grade B dari Limena Pustaka yang disetujui penulis.',
            wordCountEstimate: ms.wordCount,
            status: 'REQUESTED',
          })
          .returning();
        createdServiceRequest = sr;
      }
    }

    await tx.insert(manuscriptStatusHistory).values({
      manuscriptId,
      fromStatus: ms.status,
      toStatus: outcome.nextStatus,
      actorUserId: userId,
      actorLabel: 'Penulis',
      note:
        input.decision === 'ACCEPT'
          ? 'Penulis menyetujui penawaran pengembangan melalui Limena Karya.'
          : 'Penulis menolak penawaran pengembangan melalui Limena Karya.',
    });

    const [authorRow] = await tx
      .select({ name: users.name, role: users.role })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    await tx.insert(editorialAuditLogs).values({
      manuscriptId,
      actorUserId: userId,
      actorName: authorRow?.name || 'Penulis',
      actorRole: authorRow?.role || 'AUTHOR',
      action:
        input.decision === 'ACCEPT'
          ? 'GRADE_B_CONSENT_ACCEPTED'
          : 'GRADE_B_CONSENT_DECLINED',
      previousStatus: ms.status,
      newStatus: outcome.nextStatus,
      previousGrade: ms.grade,
      newGrade: ms.grade,
      previousScore: ms.editorialScore,
      newScore: ms.editorialScore,
      reason:
        input.decision === 'ACCEPT'
          ? 'Penulis memberikan persetujuan terpisah untuk meneruskan naskah Grade B ke layanan Limena Karya.'
          : 'Penulis menolak penawaran layanan Limena Karya (tidak dikonversi otomatis).',
    });

    if (input.decision === 'ACCEPT') {
      await tx
        .update(manuscripts)
        .set({ currentImprint: 'KARYA' })
        .where(eq(manuscripts.id, manuscriptId));
      await tx
        .update(submissions)
        .set({ imprintCode: 'KARYA', updatedAt: new Date() })
        .where(eq(submissions.manuscriptId, manuscriptId));
    }

    await tx.insert(notifications).values({
      userId,
      title:
        input.decision === 'ACCEPT'
          ? 'Penawaran Limena Karya Disetujui'
          : 'Penawaran Grade B Ditolak',
      message:
        input.decision === 'ACCEPT'
          ? `Naskah "${ms.title}" dialihkan ke antrean layanan Limena Karya.`
          : `Keputusan Anda untuk "${ms.title}" telah dicatat.`,
      linkPath: '/portal/penulis?tab=history',
    });

    return { manuscript: updatedMs, serviceRequest: createdServiceRequest };
  });
}

export async function resubmitKaryaToPustakaCuration(
  userId: number,
  manuscriptId: number,
  input: {
    justification: string;
    wordCount?: number | null;
    changeSummary?: string | null;
    fileAssetId?: number | null;
  },
) {
  await ensureSeeded();
  const [ms] = await db
    .select()
    .from(manuscripts)
    .where(
      and(
        eq(manuscripts.id, manuscriptId),
        eq(manuscripts.authorUserId, userId),
        isNull(manuscripts.deletedAt),
      ),
    )
    .limit(1);

  if (!ms) {
    throw Object.assign(new Error('Naskah tidak ditemukan.'), { status: 404 });
  }

  const eligible = canResubmitKaryaToPustaka({
    status: ms.status,
    currentImprint: ms.currentImprint,
    grade: ms.grade,
    authorConsentStatus: ms.authorConsentStatus,
  });
  if (!eligible) {
    throw Object.assign(
      new Error(
        'Hanya naskah jalur Limena Karya atau penawaran Grade B yang dapat diajukan ulang ke kurasi Limena Pustaka.',
      ),
      { status: 400 },
    );
  }

  if (input.fileAssetId) {
    await verifyUserAssetIds(userId, [input.fileAssetId]);
  }

  const existingVersions = await db
    .select({ versionNumber: manuscriptVersions.versionNumber })
    .from(manuscriptVersions)
    .where(eq(manuscriptVersions.manuscriptId, manuscriptId))
    .orderBy(desc(manuscriptVersions.versionNumber))
    .limit(1);

  const nextVersion = (existingVersions[0]?.versionNumber ?? 1) + 1;
  const nextCycle = (ms.reviewCycle || 1) + 1;

  return db.transaction(async (tx) => {
    const [newVersion] = await tx
      .insert(manuscriptVersions)
      .values({
        manuscriptId,
        versionNumber: nextVersion,
        fileAssetId: input.fileAssetId ?? null,
        wordCount: input.wordCount ?? ms.wordCount,
        pageCount: ms.pageCount ?? null,
        changeSummary:
          input.changeSummary?.trim() ||
          `Pengajuan ulang ke kurasi Limena Pustaka (versi ${nextVersion}, siklus review #${nextCycle}).`,
        authorResponse: input.justification.trim(),
        revisionStatus: 'SUBMITTED',
      })
      .returning();

    const [updatedMs] = await tx
      .update(manuscripts)
      .set({
        status: 'RESUBMITTED',
        reviewCycle: nextCycle,
        wordCount: input.wordCount ?? ms.wordCount,
        manuscriptAssetId: input.fileAssetId ?? ms.manuscriptAssetId,
        authorConsentStatus: 'NONE',
        updatedAt: new Date(),
      })
      .where(
        and(eq(manuscripts.id, manuscriptId), eq(manuscripts.authorUserId, userId)),
      )
      .returning();

    await tx
      .update(submissions)
      .set({
        submissionType: 'REVISION',
        currentStage: 'RESUBMITTED',
        updatedAt: new Date(),
      })
      .where(eq(submissions.manuscriptId, manuscriptId));

    await tx.insert(manuscriptStatusHistory).values({
      manuscriptId,
      fromStatus: ms.status,
      toStatus: 'RESUBMITTED',
      actorUserId: userId,
      actorLabel: 'Penulis',
      note: `Diajukan ulang dari jalur Limena Karya ke kurasi Limena Pustaka (siklus review baru #${nextCycle}).`,
    });

    const [authorRow] = await tx
      .select({ name: users.name, role: users.role })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    await tx.insert(editorialAuditLogs).values({
      manuscriptId,
      actorUserId: userId,
      actorName: authorRow?.name || 'Penulis',
      actorRole: authorRow?.role || 'AUTHOR',
      action: 'RESUBMITTED_TO_PUSTAKA',
      previousStatus: ms.status,
      newStatus: 'RESUBMITTED',
      previousGrade: ms.grade,
      newGrade: null,
      previousScore: ms.editorialScore,
      newScore: null,
      reason: `Pengajuan ulang naskah Limena Karya ke kurasi Limena Pustaka (siklus review baru #${nextCycle}): ${input.justification.trim()}`,
      metadata: {
        versionNumber: nextVersion,
        reviewCycle: nextCycle,
        fromImprint: ms.currentImprint,
        requiresFreshReview: true,
      },
    });

    await tx.insert(notifications).values({
      userId,
      title: `Pengajuan Ulang ke Limena Pustaka (${ms.code})`,
      message: `Naskah "${ms.title}" masuk kembali ke kurasi Limena Pustaka dan akan melalui siklus review baru #${nextCycle}.`,
      linkPath: '/portal/penulis?tab=history',
    });

    return { manuscript: updatedMs, version: newVersion, reviewCycle: nextCycle };
  });
}

export async function getAuthorContractsAndProduction(userId: number) {
  await ensureSeeded();
  await ensureAuthorPortalSeeded();

  const [contractRows, jobRows, publishedBooks] = await Promise.all([
    db
      .select({
        id: contracts.id,
        code: contracts.code,
        type: contracts.type,
        manuscriptId: contracts.manuscriptId,
        title: contracts.title,
        termsSummary: contracts.termsSummary,
        publishingOfferSummary: contracts.publishingOfferSummary,
        royaltyPct: contracts.royaltyPct,
        totalValueIdr: contracts.totalValueIdr,
        approvalStatus: contracts.approvalStatus,
        authorApprovedAt: contracts.authorApprovedAt,
        authorNotes: contracts.authorNotes,
        status: contracts.status,
        signedAt: contracts.signedAt,
        createdAt: contracts.createdAt,
      })
      .from(contracts)
      .where(and(eq(contracts.userId, userId), isNull(contracts.deletedAt)))
      .orderBy(desc(contracts.createdAt)),
    db
      .select()
      .from(productionJobs)
      .where(
        and(
          eq(productionJobs.ownerUserId, userId),
          isNull(productionJobs.deletedAt),
        ),
      )
      .orderBy(desc(productionJobs.updatedAt)),
    db
      .select({
        id: books.id,
        slug: books.slug,
        title: books.title,
        imprint: books.imprint,
        isbn: books.isbn,
        publishYear: books.publishYear,
        coverUrl: books.coverUrl,
        isPublished: books.isPublished,
      })
      .from(books)
      .where(and(eq(books.authorUserId, userId), isNull(books.deletedAt)))
      .orderBy(desc(books.createdAt)),
  ]);

  const jobIds = jobRows.map((j) => j.id);
  const proofRows =
    jobIds.length > 0
      ? await db
          .select()
          .from(productionProofs)
          .where(inArray(productionProofs.productionJobId, jobIds))
          .orderBy(desc(productionProofs.createdAt))
      : [];

  const proofAssetIds = proofRows
    .map((p) => p.fileAssetId)
    .filter((x): x is number => typeof x === 'number' && x > 0);
  const proofAssets =
    proofAssetIds.length > 0
      ? await db
          .select()
          .from(fileAssets)
          .where(
            and(
              inArray(fileAssets.id, proofAssetIds),
              isNull(fileAssets.deletedAt),
            ),
          )
      : [];
  const assetMap = new Map(proofAssets.map((a) => [a.id, a]));

  return {
    contracts: contractRows,
    productionJobs: jobRows.map((job) => ({
      ...job,
      milestones:
        job.scheduleMilestones && job.scheduleMilestones.length > 0
          ? job.scheduleMilestones
          : buildDefaultMilestones(job.stage, job.createdAt.toISOString()),
      proofs: proofRows
        .filter((p) => p.productionJobId === job.id)
        .map((p) => ({
          ...p,
          file: p.fileAssetId
            ? toAssetSummary(assetMap.get(p.fileAssetId))
            : null,
        })),
    })),
    publishedBooks,
  };
}

export async function respondAuthorContract(
  userId: number,
  contractId: number,
  input: { decision: 'APPROVE' | 'REQUEST_REVISION'; notes?: string },
) {
  const [existing] = await db
    .select()
    .from(contracts)
    .where(
      and(
        eq(contracts.id, contractId),
        eq(contracts.userId, userId),
        isNull(contracts.deletedAt),
      ),
    )
    .limit(1);

  if (!existing) {
    throw Object.assign(new Error('Kontrak tidak ditemukan.'), { status: 404 });
  }

  const nextApproval =
    input.decision === 'APPROVE' ? 'APPROVED' : 'REVISION_REQUESTED';

  const [updated] = await db
    .update(contracts)
    .set({
      approvalStatus: nextApproval,
      authorApprovedAt: input.decision === 'APPROVE' ? new Date() : null,
      authorNotes: input.notes?.trim() || existing.authorNotes,
      updatedAt: new Date(),
    })
    .where(and(eq(contracts.id, contractId), eq(contracts.userId, userId)))
    .returning();

  await db.insert(notifications).values({
    userId,
    title:
      input.decision === 'APPROVE'
        ? `Kontrak ${existing.code} Disetujui`
        : `Permintaan Revisi Kontrak ${existing.code}`,
    message:
      input.decision === 'APPROVE'
        ? `Persetujuan Anda atas kontrak "${existing.title}" telah tercatat.`
        : `Catatan revisi Anda untuk kontrak "${existing.title}" telah diteruskan ke tim legal redaksi.`,
    linkPath: '/portal/penulis?tab=contracts',
  });

  return updated;
}

export async function respondAuthorProof(
  userId: number,
  proofId: string,
  input: { decision: 'APPROVED' | 'CHANGES_REQUESTED'; feedback?: string },
) {
  const [proof] = await db
    .select()
    .from(productionProofs)
    .where(eq(productionProofs.id, proofId))
    .limit(1);

  if (!proof) {
    throw Object.assign(new Error('File proof tidak ditemukan.'), { status: 404 });
  }

  const [job] = await db
    .select()
    .from(productionJobs)
    .where(
      and(
        eq(productionJobs.id, proof.productionJobId),
        eq(productionJobs.ownerUserId, userId),
        isNull(productionJobs.deletedAt),
      ),
    )
    .limit(1);

  if (!job) {
    throw Object.assign(new Error('Akses ditolak untuk file proof ini.'), {
      status: 403,
    });
  }

  const [updated] = await db
    .update(productionProofs)
    .set({
      status: input.decision,
      authorFeedback: input.feedback?.trim() || null,
      respondedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(productionProofs.id, proofId))
    .returning();

  await db.insert(notifications).values({
    userId,
    title:
      input.decision === 'APPROVED'
        ? `Proof Disetujui: ${proof.versionLabel}`
        : `Catatan Revisi Proof: ${proof.versionLabel}`,
    message: `Tanggapan Anda pada "${proof.title}" (${job.title}) telah disimpan.`,
    linkPath: '/portal/penulis?tab=contracts',
  });

  return updated;
}

export async function getAuthorRoyalties(userId: number) {
  await ensureSeeded();
  await ensureAuthorPortalSeeded();

  const [ledgerRows, statementRows] = await Promise.all([
    db
      .select({
        entry: royaltyLedger,
        bookTitle: books.title,
        bookImprint: books.imprint,
        contractCode: contracts.code,
      })
      .from(royaltyLedger)
      .innerJoin(books, eq(royaltyLedger.bookId, books.id))
      .leftJoin(contracts, eq(royaltyLedger.contractId, contracts.id))
      .where(eq(royaltyLedger.authorUserId, userId))
      .orderBy(desc(royaltyLedger.createdAt)),
    db
      .select()
      .from(royaltyStatements)
      .where(eq(royaltyStatements.authorUserId, userId))
      .orderBy(desc(royaltyStatements.createdAt)),
  ]);

  const entries = ledgerRows.map((r) => {
    const computed = calculateNetRoyalty({
      grossRevenueIdr: r.entry.grossRevenueIdr,
      royaltyPct: r.entry.royaltyPct,
      contractDeductionIdr: r.entry.contractDeductionIdr,
    });
    const grossRoyaltyIdr =
      r.entry.grossRoyaltyIdr ?? computed.grossRoyaltyIdr;
    const netRoyaltyIdr = r.entry.royaltyAmountIdr;

    return {
      id: r.entry.id,
      bookId: r.entry.bookId,
      bookTitle: r.bookTitle,
      bookImprint: r.bookImprint,
      contractCode: r.contractCode ?? null,
      periodMonth: r.entry.periodMonth,
      bookFormat: r.entry.bookFormat || 'PAPERBACK',
      calculationBasis: r.entry.calculationBasis || 'Harga Jual Bersih',
      unitsSold: r.entry.unitsSold,
      grossRevenueIdr: r.entry.grossRevenueIdr,
      royaltyPct: r.entry.royaltyPct,
      grossRoyaltyIdr,
      contractDeductionIdr: r.entry.contractDeductionIdr || 0,
      contractDeductionNote: r.entry.contractDeductionNote ?? null,
      netRoyaltyIdr,
      payoutStatus: r.entry.payoutStatus,
      createdAt: r.entry.createdAt,
    };
  });

  const totals = entries.reduce(
    (acc, e) => {
      acc.totalUnits += e.unitsSold;
      acc.totalRevenueIdr += e.grossRevenueIdr;
      acc.totalGrossRoyaltyIdr += e.grossRoyaltyIdr;
      acc.totalDeductionIdr += e.contractDeductionIdr;
      acc.totalNetRoyaltyIdr += e.netRoyaltyIdr;
      if (e.payoutStatus === 'PAID') {
        acc.paidRoyaltyIdr += e.netRoyaltyIdr;
      } else {
        acc.accruedRoyaltyIdr += e.netRoyaltyIdr;
      }
      return acc;
    },
    {
      totalUnits: 0,
      totalRevenueIdr: 0,
      totalGrossRoyaltyIdr: 0,
      totalDeductionIdr: 0,
      totalNetRoyaltyIdr: 0,
      paidRoyaltyIdr: 0,
      accruedRoyaltyIdr: 0,
    },
  );

  return {
    entries,
    statements: statementRows.map((s) => ({
      ...s,
      netRoyaltyIdr: s.netRoyaltyIdr ?? s.totalRoyaltyIdr,
    })),
    totals,
  };
}
