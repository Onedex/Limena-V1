import crypto from 'node:crypto';
import type { Request } from 'express';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  articles,
  auditLogs,
  authorProfiles,
  books,
  certificates,
  clientProjects,
  contracts,
  customerConsultations,
  customerProfiles,
  fileAssets,
  financialTransactions,
  invoices,
  loginSessions,
  manuscripts,
  orderItems,
  orders,
  payments,
  productionJobs,
  projectDocuments,
  royaltyLedger,
  royaltyStatements,
  servicePackages,
  serviceRequests,
  servicesCatalog,
  serviceWorkflowLogs,
  shipments,
  siteSettings,
  supportMessages,
  users,
  writerAssignments,
  writerProfiles,
  writerScouting,
  writerSubmissions,
} from '../../db/schema.ts';
import { ensureSeeded } from '../../db/seed.ts';
import { ensureAuthorPortalSeeded } from '../../db/seedAuthorPortal.ts';
import {
  AppError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../lib/errors.ts';
import {
  normalizeEmail,
  resolveAccountType,
} from '../../lib/authDomain.ts';
import {
  computeFinanceLedgerSummary,
  computeWriterEarningsSummary,
  formatCertificateNumber,
  validateScoutingTransition,
  validateSeparateWriterEmail,
  validateWriterSubmissionUpload,
  type ScoutingStatus,
} from '../../lib/operationsDomain.ts';
import { isAllowedProjectDocumentFile } from '../../lib/customerPortalDomain.ts';
import { recordAuditLog } from '../middleware/security.ts';
import { sanitizePublicUser } from './auth.service.ts';
import { createWriterAccount } from './userManagement.service.ts';
import {
  notifyActiveStaffByPermission,
  notifyUser,
} from './notifications.service.ts';

function makeOpCode(prefix: string): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${year}-${suffix}`;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

// ============================================================
// A. CUSTOMER PORTAL EXTENSIONS
// ============================================================
export async function getCustomerProfileData(userId: number) {
  await ensureSeeded();
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1);
  if (!user) throw new NotFoundError('Akun pelanggan tidak ditemukan.');

  let [profile] = await db
    .select()
    .from(customerProfiles)
    .where(eq(customerProfiles.userId, userId))
    .limit(1);

  if (!profile) {
    const [created] = await db
      .insert(customerProfiles)
      .values({
        userId,
        customerCode: `CUST-${String(userId).padStart(4, '0')}`,
      })
      .returning();
    profile = created;
  }

  return {
    user: sanitizePublicUser(user),
    profile,
  };
}

export async function updateCustomerProfileData(
  userId: number,
  input: {
    name: string;
    phone?: string | null;
    organizationName?: string | null;
    address?: string | null;
    city?: string | null;
    province?: string | null;
    postalCode?: string | null;
    billingAddress?: string | null;
    taxId?: string | null;
    notes?: string | null;
  },
  req?: Request,
) {
  await getCustomerProfileData(userId);
  const [updatedUser] = await db
    .update(users)
    .set({
      name: input.name.trim(),
      phone: input.phone?.trim() || null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .returning();

  const [updatedProfile] = await db
    .update(customerProfiles)
    .set({
      organizationName: input.organizationName?.trim() || null,
      address: input.address?.trim() || null,
      city: input.city?.trim() || null,
      province: input.province?.trim() || null,
      postalCode: input.postalCode?.trim() || null,
      billingAddress:
        input.billingAddress?.trim() || input.address?.trim() || null,
      taxId: input.taxId?.trim() || null,
      notes: input.notes?.trim() || null,
      updatedAt: new Date(),
    })
    .where(eq(customerProfiles.userId, userId))
    .returning();

  await recordAuditLog({
    actorUserId: userId,
    action: 'CUSTOMER_PROFILE_UPDATE',
    entityType: 'USER',
    entityId: userId,
    req,
  });

  return {
    user: sanitizePublicUser(updatedUser!),
    profile: updatedProfile,
  };
}

export async function listCustomerConsultations(userId: number) {
  return db
    .select()
    .from(customerConsultations)
    .where(eq(customerConsultations.customerUserId, userId))
    .orderBy(desc(customerConsultations.createdAt));
}

export async function createCustomerConsultation(
  userId: number,
  userName: string,
  input: {
    manuscriptType: string;
    publishingNeed: string;
    pageCountEstimate?: number | null;
    message: string;
  },
  req?: Request,
) {
  const [created] = await db
    .insert(customerConsultations)
    .values({
      code: makeOpCode('KSL'),
      customerUserId: userId,
      manuscriptType: input.manuscriptType.trim(),
      publishingNeed: input.publishingNeed.trim(),
      pageCountEstimate: input.pageCountEstimate ?? null,
      message: input.message.trim(),
      status: 'NEW',
    })
    .returning();

  await notifyActiveStaffByPermission({
    requiredPermission: 'users:manage',
    title: `Konsultasi Baru (${created.code})`,
    message: `${userName} mengirim konsultasi penerbitan "${created.publishingNeed}" (${created.manuscriptType}).`,
    linkPath: '/admin',
  });

  await recordAuditLog({
    actorUserId: userId,
    action: 'CONSULTATION_CREATE',
    entityType: 'CUSTOMER_CONSULTATION',
    entityId: created.id,
    req,
    metadata: { code: created.code, publishingNeed: created.publishingNeed },
  });

  return created;
}

export async function listCustomerSupportMessages(userId: number) {
  return db
    .select()
    .from(supportMessages)
    .where(eq(supportMessages.customerUserId, userId))
    .orderBy(desc(supportMessages.createdAt));
}

export async function createCustomerSupportMessage(
  userId: number,
  userName: string,
  input: {
    category: string;
    subject: string;
    message: string;
  },
  req?: Request,
) {
  const [created] = await db
    .insert(supportMessages)
    .values({
      code: makeOpCode('HLP'),
      customerUserId: userId,
      category: input.category.trim().toUpperCase(),
      subject: input.subject.trim(),
      message: input.message.trim(),
      status: 'OPEN',
    })
    .returning();

  await notifyActiveStaffByPermission({
    requiredPermission: 'users:manage',
    title: `Tiket Bantuan Pelanggan (${created.code})`,
    message: `${userName} mengirim pertanyaan bantuan: "${created.subject}".`,
    linkPath: '/admin',
  });

  await recordAuditLog({
    actorUserId: userId,
    action: 'SUPPORT_MESSAGE_CREATE',
    entityType: 'SUPPORT_MESSAGE',
    entityId: created.id,
    req,
    metadata: { code: created.code },
  });

  return created;
}

export async function listCustomerBookOrders(userId: number) {
  const [orderRows, itemRows, bookRows, shipmentRows] = await Promise.all([
    db
      .select()
      .from(orders)
      .where(and(eq(orders.userId, userId), isNull(orders.deletedAt)))
      .orderBy(desc(orders.createdAt)),
    db.select().from(orderItems),
    db.select().from(books).where(isNull(books.deletedAt)),
    db.select().from(shipments),
  ]);

  const bookMap = new Map(bookRows.map((b) => [b.id, b]));
  return orderRows.map((o) => {
    const items = itemRows
      .filter((i) => i.orderId === o.id)
      .map((i) => ({
        ...i,
        bookTitle: bookMap.get(i.bookId)?.title ?? `Buku #${i.bookId}`,
        bookSlug: bookMap.get(i.bookId)?.slug ?? null,
      }));
    const shipment = shipmentRows.find((s) => s.orderId === o.id) ?? null;
    return {
      ...o,
      items,
      shipment,
    };
  });
}

export async function listUserCertificates(userId: number) {
  return db
    .select()
    .from(certificates)
    .where(eq(certificates.recipientUserId, userId))
    .orderBy(desc(certificates.createdAt));
}

