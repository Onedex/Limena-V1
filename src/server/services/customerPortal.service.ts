import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Request } from 'express';
import { and, desc, eq, inArray, isNull, or } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  certificates,
  clientProjects,
  contracts,
  contractVersions,
  customerConsultations,
  fileAssets,
  invoices,
  notifications,
  orders,
  paymentEvents,
  payments,
  projectDeliverables,
  projectDocuments,
  projectMessages,
  quotationItems,
  quotations,
  serviceRequests,
  servicesCatalog,
  serviceWorkflowLogs,
  supportMessages,
  users,
} from '../../db/schema.ts';
import { ensureSeeded } from '../../db/seed.ts';
import { ensureLimenaKaryaCatalogSeeded } from '../../db/seedLimenaKarya.ts';
import {
  canAccessPrivateProjectAsset,
  getProgressPctForStage,
  getProjectProgressStageMeta,
  type ExtendedProjectStage,
  type ProjectProgressStage,
  validateDeliverableResponse,
} from '../../lib/customerPortalDomain.ts';
import { mapRequestStatusToWorkflowStage } from '../../lib/karyaDomain.ts';
import { AppError, ForbiddenError, NotFoundError } from '../../lib/errors.ts';
import { recordAuditLog } from '../middleware/security.ts';

async function ensureReady() {
  await ensureSeeded();
  await ensureLimenaKaryaCatalogSeeded();
}

function isAuthorizedStaff(actor: { role: string; permissions?: readonly string[] }): boolean {
  if (actor.role === 'ADMIN') return true;
  if (actor.role === 'EDITOR') return true;
  const perms = actor.permissions ?? [];
  return perms.some((p) =>
    ['quotations:issue', 'production:read', 'production:update', 'payments:verify'].includes(p),
  );
}

async function assertProjectAccess(
  projectId: string,
  actor: { id: number; role: string; permissions?: readonly string[] },
) {
  const [project] = await db
    .select()
    .from(clientProjects)
    .where(eq(clientProjects.id, projectId))
    .limit(1);

  if (!project) {
    throw new NotFoundError('Proyek tidak ditemukan.');
  }

  if (project.customerUserId !== actor.id && !isAuthorizedStaff(actor)) {
    throw new ForbiddenError('Anda tidak memiliki akses ke proyek ini.');
  }

  return project;
}