// ============================================================
// B. WRITER PORTAL EXTENSIONS (ASSIGNMENTS, SUBMISSIONS, PORTFOLIO, EARNINGS)
// ============================================================
export async function listWriterAssignments(writerUserId: number) {
  await ensureSeeded();
  const [assignmentRows, submissionRows, assetRows] = await Promise.all([
    db
      .select()
      .from(writerAssignments)
      .where(eq(writerAssignments.writerUserId, writerUserId))
      .orderBy(desc(writerAssignments.updatedAt)),
    db
      .select()
      .from(writerSubmissions)
      .where(eq(writerSubmissions.writerUserId, writerUserId))
      .orderBy(desc(writerSubmissions.createdAt)),
    db.select().from(fileAssets).where(isNull(fileAssets.deletedAt)),
  ]);

  const assetMap = new Map(assetRows.map((a) => [a.id, a]));
  return assignmentRows.map((a) => {
    const submissionsForAssignment = submissionRows
      .filter((s) => s.assignmentId === a.id)
      .map((s) => {
        const asset = s.fileAssetId ? assetMap.get(s.fileAssetId) : undefined;
        return {
          ...s,
          fileAsset: asset
            ? {
                id: asset.id,
                originalName: asset.originalName,
                mimeType: asset.mimeType,
                sizeBytes: asset.sizeBytes,
                url: `/api/files/${asset.id}/content`,
              }
            : null,
        };
      });
    return {
      ...a,
      submissions: submissionsForAssignment,
    };
  });
}

export async function respondWriterAssignment(
  writerUserId: number,
  assignmentId: string,
  input: { decision: 'ACCEPT' | 'START' | 'DECLINE'; notes?: string },
  req?: Request,
) {
  const [existing] = await db
    .select()
    .from(writerAssignments)
    .where(
      and(
        eq(writerAssignments.id, assignmentId),
        eq(writerAssignments.writerUserId, writerUserId),
      ),
    )
    .limit(1);

  if (!existing) {
    throw new NotFoundError('Penugasan penulis tidak ditemukan.');
  }
  if (existing.status === 'COMPLETED' || existing.status === 'CANCELLED') {
    throw new ValidationError('Penugasan ini sudah selesai atau dibatalkan.');
  }

  const nextStatus =
    input.decision === 'DECLINE'
      ? 'CANCELLED'
      : input.decision === 'START' || input.decision === 'ACCEPT'
        ? 'IN_PROGRESS'
        : existing.status;

  const [updated] = await db
    .update(writerAssignments)
    .set({
      status: nextStatus,
      writerNotes: input.notes?.trim() || existing.writerNotes,
      updatedAt: new Date(),
    })
    .where(eq(writerAssignments.id, assignmentId))
    .returning();

  await notifyActiveStaffByPermission({
    requiredPermission: 'authors:manage',
    title: `Respons Penugasan (${existing.code})`,
    message: `Penulis memperbarui status penugasan "${existing.title}" menjadi ${nextStatus}.`,
    linkPath: '/admin',
  });

  await recordAuditLog({
    actorUserId: writerUserId,
    action: 'WRITER_ASSIGNMENT_RESPOND',
    entityType: 'WRITER_ASSIGNMENT',
    entityId: existing.id,
    req,
    metadata: { decision: input.decision, nextStatus },
  });

  return updated;
}

export async function submitWriterAssignmentWork(
  writerUserId: number,
  assignmentId: string,
  input: {
    title: string;
    fileAssetId: number;
    writerNote?: string | null;
  },
  req?: Request,
) {
  const [assignment] = await db
    .select()
    .from(writerAssignments)
    .where(
      and(
        eq(writerAssignments.id, assignmentId),
        eq(writerAssignments.writerUserId, writerUserId),
      ),
    )
    .limit(1);

  if (!assignment) {
    throw new NotFoundError('Penugasan tidak ditemukan pada akun Anda.');
  }

  const check = validateWriterSubmissionUpload({
    assignmentStatus: assignment.status,
    title: input.title,
    fileAssetId: input.fileAssetId,
  });
  if (!check.valid) {
    throw new ValidationError(check.error || 'Pengiriman draf tidak valid.');
  }

  const [asset] = await db
    .select()
    .from(fileAssets)
    .where(and(eq(fileAssets.id, input.fileAssetId), isNull(fileAssets.deletedAt)))
    .limit(1);
  if (!asset) throw new NotFoundError('Berkas unggahan tidak ditemukan.');
  if (asset.uploadedByUserId !== writerUserId) {
    throw new ForbiddenError('Anda hanya dapat melampirkan berkas yang Anda unggah sendiri.');
  }
  if (!isAllowedProjectDocumentFile(asset.originalName, asset.mimeType)) {
    throw new ValidationError('Format berkas draf harus PDF, DOCX, atau DOC.');
  }

  const existingVersions = await db
    .select()
    .from(writerSubmissions)
    .where(eq(writerSubmissions.assignmentId, assignment.id));
  const nextVersion = existingVersions.length + 1;

  const created = await db.transaction(async (tx) => {
    await tx
      .update(fileAssets)
      .set({ entityType: 'WRITER_SUBMISSION' })
      .where(eq(fileAssets.id, asset.id));

    const [sub] = await tx
      .insert(writerSubmissions)
      .values({
        assignmentId: assignment.id,
        writerUserId,
        versionNumber: nextVersion,
        title: input.title.trim(),
        fileAssetId: asset.id,
        writerNote: input.writerNote?.trim() || null,
        status: 'SUBMITTED',
      })
      .returning();

    await tx
      .update(writerAssignments)
      .set({
        status: 'SUBMITTED',
        updatedAt: new Date(),
      })
      .where(eq(writerAssignments.id, assignment.id));

    return sub;
  });

  await notifyActiveStaffByPermission({
    requiredPermission: 'authors:manage',
    title: `Draf Penugasan Baru (${assignment.code})`,
    message: `Penulis mengirim "${created.title}" (v${nextVersion}) untuk penugasan "${assignment.title}".`,
    linkPath: '/admin',
  });

  await recordAuditLog({
    actorUserId: writerUserId,
    action: 'WRITER_SUBMISSION_CREATE',
    entityType: 'WRITER_SUBMISSION',
    entityId: created.id,
    req,
    metadata: { assignmentCode: assignment.code, versionNumber: nextVersion },
  });

  return created;
}

export async function getWriterPortfolio(writerUserId: number) {
  await ensureSeeded();
  const [publishedBooks, completedAssignments, publishedArticles, writerProfile] =
    await Promise.all([
      db
        .select()
        .from(books)
        .where(and(eq(books.authorUserId, writerUserId), isNull(books.deletedAt)))
        .orderBy(desc(books.createdAt)),
      db
        .select()
        .from(writerAssignments)
        .where(eq(writerAssignments.writerUserId, writerUserId))
        .orderBy(desc(writerAssignments.updatedAt)),
      db
        .select()
        .from(articles)
        .where(and(eq(articles.authorUserId, writerUserId), isNull(articles.deletedAt)))
        .orderBy(desc(articles.createdAt)),
      db
        .select()
        .from(writerProfiles)
        .where(eq(writerProfiles.userId, writerUserId))
        .limit(1),
    ]);

  return {
    writerProfile: writerProfile[0] ?? null,
    publishedBooks: publishedBooks.filter((b) => b.isPublished),
    completedAssignments: completedAssignments.filter((a) =>
      ['APPROVED', 'COMPLETED'].includes(a.status),
    ),
    articles: publishedArticles,
  };
}

export async function getWriterFinanceSummary(writerUserId: number) {
  await ensureSeeded();
  await ensureAuthorPortalSeeded();

  const [assignmentRows, ledgerRows, statementRows] = await Promise.all([
    db
      .select()
      .from(writerAssignments)
      .where(eq(writerAssignments.writerUserId, writerUserId))
      .orderBy(desc(writerAssignments.createdAt)),
    db
      .select()
      .from(royaltyLedger)
      .where(eq(royaltyLedger.authorUserId, writerUserId))
      .orderBy(desc(royaltyLedger.createdAt)),
    db
      .select()
      .from(royaltyStatements)
      .where(eq(royaltyStatements.authorUserId, writerUserId))
      .orderBy(desc(royaltyStatements.createdAt)),
  ]);

  const summary = computeWriterEarningsSummary(
    assignmentRows.map((a) => ({
      honorariumIdr: a.honorariumIdr,
      commissionAmountIdr: a.commissionAmountIdr,
      honorariumStatus: a.honorariumStatus,
    })),
    ledgerRows.map((l) => ({
      amountIdr: l.royaltyAmountIdr,
      status: l.payoutStatus,
    })),
  );

  return {
    summary,
    assignments: assignmentRows,
    royaltyLedger: ledgerRows,
    royaltyStatements: statementRows,
  };
}

// ============================================================
// C. ADMIN: CUSTOMERS, CONSULTATIONS, SUPPORT & MANUAL SERVICE ORDER
// ============================================================
export async function adminListCustomersWithSummary() {
  await ensureSeeded();
  const [allUsers, custProfiles, allSr, allOrders, allConsults, allSupport, allScouting] =
    await Promise.all([
      db
        .select()
        .from(users)
        .where(isNull(users.deletedAt))
        .orderBy(desc(users.createdAt)),
      db.select().from(customerProfiles),
      db.select().from(serviceRequests).where(isNull(serviceRequests.deletedAt)),
      db.select().from(orders).where(isNull(orders.deletedAt)),
      db
        .select()
        .from(customerConsultations)
        .orderBy(desc(customerConsultations.createdAt)),
      db.select().from(supportMessages).orderBy(desc(supportMessages.createdAt)),
      db.select().from(writerScouting).orderBy(desc(writerScouting.createdAt)),
    ]);

  const profileMap = new Map(custProfiles.map((p) => [p.userId, p]));
  const customerUsers = allUsers.filter((u) => resolveAccountType(u) === 'CUSTOMER');
  const customerMap = new Map(customerUsers.map((u) => [u.id, u]));

  const customers = customerUsers.map((u) => {
    const profile = profileMap.get(u.id) ?? null;
    const srCount = allSr.filter((s) => s.customerUserId === u.id).length;
    const orderCount = allOrders.filter((o) => o.userId === u.id).length;
    const consultationCount = allConsults.filter(
      (c) => c.customerUserId === u.id,
    ).length;
    const openSupportCount = allSupport.filter(
      (s) => s.customerUserId === u.id && s.status !== 'CLOSED',
    ).length;
    const scouting =
      allScouting.find((sc) => sc.customerUserId === u.id) ?? null;

    return {
      ...sanitizePublicUser(u),
      profile,
      stats: {
        serviceRequestsCount: srCount,
        bookOrdersCount: orderCount,
        consultationsCount: consultationCount,
        openSupportCount,
      },
      scoutingStatus: scouting?.status ?? null,
    };
  });

  const consultations = allConsults.map((c) => ({
    ...c,
    customerName: customerMap.get(c.customerUserId)?.name ?? `Pelanggan #${c.customerUserId}`,
    customerEmail: customerMap.get(c.customerUserId)?.email ?? null,
  }));

  const supportTickets = allSupport.map((s) => ({
    ...s,
    customerName: customerMap.get(s.customerUserId)?.name ?? `Pelanggan #${s.customerUserId}`,
    customerEmail: customerMap.get(s.customerUserId)?.email ?? null,
  }));

  return { customers, consultations, supportTickets };
}

export async function adminGetCustomerDetail(customerId: number) {
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, customerId), isNull(users.deletedAt)))
    .limit(1);
  if (!user || resolveAccountType(user) !== 'CUSTOMER') {
    throw new NotFoundError('Akun pelanggan tidak ditemukan.');
  }

  const [
    profileRows,
    srRows,
    projectRows,
    orderRows,
    consultRows,
    supportRows,
    certRows,
  ] = await Promise.all([
    db
      .select()
      .from(customerProfiles)
      .where(eq(customerProfiles.userId, customerId))
      .limit(1),
    db
      .select()
      .from(serviceRequests)
      .where(
        and(eq(serviceRequests.customerUserId, customerId), isNull(serviceRequests.deletedAt)),
      )
      .orderBy(desc(serviceRequests.createdAt)),
    db
      .select()
      .from(clientProjects)
      .where(eq(clientProjects.customerUserId, customerId))
      .orderBy(desc(clientProjects.updatedAt)),
    db
      .select()
      .from(orders)
      .where(and(eq(orders.userId, customerId), isNull(orders.deletedAt)))
      .orderBy(desc(orders.createdAt)),
    db
      .select()
      .from(customerConsultations)
      .where(eq(customerConsultations.customerUserId, customerId))
      .orderBy(desc(customerConsultations.createdAt)),
    db
      .select()
      .from(supportMessages)
      .where(eq(supportMessages.customerUserId, customerId))
      .orderBy(desc(supportMessages.createdAt)),
    db
      .select()
      .from(certificates)
      .where(eq(certificates.recipientUserId, customerId))
      .orderBy(desc(certificates.createdAt)),
  ]);

  return {
    customer: sanitizePublicUser(user),
    profile: profileRows[0] ?? null,
    serviceRequests: srRows,
    clientProjects: projectRows,
    orders: orderRows,
    consultations: consultRows,
    supportMessages: supportRows,
    certificates: certRows,
  };
}