export async function getCustomerDashboard(userId: number) {
  await ensureReady();

  const [
    userRequests,
    userProjects,
    userInvoices,
    userContracts,
    userNotifications,
    userBookOrders,
    userConsultations,
    userSupport,
    userCertificates,
  ] = await Promise.all([
    db
      .select({
        request: serviceRequests,
        serviceName: servicesCatalog.name,
        serviceCode: servicesCatalog.code,
      })
      .from(serviceRequests)
      .innerJoin(servicesCatalog, eq(serviceRequests.serviceId, servicesCatalog.id))
      .where(
        and(
          eq(serviceRequests.customerUserId, userId),
          isNull(serviceRequests.deletedAt),
        ),
      )
      .orderBy(desc(serviceRequests.createdAt)),
    db
      .select()
      .from(clientProjects)
      .where(eq(clientProjects.customerUserId, userId))
      .orderBy(desc(clientProjects.updatedAt)),
    db
      .select()
      .from(invoices)
      .where(and(eq(invoices.userId, userId), isNull(invoices.deletedAt)))
      .orderBy(desc(invoices.createdAt)),
    db
      .select()
      .from(contracts)
      .where(and(eq(contracts.userId, userId), isNull(contracts.deletedAt)))
      .orderBy(desc(contracts.createdAt)),
    db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(20),
    db
      .select()
      .from(orders)
      .where(and(eq(orders.userId, userId), isNull(orders.deletedAt))),
    db
      .select()
      .from(customerConsultations)
      .where(eq(customerConsultations.customerUserId, userId)),
    db
      .select()
      .from(supportMessages)
      .where(eq(supportMessages.customerUserId, userId)),
    db
      .select()
      .from(certificates)
      .where(eq(certificates.recipientUserId, userId)),
  ]);

  const requestIds = userRequests.map((r) => r.request.id);
  const projectIds = userProjects.map((p) => p.id);
  const invoiceIds = userInvoices.map((i) => i.id);

  const [userQuotations, userDeliverables, userPayments] = await Promise.all([
    requestIds.length > 0
      ? db
          .select()
          .from(quotations)
          .where(inArray(quotations.serviceRequestId, requestIds))
          .orderBy(desc(quotations.createdAt))
      : Promise.resolve([]),
    projectIds.length > 0
      ? db
          .select()
          .from(projectDeliverables)
          .where(inArray(projectDeliverables.projectId, projectIds))
          .orderBy(desc(projectDeliverables.createdAt))
      : Promise.resolve([]),
    invoiceIds.length > 0
      ? db
          .select()
          .from(payments)
          .where(inArray(payments.invoiceId, invoiceIds))
          .orderBy(desc(payments.createdAt))
      : Promise.resolve([]),
  ]);

  const pendingQuotations = userQuotations.filter((q) => q.status === 'SENT');
  const pendingContracts = userContracts.filter(
    (c) => c.serviceRequestId && c.approvalStatus !== 'SIGNED',
  );
  const pendingDeliverables = userDeliverables.filter(
    (d) => d.status === 'PENDING_APPROVAL',
  );
  const unpaidInvoices = userInvoices.filter(
    (i) => i.status === 'UNPAID' || i.status === 'REJECTED',
  );
  const awaitingPaymentInvoices = userInvoices.filter(
    (i) => i.status === 'AWAITING_VERIFICATION',
  );
  const paidInvoices = userInvoices.filter((i) => i.status === 'PAID');

  const pendingApprovals = [
    ...pendingQuotations.map((q) => ({
      id: `quo-${q.id}`,
      type: 'QUOTATION' as const,
      title: `Quotation ${q.code}`,
      subtitle: `Penawaran sebesar Rp ${q.amountIdr.toLocaleString('id-ID')} menunggu keputusan Anda.`,
      linkTab: 'quotations' as const,
      createdAt: q.createdAt,
    })),
    ...pendingContracts.map((c) => ({
      id: `ctr-${c.id}`,
      type: 'CONTRACT' as const,
      title: `Kontrak ${c.code} (v${c.versionNumber})`,
      subtitle: `${c.title} menunggu tinjauan & tanda tangan digital.`,
      linkTab: 'contracts' as const,
      createdAt: c.createdAt,
    })),
    ...pendingDeliverables.map((d) => {
      const proj = userProjects.find((p) => p.id === d.projectId);
      return {
        id: `del-${d.id}`,
        type: 'DELIVERABLE' as const,
        title: `Hasil Kerja: ${d.title} (${d.versionLabel})`,
        subtitle: `Proyek "${proj?.title ?? '-'}" menunggu persetujuan atau revisi Anda.`,
        linkTab: 'deliverables' as const,
        projectId: d.projectId,
        createdAt: d.createdAt,
      };
    }),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const activeProjects = userProjects.filter((p) => p.status !== 'COMPLETED');

  return {
    metrics: {
      serviceRequestsTotal: userRequests.length,
      quotationsTotal: userQuotations.length,
      quotationsPending: pendingQuotations.length,
      activeProjectsTotal: activeProjects.length,
      projectsTotal: userProjects.length,
      invoicesTotal: userInvoices.length,
      invoicesUnpaid: unpaidInvoices.length,
      invoicesUnpaidAmountIdr: unpaidInvoices.reduce((s, i) => s + i.amountIdr, 0),
      paymentsAwaitingVerification: awaitingPaymentInvoices.length,
      paymentsVerifiedTotal: paidInvoices.length,
      paymentsVerifiedAmountIdr: paidInvoices.reduce((s, i) => s + i.amountIdr, 0),
      paymentsRecordsCount: userPayments.length,
      pendingApprovalsTotal: pendingApprovals.length,
      unreadNotificationsCount: userNotifications.filter((n) => !n.isRead).length,
      bookOrdersTotal: userBookOrders.length,
      consultationsTotal: userConsultations.length,
      openSupportTotal: userSupport.filter((s) => s.status !== 'CLOSED').length,
      certificatesTotal: userCertificates.length,
    },
    pendingApprovals: pendingApprovals.slice(0, 8),
    recentRequests: userRequests.slice(0, 4).map((r) => ({
      ...r.request,
      serviceName: r.serviceName,
      serviceCode: r.serviceCode,
      workflowStage:
        r.request.workflowStage || mapRequestStatusToWorkflowStage(r.request.status),
    })),
    activeProjects: activeProjects.slice(0, 4).map((p) => ({
      ...p,
      progressStageMeta: getProjectProgressStageMeta(p.progressStage),
    })),
    recentInvoices: userInvoices.slice(0, 4),
    notifications: userNotifications,
  };
}

export async function listCustomerProjects(userId: number) {
  await ensureReady();

  const projects = await db
    .select({
      project: clientProjects,
      serviceRequestCode: serviceRequests.code,
      serviceRequestStatus: serviceRequests.status,
      requirements: serviceRequests.requirements,
      targetOutcome: serviceRequests.targetOutcome,
      targetDeadline: serviceRequests.targetDeadline,
      serviceName: servicesCatalog.name,
      serviceCode: servicesCatalog.code,
    })
    .from(clientProjects)
    .innerJoin(serviceRequests, eq(clientProjects.serviceRequestId, serviceRequests.id))
    .innerJoin(servicesCatalog, eq(serviceRequests.serviceId, servicesCatalog.id))
    .where(eq(clientProjects.customerUserId, userId))
    .orderBy(desc(clientProjects.updatedAt));

  if (projects.length === 0) return [];

  const projectIds = projects.map((p) => p.project.id);
  const [deliverables, docs, msgs] = await Promise.all([
    db
      .select()
      .from(projectDeliverables)
      .where(inArray(projectDeliverables.projectId, projectIds)),
    db
      .select()
      .from(projectDocuments)
      .where(inArray(projectDocuments.projectId, projectIds)),
    db
      .select()
      .from(projectMessages)
      .where(inArray(projectMessages.projectId, projectIds)),
  ]);

  return projects.map((row) => {
    const pid = row.project.id;
    const pDel = deliverables.filter((d) => d.projectId === pid);
    return {
      ...row.project,
      progressStageMeta: getProjectProgressStageMeta(row.project.progressStage),
      serviceRequestCode: row.serviceRequestCode,
      serviceRequestStatus: row.serviceRequestStatus,
      requirements: row.requirements,
      targetOutcome: row.targetOutcome,
      targetDeadline: row.targetDeadline,
      serviceName: row.serviceName,
      serviceCode: row.serviceCode,
      counts: {
        deliverablesTotal: pDel.length,
        deliverablesPending: pDel.filter((d) => d.status === 'PENDING_APPROVAL').length,
        documentsTotal: docs.filter((d) => d.projectId === pid).length,
        messagesTotal: msgs.filter((m) => m.projectId === pid).length,
      },
    };
  });
}

export async function getCustomerProjectDetail(
  projectId: string,
  actor: { id: number; role: string; permissions?: readonly string[] },
) {
  await ensureReady();
  const project = await assertProjectAccess(projectId, actor);

  const [srRow] = await db
    .select({
      sr: serviceRequests,
      serviceName: servicesCatalog.name,
      serviceCode: servicesCatalog.code,
      serviceSlug: servicesCatalog.slug,
      customerName: users.name,
      customerEmail: users.email,
    })
    .from(serviceRequests)
    .innerJoin(servicesCatalog, eq(serviceRequests.serviceId, servicesCatalog.id))
    .innerJoin(users, eq(serviceRequests.customerUserId, users.id))
    .where(eq(serviceRequests.id, project.serviceRequestId))
    .limit(1);

  const [
    projDocs,
    projMsgs,
    projDeliverables,
    projLogs,
    projQuos,
    projContracts,
    projInvoices,
  ] = await Promise.all([
    db
      .select()
      .from(projectDocuments)
      .where(eq(projectDocuments.projectId, project.id))
      .orderBy(desc(projectDocuments.createdAt)),
    db
      .select()
      .from(projectMessages)
      .where(eq(projectMessages.projectId, project.id))
      .orderBy(desc(projectMessages.createdAt)),
    db
      .select()
      .from(projectDeliverables)
      .where(eq(projectDeliverables.projectId, project.id))
      .orderBy(desc(projectDeliverables.createdAt)),
    db
      .select()
      .from(serviceWorkflowLogs)
      .where(eq(serviceWorkflowLogs.serviceRequestId, project.serviceRequestId))
      .orderBy(desc(serviceWorkflowLogs.createdAt)),
    db
      .select()
      .from(quotations)
      .where(eq(quotations.serviceRequestId, project.serviceRequestId))
      .orderBy(desc(quotations.createdAt)),
    db
      .select()
      .from(contracts)
      .where(
        and(
          eq(contracts.serviceRequestId, project.serviceRequestId),
          isNull(contracts.deletedAt),
        ),
      )
      .orderBy(desc(contracts.createdAt)),
    db
      .select()
      .from(invoices)
      .where(
        and(
          eq(invoices.serviceRequestId, project.serviceRequestId),
          isNull(invoices.deletedAt),
        ),
      )
      .orderBy(desc(invoices.createdAt)),
  ]);

  const assetIds = [
    ...projDocs.map((d) => d.fileAssetId),
    ...projDeliverables.map((d) => d.fileAssetId).filter((id): id is number => id != null),
    ...projMsgs.map((m) => m.attachmentAssetId).filter((id): id is number => id != null),
  ];
  if (srRow?.sr.supportingFileAssetId) {
    assetIds.push(srRow.sr.supportingFileAssetId);
  }

  const uniqueAssetIds = Array.from(new Set(assetIds));
  const [assets, contractVers, invPayments, quoItems] = await Promise.all([
    uniqueAssetIds.length > 0
      ? db
          .select({
            id: fileAssets.id,
            originalName: fileAssets.originalName,
            mimeType: fileAssets.mimeType,
            sizeBytes: fileAssets.sizeBytes,
            createdAt: fileAssets.createdAt,
          })
          .from(fileAssets)
          .where(inArray(fileAssets.id, uniqueAssetIds))
      : Promise.resolve([]),
    projContracts.length > 0
      ? db
          .select()
          .from(contractVersions)
          .where(inArray(contractVersions.contractId, projContracts.map((c) => c.id)))
          .orderBy(desc(contractVersions.versionNumber))
      : Promise.resolve([]),
    projInvoices.length > 0
      ? db
          .select()
          .from(payments)
          .where(inArray(payments.invoiceId, projInvoices.map((i) => i.id)))
          .orderBy(desc(payments.createdAt))
      : Promise.resolve([]),
    projQuos.length > 0
      ? db
          .select()
          .from(quotationItems)
          .where(inArray(quotationItems.quotationId, projQuos.map((q) => q.id)))
      : Promise.resolve([]),
  ]);

  const assetMap = new Map(assets.map((a) => [a.id, a]));

  return {
    project: {
      ...project,
      progressStageMeta: getProjectProgressStageMeta(project.progressStage),
      serviceName: srRow?.serviceName ?? '-',
      serviceCode: srRow?.serviceCode ?? '-',
      serviceSlug: srRow?.serviceSlug ?? '',
      serviceRequestCode: srRow?.sr.code ?? '',
      serviceRequestStatus: srRow?.sr.status ?? '',
      requirements: srRow?.sr.requirements ?? '',
      targetOutcome: srRow?.sr.targetOutcome ?? null,
      targetDeadline: srRow?.sr.targetDeadline ?? null,
      ghostwritingBrief: srRow?.sr.ghostwritingBrief ?? null,
      supportingFile: srRow?.sr.supportingFileAssetId
        ? (assetMap.get(srRow.sr.supportingFileAssetId) ?? null)
        : null,
      customerName: srRow?.customerName ?? '',
      customerEmail: srRow?.customerEmail ?? '',
    },
    documents: projDocs.map((d) => ({
      ...d,
      file: assetMap.get(d.fileAssetId) ?? null,
      downloadUrl: `/api/files/${d.fileAssetId}/content?download=1`,
    })),
    messages: projMsgs.map((m) => ({
      ...m,
      attachment: m.attachmentAssetId ? (assetMap.get(m.attachmentAssetId) ?? null) : null,
      downloadUrl: m.attachmentAssetId
        ? `/api/files/${m.attachmentAssetId}/content?download=1`
        : null,
    })),
    deliverables: projDeliverables.map((d) => ({
      ...d,
      file: d.fileAssetId ? (assetMap.get(d.fileAssetId) ?? null) : null,
      downloadUrl: d.fileAssetId
        ? `/api/customer/deliverables/${d.id}/download`
        : null,
    })),
    quotations: projQuos.map((q) => ({
      ...q,
      items: quoItems.filter((it) => it.quotationId === q.id),
    })),
    contracts: projContracts.map((c) => ({
      ...c,
      versions: contractVers.filter((v) => v.contractId === c.id),
    })),
    invoices: projInvoices.map((inv) => ({
      ...inv,
      payments: invPayments.filter((p) => p.invoiceId === inv.id),
    })),
    workflowLogs: projLogs,
  };
}

export async function addCustomerProjectDocument(
  projectId: string,
  input: {
    fileAssetId: number;
    category: 'BRIEF' | 'REFERENCE' | 'REVISION' | 'DRAFT' | 'OTHER';
    title: string;
    notes?: string | null;
  },
  actor: { id: number; name: string; role: string; permissions?: readonly string[] },
  req?: Request,
) {
  const project = await assertProjectAccess(projectId, actor);

  // Strict ownership check on fileAssetId to prevent linking another user's private file
  const [asset] = await db
    .select()
    .from(fileAssets)
    .where(and(eq(fileAssets.id, input.fileAssetId), isNull(fileAssets.deletedAt)))
    .limit(1);

  if (!asset) {
    throw new NotFoundError('Berkas tidak ditemukan.');
  }
  if (asset.uploadedByUserId !== actor.id && !isAuthorizedStaff(actor)) {
    throw new ForbiddenError('Anda tidak berwenang menautkan berkas milik pengguna lain.');
  }

  const created = await db.transaction(async (tx) => {
    await tx
      .update(fileAssets)
      .set({ entityType: 'PROJECT_DOCUMENT', entityId: project.serviceRequestId })
      .where(eq(fileAssets.id, asset.id));

    const [doc] = await tx
      .insert(projectDocuments)
      .values({
        projectId: project.id,
        fileAssetId: asset.id,
        category: input.category,
        title: input.title,
        notes: input.notes ?? null,
        uploadedByUserId: actor.id,
        uploadedByRole: isAuthorizedStaff(actor) ? 'STAFF' : 'CUSTOMER',
      })
      .returning();

    await tx.insert(projectMessages).values({
      projectId: project.id,
      authorUserId: actor.id,
      authorName: actor.name,
      authorRole: isAuthorizedStaff(actor) ? 'STAFF' : 'CUSTOMER',
      messageType: input.category === 'BRIEF' ? 'BRIEF' : input.category === 'REVISION' ? 'REVISION' : 'COMMENT',
      body: `Mengunggah dokumen "${input.title}" (${input.category})${input.notes ? `: ${input.notes}` : '.'}`,
      attachmentAssetId: asset.id,
    });

    await tx
      .update(clientProjects)
      .set({ updatedAt: new Date() })
      .where(eq(clientProjects.id, project.id));

    return doc;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'PROJECT_DOCUMENT_UPLOAD',
    entityType: 'PROJECT_DOCUMENT',
    entityId: created.id,
    req,
    metadata: { projectId: project.id, fileAssetId: asset.id, category: input.category },
  });

  return { ...created, file: asset };
}

export async function addCustomerProjectMessage(
  projectId: string,
  input: {
    messageType: 'BRIEF' | 'COMMENT' | 'REVISION';
    body: string;
    attachmentAssetId?: number | null;
  },
  actor: { id: number; name: string; role: string; permissions?: readonly string[] },
  req?: Request,
) {
  const project = await assertProjectAccess(projectId, actor);

  if (input.attachmentAssetId) {
    const [asset] = await db
      .select()
      .from(fileAssets)
      .where(and(eq(fileAssets.id, input.attachmentAssetId), isNull(fileAssets.deletedAt)))
      .limit(1);
    if (!asset) throw new NotFoundError('Berkas lampiran tidak ditemukan.');
    if (asset.uploadedByUserId !== actor.id && !isAuthorizedStaff(actor)) {
      throw new ForbiddenError('Anda tidak berwenang melampirkan berkas milik pengguna lain.');
    }
  }

  const isStaff = isAuthorizedStaff(actor) && project.customerUserId !== actor.id;

  const created = await db.transaction(async (tx) => {
    const [msg] = await tx
      .insert(projectMessages)
      .values({
        projectId: project.id,
        authorUserId: actor.id,
        authorName: actor.name,
        authorRole: isStaff ? 'STAFF' : 'CUSTOMER',
        messageType: input.messageType,
        body: input.body.trim(),
        attachmentAssetId: input.attachmentAssetId ?? null,
      })
      .returning();

    if (input.messageType === 'BRIEF') {
      await tx
        .update(clientProjects)
        .set({
          briefSummary: input.body.trim(),
          updatedAt: new Date(),
        })
        .where(eq(clientProjects.id, project.id));
    } else {
      await tx
        .update(clientProjects)
        .set({ updatedAt: new Date() })
        .where(eq(clientProjects.id, project.id));
    }

    if (isStaff) {
      await tx.insert(notifications).values({
        userId: project.customerUserId,
        title: `Pesan Baru pada Proyek ${project.code}`,
        message: `${actor.name}: ${input.body.trim().slice(0, 120)}`,
        linkPath: '/portal/pelanggan',
      });
    } else {
      await tx.insert(serviceWorkflowLogs).values({
        serviceRequestId: project.serviceRequestId,
        actorUserId: actor.id,
        actorLabel: actor.name,
        fromStatus: null,
        toStatus: input.messageType,
        stage: mapRequestStatusToWorkflowStage('IN_PROGRESS'),
        note: `Pelanggan mengirim ${input.messageType}: ${input.body.trim().slice(0, 140)}`,
      });
    }

    return msg;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: `PROJECT_MESSAGE_${input.messageType}`,
    entityType: 'CLIENT_PROJECT',
    entityId: project.id,
    req,
  });

  return created;
}

export async function respondToDeliverable(
  deliverableId: string,
  input: {
    decision: 'APPROVE' | 'REQUEST_REVISION';
    feedback?: string | null;
  },
  actor: { id: number; name: string; role: string },
  req?: Request,
) {
  const [del] = await db
    .select()
    .from(projectDeliverables)
    .where(eq(projectDeliverables.id, deliverableId))
    .limit(1);
  if (!del) throw new NotFoundError('Deliverable tidak ditemukan.');

  const [project] = await db
    .select()
    .from(clientProjects)
    .where(eq(clientProjects.id, del.projectId))
    .limit(1);
  if (!project) throw new NotFoundError('Proyek tidak ditemukan.');

  if (project.customerUserId !== actor.id && actor.role !== 'ADMIN') {
    throw new ForbiddenError(
      'Hanya pemilik proyek yang dapat menyetujui atau mengajukan revisi deliverable.',
    );
  }

  const check = validateDeliverableResponse({
    deliverableStatus: del.status,
    decision: input.decision,
    feedback: input.feedback,
    revisionsUsed: project.revisionsUsed,
    revisionLimit: project.revisionLimit,
  });
  if (!check.valid) {
    throw new AppError(check.error ?? 'Tindakan deliverable tidak valid.', 400, 'VALIDATION_ERROR');
  }

  const updated = await db.transaction(async (tx) => {
    const now = new Date();
    const isRevision = input.decision === 'REQUEST_REVISION';

    const [savedDel] = await tx
      .update(projectDeliverables)
      .set({
        status: isRevision ? 'REVISION_REQUESTED' : 'APPROVED',
        revisionRound: isRevision ? del.revisionRound + 1 : del.revisionRound,
        customerFeedback: input.feedback?.trim() || null,
        respondedAt: now,
        updatedAt: now,
      })
      .where(eq(projectDeliverables.id, del.id))
      .returning();

    if (isRevision) {
      await tx
        .update(clientProjects)
        .set({
          revisionsUsed: project.revisionsUsed + 1,
          progressStage: 'CLIENT_REVISION',
          progressPct: getProgressPctForStage('CLIENT_REVISION'),
          updatedAt: now,
        })
        .where(eq(clientProjects.id, project.id));

      await tx.insert(projectMessages).values({
        projectId: project.id,
        authorUserId: actor.id,
        authorName: actor.name,
        authorRole: 'CUSTOMER',
        messageType: 'REVISION',
        body: `Revisi deliverable "${del.title}" (${del.versionLabel}) — putaran ${project.revisionsUsed + 1}/${project.revisionLimit}: ${input.feedback!.trim()}`,
      });
    } else {
      await tx.insert(projectMessages).values({
        projectId: project.id,
        authorUserId: actor.id,
        authorName: actor.name,
        authorRole: 'CUSTOMER',
        messageType: 'APPROVAL',
        body: `Menyetujui deliverable "${del.title}" (${del.versionLabel}).${input.feedback?.trim() ? ` Catatan: ${input.feedback.trim()}` : ''}`,
      });

      const nextStage: ProjectProgressStage =
        del.stage === 'HANDOVER' ? 'HANDOVER' : 'FINALIZATION';
      await tx
        .update(clientProjects)
        .set({
          progressStage: nextStage,
          progressPct: getProgressPctForStage(nextStage),
          updatedAt: now,
        })
        .where(eq(clientProjects.id, project.id));
    }

    await tx.insert(serviceWorkflowLogs).values({
      serviceRequestId: project.serviceRequestId,
      actorUserId: actor.id,
      actorLabel: actor.name,
      fromStatus: del.status,
      toStatus: savedDel.status,
      stage: 'PRODUCTION',
      note: isRevision
        ? `Pelanggan meminta revisi pada deliverable "${del.title}" (${project.revisionsUsed + 1}/${project.revisionLimit}).`
        : `Pelanggan menyetujui deliverable "${del.title}" (${del.versionLabel}).`,
    });

    return savedDel;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action:
      input.decision === 'APPROVE'
        ? 'DELIVERABLE_APPROVE'
        : 'DELIVERABLE_REQUEST_REVISION',
    entityType: 'PROJECT_DELIVERABLE',
    entityId: del.id,
    req,
    metadata: { projectId: project.id, decision: input.decision },
  });

  return updated;
}

export async function approveProjectFinalResult(
  projectId: string,
  note: string | undefined,
  actor: { id: number; name: string; role: string },
  req?: Request,
) {
  const [project] = await db
    .select()
    .from(clientProjects)
    .where(eq(clientProjects.id, projectId))
    .limit(1);
  if (!project) throw new NotFoundError('Proyek tidak ditemukan.');
  if (project.customerUserId !== actor.id && actor.role !== 'ADMIN') {
    throw new ForbiddenError('Hanya pemilik proyek yang dapat menyetujui hasil akhir.');
  }

  const now = new Date();
  const updated = await db.transaction(async (tx) => {
    const [savedProj] = await tx
      .update(clientProjects)
      .set({
        status: 'COMPLETED',
        progressStage: 'HANDOVER',
        progressPct: 100,
        clientApprovedAt: now,
        completedAt: now,
        updatedAt: now,
      })
      .where(eq(clientProjects.id, project.id))
      .returning();

    await tx
      .update(serviceRequests)
      .set({
        status: 'COMPLETED',
        workflowStage: 'PRODUCTION',
        updatedAt: now,
      })
      .where(eq(serviceRequests.id, project.serviceRequestId));

    await tx.insert(projectMessages).values({
      projectId: project.id,
      authorUserId: actor.id,
      authorName: actor.name,
      authorRole: 'CUSTOMER',
      messageType: 'APPROVAL',
      body: note?.trim()
        ? `Pelanggan menyetujui hasil akhir proyek: ${note.trim()}`
        : 'Pelanggan menyetujui seluruh hasil akhir proyek dan menutup tahapan pengerjaan.',
    });

    await tx.insert(serviceWorkflowLogs).values({
      serviceRequestId: project.serviceRequestId,
      actorUserId: actor.id,
      actorLabel: actor.name,
      fromStatus: project.status,
      toStatus: 'COMPLETED',
      stage: 'PRODUCTION',
      note: 'Pelanggan menyetujui hasil akhir proyek.',
    });

    return savedProj;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'PROJECT_CLIENT_FINAL_APPROVE',
    entityType: 'CLIENT_PROJECT',
    entityId: project.id,
    req,
  });

  return updated;
}

export async function listCustomerDeliverables(userId: number) {
  await ensureReady();
  const projects = await db
    .select()
    .from(clientProjects)
    .where(eq(clientProjects.customerUserId, userId));
  if (projects.length === 0) return [];

  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const delRows = await db
    .select()
    .from(projectDeliverables)
    .where(inArray(projectDeliverables.projectId, projects.map((p) => p.id)))
    .orderBy(desc(projectDeliverables.createdAt));

  const assetIds = delRows
    .map((d) => d.fileAssetId)
    .filter((id): id is number => id != null);
  const assets =
    assetIds.length > 0
      ? await db
          .select({
            id: fileAssets.id,
            originalName: fileAssets.originalName,
            mimeType: fileAssets.mimeType,
            sizeBytes: fileAssets.sizeBytes,
          })
          .from(fileAssets)
          .where(inArray(fileAssets.id, assetIds))
      : [];
  const assetMap = new Map(assets.map((a) => [a.id, a]));

  return delRows.map((d) => {
    const proj = projectMap.get(d.projectId);
    return {
      ...d,
      projectTitle: proj?.title ?? '-',
      projectCode: proj?.code ?? '-',
      revisionLimit: proj?.revisionLimit ?? 2,
      revisionsUsed: proj?.revisionsUsed ?? 0,
      file: d.fileAssetId ? (assetMap.get(d.fileAssetId) ?? null) : null,
      downloadUrl: d.fileAssetId ? `/api/customer/deliverables/${d.id}/download` : null,
    };
  });
}

export async function getDeliverableDownloadTarget(
  deliverableId: string,
  actor: { id: number; role: string; permissions: readonly string[] },
) {
  const [del] = await db
    .select()
    .from(projectDeliverables)
    .where(eq(projectDeliverables.id, deliverableId))
    .limit(1);
  if (!del || !del.fileAssetId) {
    throw new NotFoundError('Berkas deliverable tidak ditemukan.');
  }

  const [project] = await db
    .select()
    .from(clientProjects)
    .where(eq(clientProjects.id, del.projectId))
    .limit(1);
  if (!project) {
    throw new NotFoundError('Proyek tidak ditemukan.');
  }

  const [asset] = await db
    .select()
    .from(fileAssets)
    .where(and(eq(fileAssets.id, del.fileAssetId), isNull(fileAssets.deletedAt)))
    .limit(1);
  if (!asset) {
    throw new NotFoundError('Aset berkas tidak ditemukan.');
  }

  const allowed = canAccessPrivateProjectAsset({
    actorId: actor.id,
    actorRole: actor.role,
    actorPermissions: actor.permissions,
    assetUploadedByUserId: asset.uploadedByUserId,
    projectOwnerUserId: project.customerUserId,
  });
  if (!allowed) {
    throw new ForbiddenError('Anda tidak berwenang mengunduh berkas ini.');
  }

  const rootDir = path.resolve(process.cwd(), 'object_storage');
  const resolved = path.resolve(rootDir, asset.storageKey);
  if (!resolved.startsWith(rootDir + path.sep) || !fs.existsSync(resolved)) {
    throw new NotFoundError('Isi berkas tidak tersedia pada penyimpanan.');
  }

  return { asset, resolvedPath: resolved };
}

export async function listCustomerContractsWithVersions(userId: number) {
  await ensureReady();
  const rows = await db
    .select()
    .from(contracts)
    .where(and(eq(contracts.userId, userId), isNull(contracts.deletedAt)))
    .orderBy(desc(contracts.createdAt));

  if (rows.length === 0) return [];

  const versions = await db
    .select()
    .from(contractVersions)
    .where(inArray(contractVersions.contractId, rows.map((c) => c.id)))
    .orderBy(desc(contractVersions.versionNumber));

  return rows.map((c) => ({
    ...c,
    versions: versions.filter((v) => v.contractId === c.id),
  }));
}

export async function listCustomerInvoicesWithPayments(userId: number) {
  await ensureReady();
  const invRows = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.userId, userId), isNull(invoices.deletedAt)))
    .orderBy(desc(invoices.createdAt));

  if (invRows.length === 0) return [];

  const payRows = await db
    .select()
    .from(payments)
    .where(inArray(payments.invoiceId, invRows.map((i) => i.id)))
    .orderBy(desc(payments.createdAt));

  const eventRows =
    payRows.length > 0
      ? await db
          .select()
          .from(paymentEvents)
          .where(inArray(paymentEvents.paymentId, payRows.map((p) => p.id)))
          .orderBy(desc(paymentEvents.createdAt))
      : [];

  return invRows.map((inv) => ({
    ...inv,
    payments: payRows
      .filter((p) => p.invoiceId === inv.id)
      .map((p) => ({
        ...p,
        events: eventRows.filter((e) => e.paymentId === p.id),
      })),
  }));
}

export async function listCustomerNotifications(userId: number) {
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(40);
}

export async function markCustomerNotificationRead(userId: number, notifId: string) {
  const [updated] = await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.id, notifId), eq(notifications.userId, userId)))
    .returning();
  return updated ?? null;
}

export async function markAllCustomerNotificationsRead(userId: number) {
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
  return { ok: true };
}

// ========================
// ADMIN / STAFF PROJECT CONTROLS
// ========================
export async function adminListAllClientProjects() {
  await ensureReady();
  const rows = await db
    .select({
      project: clientProjects,
      customerName: users.name,
      customerEmail: users.email,
      serviceName: servicesCatalog.name,
      serviceRequestCode: serviceRequests.code,
    })
    .from(clientProjects)
    .innerJoin(users, eq(clientProjects.customerUserId, users.id))
    .innerJoin(serviceRequests, eq(clientProjects.serviceRequestId, serviceRequests.id))
    .innerJoin(servicesCatalog, eq(serviceRequests.serviceId, servicesCatalog.id))
    .orderBy(desc(clientProjects.updatedAt));

  return rows.map((r) => ({
    ...r.project,
    customerName: r.customerName,
    customerEmail: r.customerEmail,
    serviceName: r.serviceName,
    serviceRequestCode: r.serviceRequestCode,
    progressStageMeta: getProjectProgressStageMeta(r.project.progressStage),
  }));
}