export async function adminReplyConsultation(
  consultationId: string,
  input: {
    adminReply: string;
    status: 'IN_REVIEW' | 'REPLIED' | 'CONVERTED' | 'CLOSED';
  },
  actor: { id: number; name: string },
  req?: Request,
) {
  const [existing] = await db
    .select()
    .from(customerConsultations)
    .where(eq(customerConsultations.id, consultationId))
    .limit(1);
  if (!existing) throw new NotFoundError('Data konsultasi tidak ditemukan.');

  const [updated] = await db
    .update(customerConsultations)
    .set({
      adminReply: input.adminReply.trim(),
      status: input.status,
      repliedByUserId: actor.id,
      repliedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(customerConsultations.id, consultationId))
    .returning();

  await notifyUser({
    userId: existing.customerUserId,
    title: `Balasan Konsultasi (${existing.code})`,
    message: `Tim Limena menanggapi konsultasi "${existing.publishingNeed}": ${input.adminReply.trim().slice(0, 140)}`,
    linkPath: '/portal/pelanggan',
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'CONSULTATION_REPLY',
    entityType: 'CUSTOMER_CONSULTATION',
    entityId: existing.id,
    req,
    metadata: { status: input.status },
  });

  return updated;
}

export async function adminReplySupportMessage(
  supportId: string,
  input: {
    adminReply: string;
    status: 'REPLIED' | 'CLOSED';
  },
  actor: { id: number; name: string },
  req?: Request,
) {
  const [existing] = await db
    .select()
    .from(supportMessages)
    .where(eq(supportMessages.id, supportId))
    .limit(1);
  if (!existing) throw new NotFoundError('Tiket bantuan tidak ditemukan.');

  const [updated] = await db
    .update(supportMessages)
    .set({
      adminReply: input.adminReply.trim(),
      status: input.status,
      repliedByUserId: actor.id,
      repliedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(supportMessages.id, supportId))
    .returning();

  await notifyUser({
    userId: existing.customerUserId,
    title: `Balasan Bantuan (${existing.code})`,
    message: `Admin membalas tiket "${existing.subject}": ${input.adminReply.trim().slice(0, 140)}`,
    linkPath: '/portal/pelanggan',
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'SUPPORT_MESSAGE_REPLY',
    entityType: 'SUPPORT_MESSAGE',
    entityId: existing.id,
    req,
    metadata: { status: input.status },
  });

  return updated;
}

export async function adminCreateManualServiceOrder(
  input: {
    customerUserId: number;
    serviceId: number;
    packageId?: string | null;
    projectTitle: string;
    requirements: string;
    wordCountEstimate?: number | null;
    pageCountEstimate?: number | null;
    agreedAmountIdr: number;
    targetDeadline?: string | null;
    revisionLimit?: number;
  },
  actor: { id: number; name: string },
  req?: Request,
) {
  await ensureSeeded();
  const [customer] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, input.customerUserId), isNull(users.deletedAt)))
    .limit(1);
  if (!customer || resolveAccountType(customer) !== 'CUSTOMER') {
    throw new ValidationError('Pelanggan harus berasal dari akun CUSTOMER aktif.');
  }

  const [service] = await db
    .select()
    .from(servicesCatalog)
    .where(eq(servicesCatalog.id, input.serviceId))
    .limit(1);
  if (!service) throw new NotFoundError('Layanan Limena Karya tidak ditemukan.');

  let pkgName = '';
  if (input.packageId) {
    const [pkg] = await db
      .select()
      .from(servicePackages)
      .where(eq(servicePackages.id, input.packageId))
      .limit(1);
    if (pkg) pkgName = pkg.name;
  }

  const dueDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  const created = await db.transaction(async (tx) => {
    const [sr] = await tx
      .insert(serviceRequests)
      .values({
        code: makeOpCode('REQ'),
        customerUserId: customer.id,
        serviceId: service.id,
        packageId: input.packageId ?? null,
        contactName: customer.name,
        contactEmail: customer.email,
        contactPhone: customer.phone ?? null,
        projectTitle: input.projectTitle.trim(),
        requirements: input.requirements.trim(),
        wordCountEstimate: input.wordCountEstimate ?? null,
        pageCountEstimate: input.pageCountEstimate ?? null,
        targetDeadline: input.targetDeadline?.trim() || null,
        workflowStage: 'PROJECT_ACTIVE',
        status: 'IN_PROGRESS',
        adminNotes: `Pesanan dibuat manual oleh ${actor.name}${pkgName ? ` (${pkgName})` : ''}.`,
      })
      .returning();

    const [contract] = await tx
      .insert(contracts)
      .values({
        code: makeOpCode('CTR'),
        type: 'KARYA_SERVICE',
        userId: customer.id,
        serviceRequestId: sr.id,
        title: `Kontrak Layanan: ${input.projectTitle.trim()}`,
        termsSummary: `Pelaksanaan layanan ${service.name}${pkgName ? ` — ${pkgName}` : ''} dengan nilai disepakati Rp${input.agreedAmountIdr.toLocaleString('id-ID')}.`,
        totalValueIdr: input.agreedAmountIdr,
        approvalStatus: 'APPROVED',
        status: 'ACTIVE',
      })
      .returning();

    const [invoice] = await tx
      .insert(invoices)
      .values({
        code: makeOpCode('INV'),
        userId: customer.id,
        sourceType: 'KARYA_SERVICE',
        serviceRequestId: sr.id,
        amountIdr: input.agreedAmountIdr,
        status: 'UNPAID',
        dueDate,
      })
      .returning();

    const [project] = await tx
      .insert(clientProjects)
      .values({
        code: makeOpCode('PRJ'),
        serviceRequestId: sr.id,
        customerUserId: customer.id,
        title: input.projectTitle.trim(),
        status: 'ACTIVE',
        progressStage: 'ORDER_RECEIVED',
        progressPct: 10,
        briefSummary: input.requirements.trim(),
        revisionLimit: input.revisionLimit ?? 2,
        revisionsUsed: 0,
        startedAt: new Date(),
      })
      .returning();

    await tx.insert(serviceWorkflowLogs).values({
      serviceRequestId: sr.id,
      actorUserId: actor.id,
      actorLabel: actor.name,
      fromStatus: null,
      toStatus: 'IN_PROGRESS',
      stage: 'ORDER_RECEIVED',
      note: 'Pesanan manual dibuat oleh Admin beserta kontrak, invoice, dan proyek aktif.',
    });

    return { serviceRequest: sr, contract, invoice, clientProject: project };
  });

  await notifyUser({
    userId: customer.id,
    title: `Pesanan Layanan Dibuat (${created.serviceRequest.code})`,
    message: `Pesanan "${input.projectTitle.trim()}" telah dibuat dengan invoice ${created.invoice.code}. Silakan cek Portal Pelanggan.`,
    linkPath: '/portal/pelanggan',
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'ADMIN_MANUAL_SERVICE_ORDER_CREATE',
    entityType: 'SERVICE_REQUEST',
    entityId: created.serviceRequest.id,
    req,
    metadata: {
      code: created.serviceRequest.code,
      customerUserId: customer.id,
      amountIdr: input.agreedAmountIdr,
    },
  });

  return created;
}

// ============================================================
// D. ADMIN: WRITER SCOUTING PIPELINE (CUSTOMER -> NEW SEPARATE WRITER ACCOUNT)
// ============================================================
export async function adminListScouting() {
  const [rows, userRows, srRows] = await Promise.all([
    db.select().from(writerScouting).orderBy(desc(writerScouting.createdAt)),
    db.select().from(users).where(isNull(users.deletedAt)),
    db.select().from(serviceRequests).where(isNull(serviceRequests.deletedAt)),
  ]);

  const userMap = new Map(userRows.map((u) => [u.id, sanitizePublicUser(u)]));
  const srMap = new Map(srRows.map((s) => [s.id, s]));

  return rows.map((row) => ({
    ...row,
    customer: userMap.get(row.customerUserId) ?? null,
    convertedWriter: row.convertedWriterUserId
      ? userMap.get(row.convertedWriterUserId) ?? null
      : null,
    serviceRequest: row.serviceRequestId
      ? srMap.get(row.serviceRequestId) ?? null
      : null,
  }));
}

export async function adminCreateScoutingCandidate(
  input: {
    customerUserId: number;
    serviceRequestId?: number | null;
    sourceProjectTitle: string;
    writingSampleNotes?: string | null;
  },
  actor: { id: number; name: string },
  req?: Request,
) {
  const [customer] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, input.customerUserId), isNull(users.deletedAt)))
    .limit(1);
  if (!customer || resolveAccountType(customer) !== 'CUSTOMER') {
    throw new ValidationError('Kandidat scouting hanya dapat dipilih dari akun CUSTOMER.');
  }

  const [created] = await db
    .insert(writerScouting)
    .values({
      code: makeOpCode('SCT'),
      customerUserId: customer.id,
      serviceRequestId: input.serviceRequestId ?? null,
      sourceProjectTitle: input.sourceProjectTitle.trim(),
      writingSampleNotes: input.writingSampleNotes?.trim() || null,
      status: 'IDENTIFIED',
      createdByUserId: actor.id,
    })
    .returning();

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'SCOUTING_IDENTIFY',
    entityType: 'WRITER_SCOUTING',
    entityId: created.id,
    req,
    metadata: { code: created.code, customerUserId: customer.id },
  });

  return created;
}