export async function adminUpdateClientProjectProgress(
  projectId: string,
  input: {
    progressStage: ExtendedProjectStage;
    revisionLimit?: number;
    note?: string;
  },
  actor: { id: number; name: string },
  req?: Request,
) {
  const [project] = await db
    .select()
    .from(clientProjects)
    .where(eq(clientProjects.id, projectId))
    .limit(1);
  if (!project) throw new NotFoundError('Proyek tidak ditemukan.');

  const stageMeta = getProjectProgressStageMeta(input.progressStage);
  const now = new Date();
  const isFinalStage =
    input.progressStage === 'HANDOVER' || input.progressStage === 'COMPLETED';

  const updated = await db.transaction(async (tx) => {
    const [saved] = await tx
      .update(clientProjects)
      .set({
        progressStage: input.progressStage,
        progressPct: stageMeta.progressPct,
        ...(input.revisionLimit !== undefined ? { revisionLimit: input.revisionLimit } : {}),
        status: isFinalStage ? 'COMPLETED' : 'ACTIVE',
        ...(isFinalStage ? { completedAt: now } : {}),
        updatedAt: now,
      })
      .where(eq(clientProjects.id, project.id))
      .returning();

    await tx.insert(projectMessages).values({
      projectId: project.id,
      authorUserId: actor.id,
      authorName: actor.name,
      authorRole: 'STAFF',
      messageType: 'SYSTEM',
      body:
        input.note?.trim() ||
        `Tahap pekerjaan diperbarui menjadi "${stageMeta.label}" (${stageMeta.progressPct}%).`,
    });

    await tx.insert(notifications).values({
      userId: project.customerUserId,
      title: `Progres Proyek ${project.code}: ${stageMeta.label}`,
      message:
        input.note?.trim() ||
        `Proyek "${project.title}" kini berada pada tahap ${stageMeta.label} (${stageMeta.progressPct}%).`,
      linkPath: '/portal/pelanggan',
    });

    return saved;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'PROJECT_PROGRESS_UPDATE',
    entityType: 'CLIENT_PROJECT',
    entityId: project.id,
    req,
    metadata: { progressStage: input.progressStage, revisionLimit: input.revisionLimit },
  });

  return updated;
}