export async function adminUpdateScoutingStage(
  scoutingId: string,
  input: {
    status: ScoutingStatus;
    writingSampleNotes?: string | null;
    evaluationScore?: number | null;
    evaluationNotes?: string | null;
    offerTitle?: string | null;
    offerSummary?: string | null;
    offeredCompensationIdr?: number | null;
    customerResponseNote?: string | null;
  },
  actor: { id: number; name: string },
  req?: Request,
) {
  const [existing] = await db
    .select()
    .from(writerScouting)
    .where(eq(writerScouting.id, scoutingId))
    .limit(1);
  if (!existing) throw new NotFoundError('Data scouting tidak ditemukan.');

  const transitionCheck = validateScoutingTransition(existing.status, input.status);
  if (!transitionCheck.valid) {
    throw new ValidationError(transitionCheck.error || 'Transisi status scouting tidak valid.');
  }

  const patch: Partial<typeof writerScouting.$inferInsert> = {
    status: input.status,
    updatedAt: new Date(),
  };
  if (input.writingSampleNotes !== undefined) {
    patch.writingSampleNotes = input.writingSampleNotes?.trim() || null;
  }
  if (input.evaluationScore !== undefined) {
    patch.evaluationScore = input.evaluationScore ?? null;
    patch.evaluatedByUserId = actor.id;
  }
  if (input.evaluationNotes !== undefined) {
    patch.evaluationNotes = input.evaluationNotes?.trim() || null;
    patch.evaluatedByUserId = actor.id;
  }
  if (input.offerTitle !== undefined) patch.offerTitle = input.offerTitle?.trim() || null;
  if (input.offerSummary !== undefined) patch.offerSummary = input.offerSummary?.trim() || null;
  if (input.offeredCompensationIdr !== undefined) {
    patch.offeredCompensationIdr = input.offeredCompensationIdr ?? null;
  }
  if (input.status === 'OFFERED') {
    patch.offeredByUserId = actor.id;
    patch.offeredAt = new Date();
  }
  if (input.customerResponseNote !== undefined) {
    patch.customerResponseNote = input.customerResponseNote?.trim() || null;
  }
  if (input.status === 'ACCEPTED' || input.status === 'REJECTED') {
    patch.respondedAt = new Date();
  }

  const [updated] = await db
    .update(writerScouting)
    .set(patch)
    .where(eq(writerScouting.id, scoutingId))
    .returning();

  if (input.status === 'OFFERED') {
    await notifyUser({
      userId: existing.customerUserId,
      title: `Penawaran Kemitraan Penulis Limena (${existing.code})`,
      message: `Redaksi tertarik dengan kualitas tulisan Anda pada "${existing.sourceProjectTitle}" dan mengundang Anda bergabung sebagai Penulis Limena.`,
      linkPath: '/portal/pelanggan',
    });
  }

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'SCOUTING_STAGE_UPDATE',
    entityType: 'WRITER_SCOUTING',
    entityId: existing.id,
    req,
    metadata: { from: existing.status, to: input.status },
  });

  return updated;
}

export async function adminProvisionWriterFromScouting(
  scoutingId: string,
  input: {
    name: string;
    writerEmail: string;
    penName?: string;
    phone?: string | null;
    expertise?: string | null;
    genreFocus?: string | null;
    biography?: string | null;
    affiliation?: string | null;
    cooperationStatus?: 'CANDIDATE' | 'ACTIVE' | 'CONTRACTED';
  },
  actor: { id: number; name: string },
  req?: Request,
) {
  const [scouting] = await db
    .select()
    .from(writerScouting)
    .where(eq(writerScouting.id, scoutingId))
    .limit(1);
  if (!scouting) throw new NotFoundError('Kandidat scouting tidak ditemukan.');

  if (scouting.convertedWriterUserId) {
    throw new AppError(
      'Kandidat scouting ini sudah dibuatkan akun Writer terpisah.',
      409,
      'WRITER_ALREADY_PROVISIONED',
    );
  }
  if (!['ACCEPTED', 'EVALUATED', 'OFFERED'].includes(scouting.status)) {
    throw new ValidationError(
      'Kandidat harus minimal dievaluasi atau menyetujui penawaran sebelum dibuatkan akun Writer.',
    );
  }

  const [customer] = await db
    .select()
    .from(users)
    .where(eq(users.id, scouting.customerUserId))
    .limit(1);
  if (!customer) throw new NotFoundError('Akun pelanggan sumber tidak ditemukan.');

  const emailCheck = validateSeparateWriterEmail(customer.email, input.writerEmail);
  if (!emailCheck.valid) {
    throw new AppError(
      emailCheck.error || 'Email Writer wajib berbeda dengan email Customer.',
      409,
      'EMAIL_BELONGS_TO_CUSTOMER',
    );
  }

  const created = await createWriterAccount(
    {
      name: input.name,
      email: normalizeEmail(input.writerEmail),
      penName: input.penName || input.name,
      phone: input.phone ?? customer.phone ?? null,
      expertise: input.expertise ?? null,
      genreFocus: input.genreFocus ?? null,
      biography: input.biography ?? null,
      affiliation: input.affiliation ?? null,
      cooperationStatus: input.cooperationStatus || 'ACTIVE',
    },
    actor.id,
    req,
  );

  const [updatedScouting] = await db
    .update(writerScouting)
    .set({
      status: 'ACTIVE_WRITER',
      convertedWriterUserId: created.user.id,
      respondedAt: scouting.respondedAt ?? new Date(),
      updatedAt: new Date(),
    })
    .where(eq(writerScouting.id, scouting.id))
    .returning();

  await notifyUser({
    userId: customer.id,
    title: 'Akun Penulis Resmi Anda Telah Diterbitkan',
    message: `Akun Penulis terpisah telah dibuat dengan email ${created.user.email}. Akun Customer Anda tetap aktif seperti biasa.`,
    linkPath: '/portal/pelanggan',
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'SCOUTING_PROVISION_WRITER',
    entityType: 'WRITER_SCOUTING',
    entityId: scouting.id,
    req,
    metadata: {
      customerUserId: customer.id,
      convertedWriterUserId: created.user.id,
      writerEmail: created.user.email,
    },
  });

  return {
    scouting: updatedScouting,
    writerAccount: created,
  };
}

// ============================================================
// E. ADMIN: WRITER ASSIGNMENTS, REVIEW & HONORARIUM PAYOUT
// ============================================================
export async function adminListWriterAssignments() {
  const [assignmentRows, submissionRows, userRows, assetRows] = await Promise.all([
    db.select().from(writerAssignments).orderBy(desc(writerAssignments.createdAt)),
    db.select().from(writerSubmissions).orderBy(desc(writerSubmissions.createdAt)),
    db.select().from(users).where(isNull(users.deletedAt)),
    db.select().from(fileAssets).where(isNull(fileAssets.deletedAt)),
  ]);

  const userMap = new Map(userRows.map((u) => [u.id, sanitizePublicUser(u)]));
  const assetMap = new Map(assetRows.map((a) => [a.id, a]));
  const writers = userRows
    .filter((u) => resolveAccountType(u) === 'WRITER' && u.isActive)
    .map((u) => sanitizePublicUser(u));

  const assignments = assignmentRows.map((a) => {
    const subs = submissionRows
      .filter((s) => s.assignmentId === a.id)
      .map((s) => {
        const asset = s.fileAssetId ? assetMap.get(s.fileAssetId) : undefined;
        return {
          ...s,
          fileAsset: asset
            ? {
                id: asset.id,
                originalName: asset.originalName,
                mimeType: asset.mimeType,
                sizeBytes: asset.sizeBytes,
                url: `/api/files/${asset.id}/content`,
              }
            : null,
        };
      });
    return {
      ...a,
      writer: userMap.get(a.writerUserId) ?? null,
      submissions: subs,
    };
  });

  return { assignments, writers };
}

export async function adminCreateWriterAssignment(
  input: {
    writerUserId: number;
    serviceRequestId?: number | null;
    productionJobId?: number | null;
    manuscriptId?: number | null;
    title: string;
    projectCategory: string;
    brief: string;
    targetWordCount?: number | null;
    targetPageCount?: number | null;
    deadline?: string | null;
    honorariumIdr: number;
    commissionPct?: number;
    commissionAmountIdr?: number;
  },
  actor: { id: number; name: string },
  req?: Request,
) {
  const [writer] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, input.writerUserId), isNull(users.deletedAt)))
    .limit(1);
  if (!writer || resolveAccountType(writer) !== 'WRITER') {
    throw new ValidationError('Penerima penugasan wajib berupa akun WRITER resmi.');
  }

  const [created] = await db
    .insert(writerAssignments)
    .values({
      code: makeOpCode('ASG'),
      writerUserId: writer.id,
      assignedByUserId: actor.id,
      serviceRequestId: input.serviceRequestId ?? null,
      productionJobId: input.productionJobId ?? null,
      manuscriptId: input.manuscriptId ?? null,
      title: input.title.trim(),
      projectCategory: input.projectCategory.trim().toUpperCase(),
      brief: input.brief.trim(),
      targetWordCount: input.targetWordCount ?? null,
      targetPageCount: input.targetPageCount ?? null,
      deadline: input.deadline?.trim() || null,
      honorariumIdr: Math.max(0, input.honorariumIdr),
      commissionPct: Math.max(0, input.commissionPct ?? 0),
      commissionAmountIdr: Math.max(0, input.commissionAmountIdr ?? 0),
      honorariumStatus: 'PENDING',
      status: 'ASSIGNED',
    })
    .returning();

  await notifyUser({
    userId: writer.id,
    title: `Penugasan Baru (${created.code})`,
    message: `Anda menerima penugasan "${created.title}" dengan deadline ${created.deadline || 'sesuai kesepakatan'}.`,
    linkPath: '/portal/penulis',
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'WRITER_ASSIGNMENT_CREATE',
    entityType: 'WRITER_ASSIGNMENT',
    entityId: created.id,
    req,
    metadata: { code: created.code, writerUserId: writer.id },
  });

  return created;
}

export async function adminReviewWriterSubmission(
  assignmentId: string,
  submissionId: string,
  input: {
    decision: 'APPROVE' | 'REQUEST_REVISION';
    feedback: string;
  },
  actor: { id: number; name: string },
  req?: Request,
) {
  const [assignment] = await db
    .select()
    .from(writerAssignments)
    .where(eq(writerAssignments.id, assignmentId))
    .limit(1);
  if (!assignment) throw new NotFoundError('Penugasan tidak ditemukan.');

  const [submission] = await db
    .select()
    .from(writerSubmissions)
    .where(
      and(
        eq(writerSubmissions.id, submissionId),
        eq(writerSubmissions.assignmentId, assignmentId),
      ),
    )
    .limit(1);
  if (!submission) throw new NotFoundError('Pengiriman draf tidak ditemukan.');

  const subStatus = input.decision === 'APPROVE' ? 'APPROVED' : 'REVISION_REQUESTED';
  const asgStatus = input.decision === 'APPROVE' ? 'COMPLETED' : 'REVISION_REQUESTED';
  const honorStatus =
    input.decision === 'APPROVE' && assignment.honorariumStatus === 'PENDING'
      ? 'APPROVED'
      : assignment.honorariumStatus;

  const updated = await db.transaction(async (tx) => {
    const [sub] = await tx
      .update(writerSubmissions)
      .set({
        status: subStatus,
        editorUserId: actor.id,
        editorFeedback: input.feedback.trim(),
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(writerSubmissions.id, submissionId))
      .returning();

    const [asg] = await tx
      .update(writerAssignments)
      .set({
        status: asgStatus,
        honorariumStatus: honorStatus,
        updatedAt: new Date(),
      })
      .where(eq(writerAssignments.id, assignmentId))
      .returning();

    return { submission: sub, assignment: asg };
  });

  await notifyUser({
    userId: assignment.writerUserId,
    title:
      input.decision === 'APPROVE'
        ? `Naskah Disetujui (${assignment.code})`
        : `Revisi Diperlukan (${assignment.code})`,
    message: `${actor.name} memberi catatan pada "${submission.title}": ${input.feedback.trim().slice(0, 140)}`,
    linkPath: '/portal/penulis',
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'WRITER_SUBMISSION_REVIEW',
    entityType: 'WRITER_SUBMISSION',
    entityId: submissionId,
    req,
    metadata: { assignmentCode: assignment.code, decision: input.decision },
  });

  return updated;
}

export async function adminPayWriterHonorarium(
  assignmentId: string,
  input: {
    paymentMethod: string;
    paymentReference?: string | null;
    notes?: string | null;
  },
  actor: { id: number; name: string },
  req?: Request,
) {
  const [assignment] = await db
    .select()
    .from(writerAssignments)
    .where(eq(writerAssignments.id, assignmentId))
    .limit(1);
  if (!assignment) throw new NotFoundError('Penugasan tidak ditemukan.');
  if (assignment.honorariumStatus === 'PAID') {
    throw new AppError('Honorarium penugasan ini sudah dicatat lunas.', 409, 'ALREADY_PAID');
  }

  const totalPayout =
    Math.max(0, assignment.honorariumIdr) + Math.max(0, assignment.commissionAmountIdr);

  const result = await db.transaction(async (tx) => {
    const [updatedAsg] = await tx
      .update(writerAssignments)
      .set({
        honorariumStatus: 'PAID',
        paidAt: new Date(),
        paymentMethod: input.paymentMethod.trim(),
        paymentReference: input.paymentReference?.trim() || null,
        updatedAt: new Date(),
      })
      .where(eq(writerAssignments.id, assignmentId))
      .returning();

    const [txRow] = await tx
      .insert(financialTransactions)
      .values({
        code: makeOpCode('FIN'),
        direction: 'EXPENSE',
        category: 'WRITER_HONORARIUM',
        title: `Honorarium Penulis (${assignment.code}): ${assignment.title}`,
        amountIdr: totalPayout,
        referenceType: 'WRITER_ASSIGNMENT',
        referenceId: assignment.id,
        recipientUserId: assignment.writerUserId,
        recordedByUserId: actor.id,
        transactionDate: todayIso(),
        status: 'PAID',
        notes: input.notes?.trim() || `Via ${input.paymentMethod.trim()}`,
      })
      .returning();

    return { assignment: updatedAsg, financialTransaction: txRow };
  });

  await notifyUser({
    userId: assignment.writerUserId,
    title: `Honorarium Dicairkan (${assignment.code})`,
    message: `Honorarium sebesar Rp${totalPayout.toLocaleString('id-ID')} untuk "${assignment.title}" telah ditransfer (${input.paymentMethod}).`,
    linkPath: '/portal/penulis',
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'WRITER_HONORARIUM_PAID',
    entityType: 'WRITER_ASSIGNMENT',
    entityId: assignment.id,
    req,
    metadata: { amountIdr: totalPayout, method: input.paymentMethod },
  });

  return result;
}

// ============================================================
// F. ADMIN: CERTIFICATES & FINANCIAL LEDGER
// ============================================================
export async function adminListCertificates() {
  const [certRows, userRows] = await Promise.all([
    db.select().from(certificates).orderBy(desc(certificates.createdAt)),
    db.select().from(users).where(isNull(users.deletedAt)),
  ]);
  const userMap = new Map(userRows.map((u) => [u.id, sanitizePublicUser(u)]));
  const recipients = userRows
    .filter((u) => ['CUSTOMER', 'WRITER'].includes(resolveAccountType(u)) && u.isActive)
    .map((u) => sanitizePublicUser(u));

  return {
    certificates: certRows.map((c) => ({
      ...c,
      recipient: userMap.get(c.recipientUserId) ?? null,
    })),
    recipients,
  };
}

export async function adminIssueCertificate(
  input: {
    recipientUserId: number;
    recipientName?: string;
    certificateType:
      | 'PUBLICATION_DIGITAL'
      | 'PUBLICATION_PHYSICAL'
      | 'HKI_COPYRIGHT'
      | 'WRITER_APPRECIATION';
    title: string;
    subtitle?: string | null;
    imprint: 'PUSTAKA' | 'KARYA';
    isbnOrHkiNumber?: string | null;
    serviceRequestId?: number | null;
    bookId?: number | null;
    clientProjectId?: string | null;
    templateStyle?: string;
    issueDate?: string;
    shippingAddress?: string | null;
    notes?: string | null;
  },
  actor: { id: number; name: string },
  req?: Request,
) {
  const [recipient] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, input.recipientUserId), isNull(users.deletedAt)))
    .limit(1);
  if (!recipient) throw new NotFoundError('Penerima sertifikat tidak ditemukan.');

  const certNumber = formatCertificateNumber(
    input.certificateType,
    new Date().getFullYear(),
    crypto.randomBytes(3).toString('hex'),
  );

  const [created] = await db
    .insert(certificates)
    .values({
      certificateNumber: certNumber,
      recipientUserId: recipient.id,
      recipientName: (input.recipientName || recipient.name).trim(),
      certificateType: input.certificateType,
      title: input.title.trim(),
      subtitle: input.subtitle?.trim() || null,
      imprint: input.imprint,
      isbnOrHkiNumber: input.isbnOrHkiNumber?.trim() || null,
      serviceRequestId: input.serviceRequestId ?? null,
      bookId: input.bookId ?? null,
      clientProjectId: input.clientProjectId ?? null,
      templateStyle: input.templateStyle || 'CLASSIC_OBSIDIAN',
      issueDate: input.issueDate || todayIso(),
      status: 'ISSUED',
      shippingAddress: input.shippingAddress?.trim() || null,
      issuedByUserId: actor.id,
      notes: input.notes?.trim() || null,
    })
    .returning();

  const acctType = resolveAccountType(recipient);
  await notifyUser({
    userId: recipient.id,
    title: `Sertifikat Diterbitkan (${certNumber})`,
    message: `Sertifikat "${created.title}" telah diterbitkan dan tersedia di portal Anda.`,
    linkPath: acctType === 'WRITER' ? '/portal/penulis' : '/portal/pelanggan',
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'CERTIFICATE_ISSUE',
    entityType: 'CERTIFICATE',
    entityId: created.id,
    req,
    metadata: { certificateNumber: certNumber, recipientUserId: recipient.id },
  });

  return created;
}