export async function adminCreateDeliverable(
  projectId: string,
  input: {
    title: string;
    versionLabel: string;
    stage: ExtendedProjectStage;
    description?: string | null;
    fileAssetId?: number | null;
  },
  actor: { id: number; name: string },
  req?: Request,
) {
  const [project] = await db
    .select()
    .from(clientProjects)
    .where(eq(clientProjects.id, projectId))
    .limit(1);
  if (!project) throw new NotFoundError('Proyek tidak ditemukan.');

  if (input.fileAssetId) {
    const [asset] = await db
      .select()
      .from(fileAssets)
      .where(and(eq(fileAssets.id, input.fileAssetId), isNull(fileAssets.deletedAt)))
      .limit(1);
    if (!asset) throw new NotFoundError('Aset berkas tidak ditemukan.');
  }

  const created = await db.transaction(async (tx) => {
    if (input.fileAssetId) {
      await tx
        .update(fileAssets)
        .set({ entityType: 'PROJECT_DELIVERABLE', entityId: project.serviceRequestId })
        .where(eq(fileAssets.id, input.fileAssetId));
    }

    const [del] = await tx
      .insert(projectDeliverables)
      .values({
        projectId: project.id,
        title: input.title,
        versionLabel: input.versionLabel,
        stage: input.stage,
        description: input.description ?? null,
        fileAssetId: input.fileAssetId ?? null,
        status: 'PENDING_APPROVAL',
        uploadedByUserId: actor.id,
      })
      .returning();

    await tx
      .update(clientProjects)
      .set({
        progressStage: input.stage,
        progressPct: getProgressPctForStage(input.stage),
        updatedAt: new Date(),
      })
      .where(eq(clientProjects.id, project.id));

    await tx.insert(projectMessages).values({
      projectId: project.id,
      authorUserId: actor.id,
      authorName: actor.name,
      authorRole: 'STAFF',
      messageType: 'SYSTEM',
      body: `Deliverable baru diunggah: "${input.title}" (${input.versionLabel}). Menunggu tinjauan pelanggan.`,
      attachmentAssetId: input.fileAssetId ?? null,
    });

    await tx.insert(notifications).values({
      userId: project.customerUserId,
      title: `Deliverable Baru: ${input.title}`,
      message: `Tim Limena Karya mengunggah hasil pekerjaan "${input.title}" (${input.versionLabel}) untuk proyek "${project.title}".`,
      linkPath: '/portal/pelanggan',
    });

    return del;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'DELIVERABLE_UPLOAD',
    entityType: 'PROJECT_DELIVERABLE',
    entityId: created.id,
    req,
    metadata: { projectId: project.id, title: input.title, versionLabel: input.versionLabel },
  });

  return created;
}