export async function adminUpdateCertificate(
  certId: string,
  input: {
    status: 'DRAFT' | 'ISSUED' | 'SHIPPED' | 'REVOKED';
    shippingTracking?: string | null;
    notes?: string | null;
  },
  actor: { id: number; name: string },
  req?: Request,
) {
  const [existing] = await db
    .select()
    .from(certificates)
    .where(eq(certificates.id, certId))
    .limit(1);
  if (!existing) throw new NotFoundError('Sertifikat tidak ditemukan.');

  const [updated] = await db
    .update(certificates)
    .set({
      status: input.status,
      shippingTracking: input.shippingTracking?.trim() || existing.shippingTracking,
      notes: input.notes?.trim() || existing.notes,
      updatedAt: new Date(),
    })
    .where(eq(certificates.id, certId))
    .returning();

  await notifyUser({
    userId: existing.recipientUserId,
    title: `Pembaruan Sertifikat (${existing.certificateNumber})`,
    message: `Status sertifikat "${existing.title}" diperbarui menjadi ${input.status}${input.shippingTracking ? ` (Resi: ${input.shippingTracking})` : ''}.`,
    linkPath: '/portal/pelanggan',
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'CERTIFICATE_UPDATE',
    entityType: 'CERTIFICATE',
    entityId: certId,
    req,
    metadata: { status: input.status },
  });

  return updated;
}

export async function adminGetFinanceLedger() {
  await ensureSeeded();
  const [txRows, invoiceRows, assignmentRows, userRows] = await Promise.all([
    db
      .select()
      .from(financialTransactions)
      .orderBy(desc(financialTransactions.createdAt)),
    db.select().from(invoices).where(isNull(invoices.deletedAt)),
    db.select().from(writerAssignments).orderBy(desc(writerAssignments.createdAt)),
    db.select().from(users).where(isNull(users.deletedAt)),
  ]);

  const userMap = new Map(userRows.map((u) => [u.id, sanitizePublicUser(u)]));

  // Include verified paid invoices as virtual ledger view alongside manual/recorded transactions
  const ledgerSummary = computeFinanceLedgerSummary(
    txRows.map((t) => ({
      direction: t.direction,
      category: t.category,
      amountIdr: t.amountIdr,
      status: t.status,
    })),
  );

  const verifiedInvoicesTotalIdr = invoiceRows
    .filter((i) => i.status === 'PAID')
    .reduce((acc, i) => acc + i.amountIdr, 0);
  const pendingInvoicesTotalIdr = invoiceRows
    .filter((i) => ['UNPAID', 'WAITING_VERIFICATION'].includes(i.status))
    .reduce((acc, i) => acc + i.amountIdr, 0);

  return {
    summary: {
      ...ledgerSummary,
      verifiedInvoicesTotalIdr,
      pendingInvoicesTotalIdr,
      combinedRevenueIdr: ledgerSummary.totalIncomeIdr + verifiedInvoicesTotalIdr,
    },
    transactions: txRows.map((t) => ({
      ...t,
      recipient: t.recipientUserId ? userMap.get(t.recipientUserId) ?? null : null,
    })),
    pendingHonorariums: assignmentRows
      .filter((a) => a.honorariumStatus !== 'PAID')
      .map((a) => ({
        ...a,
        writer: userMap.get(a.writerUserId) ?? null,
      })),
  };
}

export async function adminCreateFinancialTransaction(
  input: {
    direction: 'INCOME' | 'EXPENSE';
    category:
      | 'ORDER_PAYMENT'
      | 'SERVICE_PAYMENT'
      | 'WRITER_HONORARIUM'
      | 'EDITOR_COMMISSION'
      | 'PRODUCTION_COST'
      | 'PRINTING_COST'
      | 'OPERATIONAL_FEE'
      | 'OTHER';
    title: string;
    amountIdr: number;
    recipientUserId?: number | null;
    transactionDate?: string;
    status?: 'RECORDED' | 'APPROVED' | 'PAID';
    notes?: string | null;
  },
  actor: { id: number; name: string },
  req?: Request,
) {
  const [created] = await db
    .insert(financialTransactions)
    .values({
      code: makeOpCode('FIN'),
      direction: input.direction,
      category: input.category,
      title: input.title.trim(),
      amountIdr: Math.max(0, input.amountIdr),
      recipientUserId: input.recipientUserId ?? null,
      recordedByUserId: actor.id,
      transactionDate: input.transactionDate || todayIso(),
      status: input.status || 'RECORDED',
      notes: input.notes?.trim() || null,
    })
    .returning();

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'FINANCE_TRANSACTION_CREATE',
    entityType: 'FINANCIAL_TRANSACTION',
    entityId: created.id,
    req,
    metadata: {
      code: created.code,
      direction: created.direction,
      amountIdr: created.amountIdr,
    },
  });

  return created;
}

export async function adminUpdateFinancialTransactionStatus(
  txId: string,
  status: 'RECORDED' | 'APPROVED' | 'PAID',
  actor: { id: number; name: string },
  req?: Request,
) {
  const [existing] = await db
    .select()
    .from(financialTransactions)
    .where(eq(financialTransactions.id, txId))
    .limit(1);
  if (!existing) throw new NotFoundError('Transaksi keuangan tidak ditemukan.');

  const [updated] = await db
    .update(financialTransactions)
    .set({
      status,
      updatedAt: new Date(),
    })
    .where(eq(financialTransactions.id, txId))
    .returning();

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'FINANCE_TRANSACTION_STATUS_UPDATE',
    entityType: 'FINANCIAL_TRANSACTION',
    entityId: txId,
    req,
    metadata: { from: existing.status, to: status },
  });

  return updated;
}

// ============================================================
// G. SUPERADMIN EXECUTIVE OVERVIEW, SYSTEM CONFIG, MONITORING & BACKUP
// ============================================================
const DEFAULT_SYSTEM_CONFIG = {
  allowCustomerRegistration: true,
  requireAdminTwoFactor: true,
  maintenanceMode: false,
  defaultPustakaRoyaltyPct: 15,
  defaultKaryaRevisionLimit: 2,
  supportEmail: 'redaksi@limena.id',
  supportWhatsapp: '+62 811-0000-2026',
  announcementBanner: '',
};

export async function getSuperadminSystemConfig() {
  const [row] = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, 'system_settings'))
    .limit(1);
  return {
    ...DEFAULT_SYSTEM_CONFIG,
    ...((row?.value as Record<string, unknown> | undefined) ?? {}),
  };
}