export async function ensurePaymentRecordOnSubmit(params: {
  invoiceId: number;
  userId: number;
  amountIdr: number;
  method: string;
  referenceCode: string;
  proofAssetId?: number | null;
}) {
  const code = `PAY-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const [pay] = await db
    .insert(payments)
    .values({
      code,
      invoiceId: params.invoiceId,
      userId: params.userId,
      amountIdr: params.amountIdr,
      method: params.method,
      referenceCode: params.referenceCode,
      proofAssetId: params.proofAssetId ?? null,
      status: 'SUBMITTED',
    })
    .returning();

  await db.insert(paymentEvents).values({
    paymentId: pay.id,
    eventType: params.proofAssetId ? 'PROOF_UPLOADED' : 'CREATED',
    actorUserId: params.userId,
    notes: `Konfirmasi pembayaran dikirim via ${params.method} (Ref: ${params.referenceCode}).`,
  });

  return pay;
}

export async function recordPaymentVerificationEvent(params: {
  invoiceId: number;
  approved: boolean;
  actorUserId: number;
  note?: string;
}) {
  const [latestPay] = await db
    .select()
    .from(payments)
    .where(eq(payments.invoiceId, params.invoiceId))
    .orderBy(desc(payments.createdAt))
    .limit(1);

  if (!latestPay) return;

  await db
    .update(payments)
    .set({
      status: params.approved ? 'VERIFIED' : 'REJECTED',
      verifiedByUserId: params.actorUserId,
      verifiedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(payments.id, latestPay.id));

  await db.insert(paymentEvents).values({
    paymentId: latestPay.id,
    eventType: params.approved ? 'VERIFIED' : 'REJECTED',
    actorUserId: params.actorUserId,
    notes:
      params.note ||
      (params.approved
        ? 'Pembayaran diverifikasi lunas oleh administrator.'
        : 'Pembayaran ditolak oleh administrator. Silakan kirim ulang bukti yang valid.'),
  });
}

export async function checkAssetOwnershipForDownload(
  asset: {
    id: number;
    entityType: string;
    entityId: number | null;
    uploadedByUserId: number | null;
  },
  actor: { id: number; role: string; permissions: readonly string[] },
): Promise<boolean> {
  if (actor.role === 'ADMIN') return true;
  if (asset.uploadedByUserId === actor.id) return true;

  let projectOwnerUserId: number | null = null;

  if (asset.entityType === 'PROJECT_DELIVERABLE') {
    const [del] = await db
      .select({ projectId: projectDeliverables.projectId })
      .from(projectDeliverables)
      .where(eq(projectDeliverables.fileAssetId, asset.id))
      .limit(1);
    if (del) {
      const [proj] = await db
        .select({ customerUserId: clientProjects.customerUserId })
        .from(clientProjects)
        .where(eq(clientProjects.id, del.projectId))
        .limit(1);
      projectOwnerUserId = proj?.customerUserId ?? null;
    }
  } else if (asset.entityType === 'PROJECT_DOCUMENT') {
    const [doc] = await db
      .select({ projectId: projectDocuments.projectId })
      .from(projectDocuments)
      .where(eq(projectDocuments.fileAssetId, asset.id))
      .limit(1);
    if (doc) {
      const [proj] = await db
        .select({ customerUserId: clientProjects.customerUserId })
        .from(clientProjects)
        .where(eq(clientProjects.id, doc.projectId))
        .limit(1);
      projectOwnerUserId = proj?.customerUserId ?? null;
    }
  } else if (asset.entityType === 'SERVICE_REQUEST' && asset.entityId) {
    const [sr] = await db
      .select({ customerUserId: serviceRequests.customerUserId })
      .from(serviceRequests)
      .where(eq(serviceRequests.id, asset.entityId))
      .limit(1);
    projectOwnerUserId = sr?.customerUserId ?? null;
  } else if (asset.entityType === 'INVOICE_PROOF') {
    const [inv] = await db
      .select({ userId: invoices.userId })
      .from(invoices)
      .where(
        or(
          eq(invoices.paymentProofAssetId, asset.id),
          asset.entityId ? eq(invoices.id, asset.entityId) : eq(invoices.paymentProofAssetId, asset.id),
        ),
      )
      .limit(1);
    projectOwnerUserId = inv?.userId ?? null;
  } else if (asset.entityType === 'WRITER_SUBMISSION') {
    const hasStaffPerm = actor.permissions.some((p) =>
      ['authors:manage', 'submissions:read', 'submissions:evaluate', 'production:manage'].includes(p),
    );
    if (hasStaffPerm || actor.role === 'ADMIN') {
      return true;
    }
  }

  return canAccessPrivateProjectAsset({
    actorId: actor.id,
    actorRole: actor.role,
    actorPermissions: actor.permissions,
    assetUploadedByUserId: asset.uploadedByUserId,
    projectOwnerUserId,
  });
}