export async function updateSuperadminSystemConfig(
  input: Partial<typeof DEFAULT_SYSTEM_CONFIG>,
  actorId: number,
  req?: Request,
) {
  const current = await getSuperadminSystemConfig();
  const next = {
    ...current,
    ...input,
  };

  const [existing] = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, 'system_settings'))
    .limit(1);

  if (existing) {
    await db
      .update(siteSettings)
      .set({ value: next, updatedAt: new Date() })
      .where(eq(siteSettings.key, 'system_settings'));
  } else {
    await db.insert(siteSettings).values({
      key: 'system_settings',
      value: next,
    });
  }

  await recordAuditLog({
    actorUserId: actorId,
    action: 'SUPERADMIN_SYSTEM_CONFIG_UPDATE',
    entityType: 'SITE_SETTINGS',
    entityId: 'system_settings',
    req,
    metadata: { updatedKeys: Object.keys(input) },
  });

  return next;
}

export async function getSuperadminExecutiveOverview() {
  await ensureSeeded();
  const [
    allUsers,
    allOrders,
    allServiceRequests,
    allProjects,
    allInvoices,
    allManuscripts,
    allProduction,
    allScouting,
    allAssignments,
    allCertificates,
    allFinanceTx,
    allConsultations,
    allSupport,
  ] = await Promise.all([
    db.select().from(users).where(isNull(users.deletedAt)),
    db.select().from(orders).where(isNull(orders.deletedAt)),
    db.select().from(serviceRequests).where(isNull(serviceRequests.deletedAt)),
    db.select().from(clientProjects),
    db.select().from(invoices).where(isNull(invoices.deletedAt)),
    db.select().from(manuscripts).where(isNull(manuscripts.deletedAt)),
    db.select().from(productionJobs).where(isNull(productionJobs.deletedAt)),
    db.select().from(writerScouting),
    db.select().from(writerAssignments),
    db.select().from(certificates),
    db.select().from(financialTransactions),
    db.select().from(customerConsultations),
    db.select().from(supportMessages),
  ]);

  const countsByType = {
    CUSTOMER: allUsers.filter((u) => resolveAccountType(u) === 'CUSTOMER').length,
    WRITER: allUsers.filter((u) => resolveAccountType(u) === 'WRITER').length,
    ADMIN: allUsers.filter((u) => resolveAccountType(u) === 'ADMIN').length,
    SUPERADMIN: allUsers.filter((u) => resolveAccountType(u) === 'SUPERADMIN').length,
  };

  const paidRevenueIdr =
    allInvoices
      .filter((i) => i.status === 'PAID')
      .reduce((sum, i) => sum + i.amountIdr, 0) +
    allFinanceTx
      .filter((t) => t.direction === 'INCOME')
      .reduce((sum, t) => sum + t.amountIdr, 0);

  const expensesIdr = allFinanceTx
    .filter((t) => t.direction === 'EXPENSE')
    .reduce((sum, t) => sum + t.amountIdr, 0);

  const unpaidInvoicesIdr = allInvoices
    .filter((i) => ['UNPAID', 'WAITING_VERIFICATION'].includes(i.status))
    .reduce((sum, i) => sum + i.amountIdr, 0);

  return {
    accounts: countsByType,
    totalUsers: allUsers.length,
    migrationReviewCount: allUsers.filter((u) => Boolean(u.requiresReview)).length,
    booksOrdersCount: allOrders.length,
    serviceOrdersCount: allServiceRequests.length,
    activeProjectsCount: allProjects.filter((p) => p.status !== 'COMPLETED').length,
    completedProjectsCount: allProjects.filter((p) => p.status === 'COMPLETED').length,
    manuscriptsCount: allManuscripts.length,
    activeProductionCount: allProduction.filter(
      (p) => p.publicationStatus !== 'PUBLISHED',
    ).length,
    scoutingCount: allScouting.length,
    writerAssignmentsCount: allAssignments.length,
    certificatesIssuedCount: allCertificates.length,
    openConsultationsCount: allConsultations.filter((c) => c.status === 'NEW').length,
    openSupportCount: allSupport.filter((s) => s.status !== 'CLOSED').length,
    finance: {
      paidRevenueIdr,
      expensesIdr,
      netRevenueIdr: paidRevenueIdr - expensesIdr,
      unpaidInvoicesIdr,
    },
  };
}

export async function getSuperadminMonitoringData() {
  const [sessions, recentLogs, allUsers] = await Promise.all([
    db
      .select()
      .from(loginSessions)
      .orderBy(desc(loginSessions.createdAt))
      .limit(40),
    db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(50),
    db.select().from(users).where(isNull(users.deletedAt)),
  ]);

  const userMap = new Map(allUsers.map((u) => [u.id, sanitizePublicUser(u)]));
  const now = Date.now();
  const activeSessions = sessions.filter(
    (s) => !s.revokedAt && new Date(s.expiresAt).getTime() > now,
  );
  const failedAuthEvents = recentLogs.filter(
    (l) =>
      l.action.includes('FAILED') ||
      l.action.includes('DENIED') ||
      l.action.includes('REVOKED'),
  );

  return {
    health: {
      databaseConnected: true,
      storageMode: 'object_storage_local',
      serverTimeIso: new Date().toISOString(),
      activeSessionCount: activeSessions.length,
      recentSecurityAlertsCount: failedAuthEvents.length,
    },
    sessions: sessions.map((s) => ({
      ...s,
      isActive: !s.revokedAt && new Date(s.expiresAt).getTime() > now,
      user: userMap.get(s.userId) ?? null,
    })),
    securityEvents: failedAuthEvents.map((l) => ({
      ...l,
      actor: l.actorUserId ? userMap.get(l.actorUserId) ?? null : null,
    })),
  };
}

export async function exportSuperadminBackup(actorId: number, req?: Request) {
  const [
    userRows,
    custProfileRows,
    writerProfileRows,
    bookRows,
    orderRows,
    srRows,
    projectRows,
    contractRows,
    invoiceRows,
    paymentRows,
    manuscriptRows,
    scoutingRows,
    assignmentRows,
    certificateRows,
    financeRows,
    articleRows,
    settingsRows,
  ] = await Promise.all([
    db.select().from(users),
    db.select().from(customerProfiles),
    db.select().from(writerProfiles),
    db.select().from(books),
    db.select().from(orders),
    db.select().from(serviceRequests),
    db.select().from(clientProjects),
    db.select().from(contracts),
    db.select().from(invoices),
    db.select().from(payments),
    db.select().from(manuscripts),
    db.select().from(writerScouting),
    db.select().from(writerAssignments),
    db.select().from(certificates),
    db.select().from(financialTransactions),
    db.select().from(articles),
    db.select().from(siteSettings),
  ]);

  await recordAuditLog({
    actorUserId: actorId,
    action: 'SUPERADMIN_BACKUP_EXPORT',
    entityType: 'SYSTEM_BACKUP',
    entityId: 'full-snapshot',
    req,
    metadata: {
      exportedAt: new Date().toISOString(),
      usersCount: userRows.length,
      ordersCount: orderRows.length,
      serviceRequestsCount: srRows.length,
    },
  });

  return {
    exportedAt: new Date().toISOString(),
    exportedByUserId: actorId,
    version: 'limena-backup-v2',
    data: {
      users: userRows.map((u) => sanitizePublicUser(u)),
      customerProfiles: custProfileRows,
      writerProfiles: writerProfileRows,
      books: bookRows,
      orders: orderRows,
      serviceRequests: srRows,
      clientProjects: projectRows,
      contracts: contractRows,
      invoices: invoiceRows,
      payments: paymentRows,
      manuscripts: manuscriptRows,
      writerScouting: scoutingRows,
      writerAssignments: assignmentRows,
      certificates: certificateRows,
      financialTransactions: financeRows,
      articles: articleRows,
      siteSettings: settingsRows,
    },
  };
}
