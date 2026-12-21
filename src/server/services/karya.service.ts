import crypto from 'node:crypto';
import type { Request } from 'express';
import { and, asc, desc, eq, isNull, or } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  clientProjects,
  contracts,
  contractVersions,
  fileAssets,
  invoices,
  notifications,
  payments,
  quotationItems,
  quotations,
  serviceAddons,
  servicePackages,
  serviceRequests,
  serviceWorkflowLogs,
  servicesCatalog,
  users,
} from '../../db/schema.ts';
import { ensureSeeded } from '../../db/seed.ts';
import { ensureLimenaKaryaCatalogSeeded } from '../../db/seedLimenaKarya.ts';
import {
  buildDefaultContractClauses,
  calculateQuotationTotals,
  isGhostwritingService,
  mapRequestStatusToWorkflowStage,
  type QuotationLineItemInput,
  type ServiceContractClauses,
  validateContractForSigning,
  validateQuotationCustomerDecision,
} from '../../lib/karyaDomain.ts';
import { parseDefaultRevisionLimitFromContract } from '../../lib/customerPortalDomain.ts';
import { AppError, ForbiddenError, NotFoundError } from '../../lib/errors.ts';
import { recordAuditLog } from '../middleware/security.ts';

function makeCode(prefix: string): string {
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function futureDateIso(daysAhead: number): string {
  return new Date(Date.now() + daysAhead * 86400000).toISOString().slice(0, 10);
}

async function ensureReady() {
  await ensureSeeded();
  await ensureLimenaKaryaCatalogSeeded();
}

export async function listPublicKaryaServices() {
  await ensureReady();
  const [services, packages, addons] = await Promise.all([
    db
      .select()
      .from(servicesCatalog)
      .where(eq(servicesCatalog.isActive, true))
      .orderBy(asc(servicesCatalog.id)),
    db
      .select()
      .from(servicePackages)
      .where(eq(servicePackages.isActive, true))
      .orderBy(asc(servicePackages.priceIdr)),
    db
      .select()
      .from(serviceAddons)
      .where(eq(serviceAddons.isActive, true))
      .orderBy(asc(serviceAddons.priceIdr)),
  ]);

  return services.map((svc) => ({
    ...svc,
    isGhostwriting: isGhostwritingService(svc),
    packages: packages.filter((p) => p.serviceId === svc.id),
    addons: addons.filter((a) => a.serviceId === svc.id || a.serviceId === null),
  }));
}

export async function getPublicKaryaServiceBySlug(slug: string) {
  await ensureReady();
  const normalizedSlug = slug.trim().toLowerCase();
  const [svc] = await db
    .select()
    .from(servicesCatalog)
    .where(
      and(
        eq(servicesCatalog.slug, normalizedSlug),
        eq(servicesCatalog.isActive, true),
      ),
    )
    .limit(1);

  if (!svc) return null;

  const [packages, addons] = await Promise.all([
    db
      .select()
      .from(servicePackages)
      .where(
        and(
          eq(servicePackages.serviceId, svc.id),
          eq(servicePackages.isActive, true),
        ),
      )
      .orderBy(asc(servicePackages.priceIdr)),
    db
      .select()
      .from(serviceAddons)
      .where(
        and(
          or(eq(serviceAddons.serviceId, svc.id), isNull(serviceAddons.serviceId)),
          eq(serviceAddons.isActive, true),
        ),
      )
      .orderBy(asc(serviceAddons.priceIdr)),
  ]);

  return {
    ...svc,
    isGhostwriting: isGhostwritingService(svc),
    packages,
    addons,
  };
}

export async function listAdminKaryaCatalog() {
  await ensureReady();
  const [services, packages, addons] = await Promise.all([
    db.select().from(servicesCatalog).orderBy(asc(servicesCatalog.id)),
    db.select().from(servicePackages).orderBy(asc(servicePackages.priceIdr)),
    db.select().from(serviceAddons).orderBy(asc(serviceAddons.priceIdr)),
  ]);

  return {
    services: services.map((s) => ({
      ...s,
      isGhostwriting: isGhostwritingService(s),
      packages: packages.filter((p) => p.serviceId === s.id),
      addons: addons.filter((a) => a.serviceId === s.id),
    })),
    packages,
    addons,
  };
}

export async function upsertAdminKaryaService(input: {
  id?: number;
  code: string;
  name: string;
  category: string;
  summary: string;
  deliverables: string;
  scopeItems?: string[];
  requirementsList?: string[];
  processSteps?: Array<{ step: string; detail: string }>;
  faqs?: Array<{ question: string; answer: string }>;
  basePriceIdr: number;
  estimatedDays: number;
  isActive: boolean;
}) {
  await ensureReady();
  if (input.id) {
    const [updated] = await db
      .update(servicesCatalog)
      .set({
        code: input.code.toUpperCase(),
        name: input.name,
        category: input.category,
        summary: input.summary,
        deliverables: input.deliverables,
        ...(input.scopeItems ? { scopeItems: input.scopeItems } : {}),
        ...(input.requirementsList ? { requirementsList: input.requirementsList } : {}),
        ...(input.processSteps ? { processSteps: input.processSteps } : {}),
        ...(input.faqs ? { faqs: input.faqs } : {}),
        basePriceIdr: input.basePriceIdr,
        estimatedDays: input.estimatedDays,
        isActive: input.isActive,
        updatedAt: new Date(),
      })
      .where(eq(servicesCatalog.id, input.id))
      .returning();
    if (!updated) throw new NotFoundError('Layanan tidak ditemukan.');
    return updated;
  }

  const slugBase = input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const slug = `${slugBase}-${crypto.randomBytes(2).toString('hex')}`;
  const [created] = await db
    .insert(servicesCatalog)
    .values({
      slug,
      code: input.code.toUpperCase(),
      name: input.name,
      category: input.category,
      summary: input.summary,
      deliverables: input.deliverables,
      scopeItems: input.scopeItems ?? [],
      requirementsList: input.requirementsList ?? [],
      processSteps: input.processSteps ?? [],
      faqs: input.faqs ?? [],
      basePriceIdr: input.basePriceIdr,
      estimatedDays: input.estimatedDays,
      isActive: input.isActive,
    })
    .returning();
  return created;
}

export async function upsertAdminServiceAddon(input: {
  id?: string;
  serviceId?: number | null;
  code: string;
  name: string;
  description: string;
  priceIdr: number;
  estimatedDays: number;
  isActive: boolean;
}) {
  await ensureReady();
  if (input.id) {
    const [updated] = await db
      .update(serviceAddons)
      .set({
        serviceId: input.serviceId ?? null,
        code: input.code.toUpperCase(),
        name: input.name,
        description: input.description,
        priceIdr: input.priceIdr,
        estimatedDays: input.estimatedDays,
        isActive: input.isActive,
        updatedAt: new Date(),
      })
      .where(eq(serviceAddons.id, input.id))
      .returning();
    if (!updated) throw new NotFoundError('Add-on tidak ditemukan.');
    return updated;
  }

  const [created] = await db
    .insert(serviceAddons)
    .values({
      serviceId: input.serviceId ?? null,
      code: input.code.toUpperCase(),
      name: input.name,
      description: input.description,
      priceIdr: input.priceIdr,
      estimatedDays: input.estimatedDays,
      isActive: input.isActive,
    })
    .returning();
  return created;
}

export async function deleteAdminServiceAddon(id: string) {
  const [deleted] = await db
    .delete(serviceAddons)
    .where(eq(serviceAddons.id, id))
    .returning();
  if (!deleted) throw new NotFoundError('Add-on tidak ditemukan.');
  return deleted;
}

export async function createKaryaServiceRequest(
  input: {
    serviceId: number;
    packageId?: string | null;
    selectedAddonIds?: string[];
    contactName: string;
    contactEmail: string;
    contactPhone?: string | null;
    projectTitle: string;
    requirements: string;
    targetOutcome?: string | null;
    wordCountEstimate?: number | null;
    pageCountEstimate?: number | null;
    referencesText?: string | null;
    targetDeadline?: string | null;
    supportingFileAssetId?: number | null;
    ghostwritingBrief?: {
      bookIdea?: string;
      targetAudience?: string;
      writingGoal?: string;
      interviewNeeded?: boolean;
      interviewNotes?: string;
      references?: string;
      targetWordCount?: number;
      researchNeeded?: boolean;
      researchNotes?: string;
    } | null;
  },
  actor: { id: number; name: string; role: string },
  req?: Request,
) {
  await ensureReady();
  const [svc] = await db
    .select()
    .from(servicesCatalog)
    .where(eq(servicesCatalog.id, input.serviceId))
    .limit(1);
  if (!svc) throw new NotFoundError('Layanan Limena Karya tidak ditemukan.');

  const isGw = isGhostwritingService(svc);
  if (isGw) {
    const brief = input.ghostwritingBrief;
    if (!brief?.bookIdea || brief.bookIdea.trim().length < 10) {
      throw new AppError(
        'Untuk layanan Ghostwriting, Ide Buku wajib diisi minimal 10 karakter.',
        400,
        'VALIDATION_ERROR',
      );
    }
    if (!brief?.targetAudience || brief.targetAudience.trim().length < 3) {
      throw new AppError(
        'Untuk layanan Ghostwriting, Target Pembaca wajib diisi.',
        400,
        'VALIDATION_ERROR',
      );
    }
    if (!brief?.writingGoal || brief.writingGoal.trim().length < 5) {
      throw new AppError(
        'Untuk layanan Ghostwriting, Tujuan Penulisan wajib diisi.',
        400,
        'VALIDATION_ERROR',
      );
    }
  }

  let verifiedPackageId: string | null = null;
  if (input.packageId) {
    const [pkg] = await db
      .select()
      .from(servicePackages)
      .where(
        and(
          eq(servicePackages.id, input.packageId),
          eq(servicePackages.serviceId, svc.id),
        ),
      )
      .limit(1);
    if (!pkg) {
      throw new AppError('Paket yang dipilih tidak sesuai dengan layanan.', 400, 'VALIDATION_ERROR');
    }
    verifiedPackageId = pkg.id;
  }

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(serviceRequests)
      .values({
        code: makeCode('LK'),
        customerUserId: actor.id,
        serviceId: svc.id,
        packageId: verifiedPackageId,
        selectedAddonIds: input.selectedAddonIds ?? [],
        contactName: input.contactName,
        contactEmail: input.contactEmail,
        contactPhone: input.contactPhone ?? null,
        projectTitle: input.projectTitle,
        requirements: input.requirements,
        targetOutcome: input.targetOutcome ?? null,
        wordCountEstimate:
          input.wordCountEstimate ?? input.ghostwritingBrief?.targetWordCount ?? null,
        pageCountEstimate: input.pageCountEstimate ?? null,
        referencesText: input.referencesText ?? input.ghostwritingBrief?.references ?? null,
        supportingFileAssetId: input.supportingFileAssetId ?? null,
        targetDeadline: input.targetDeadline ?? null,
        ghostwritingBrief: isGw ? (input.ghostwritingBrief ?? null) : null,
        workflowStage: 'REQUEST',
        status: 'REQUESTED',
      })
      .returning();

    if (input.supportingFileAssetId) {
      await tx
        .update(fileAssets)
        .set({ entityId: row.id })
        .where(
          and(
            eq(fileAssets.id, input.supportingFileAssetId),
            eq(fileAssets.uploadedByUserId, actor.id),
          ),
        );
    }

    await tx.insert(serviceWorkflowLogs).values({
      serviceRequestId: row.id,
      actorUserId: actor.id,
      actorLabel: actor.name,
      fromStatus: null,
      toStatus: 'REQUESTED',
      stage: 'REQUEST',
      note: `Permintaan layanan ${svc.name} berhasil dikirim.`,
    });

    await tx.insert(notifications).values({
      userId: actor.id,
      title: `Permintaan Layanan Diterima: ${row.code}`,
      message: `Permintaan "${row.projectTitle}" (${svc.name}) sedang antre ditinjau oleh tim Limena Karya.`,
      linkPath: '/pelanggan',
    });

    return row;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'KARYA_REQUEST_CREATE',
    entityType: 'SERVICE_REQUEST',
    entityId: created.id,
    req,
    metadata: { code: created.code, serviceCode: svc.code, isGhostwriting: isGw },
  });

  return created;
}

export async function listKaryaServiceRequestsForActor(actor: {
  id: number;
  role: string;
}) {
  await ensureReady();
  const isStaff = actor.role === 'ADMIN' || actor.role === 'EDITOR';

  const baseSelect = {
    request: serviceRequests,
    serviceName: servicesCatalog.name,
    serviceCode: servicesCatalog.code,
    serviceSlug: servicesCatalog.slug,
    basePriceIdr: servicesCatalog.basePriceIdr,
    serviceEstimatedDays: servicesCatalog.estimatedDays,
    customerName: users.name,
    customerEmail: users.email,
    customerPhone: users.phone,
  };

  const rows = isStaff
    ? await db
        .select(baseSelect)
        .from(serviceRequests)
        .innerJoin(servicesCatalog, eq(serviceRequests.serviceId, servicesCatalog.id))
        .innerJoin(users, eq(serviceRequests.customerUserId, users.id))
        .where(isNull(serviceRequests.deletedAt))
        .orderBy(desc(serviceRequests.createdAt))
    : await db
        .select(baseSelect)
        .from(serviceRequests)
        .innerJoin(servicesCatalog, eq(serviceRequests.serviceId, servicesCatalog.id))
        .innerJoin(users, eq(serviceRequests.customerUserId, users.id))
        .where(
          and(
            eq(serviceRequests.customerUserId, actor.id),
            isNull(serviceRequests.deletedAt),
          ),
        )
        .orderBy(desc(serviceRequests.createdAt));

  const [
    allPkgs,
    allAddons,
    allQuos,
    allQuoItems,
    allContracts,
    allInvoices,
    allPayments,
    allProjects,
    allLogs,
    allFiles,
  ] = await Promise.all([
    db.select().from(servicePackages),
    db.select().from(serviceAddons),
    db.select().from(quotations).orderBy(desc(quotations.createdAt)),
    db.select().from(quotationItems),
    db
      .select()
      .from(contracts)
      .where(isNull(contracts.deletedAt))
      .orderBy(desc(contracts.createdAt)),
    db
      .select()
      .from(invoices)
      .where(isNull(invoices.deletedAt))
      .orderBy(desc(invoices.createdAt)),
    db.select().from(payments).orderBy(desc(payments.createdAt)),
    db.select().from(clientProjects).orderBy(desc(clientProjects.createdAt)),
    db.select().from(serviceWorkflowLogs).orderBy(desc(serviceWorkflowLogs.createdAt)),
    db.select({
      id: fileAssets.id,
      originalName: fileAssets.originalName,
      mimeType: fileAssets.mimeType,
      sizeBytes: fileAssets.sizeBytes,
      storageKey: fileAssets.storageKey,
    }).from(fileAssets),
  ]);

  const fileMap = new Map(allFiles.map((f) => [f.id, f]));

  return rows.map((r) => {
    const reqId = r.request.id;
    const isGw = isGhostwritingService({
      code: r.serviceCode,
      slug: r.serviceSlug,
      name: r.serviceName,
    });
    const selectedAddonSet = new Set(r.request.selectedAddonIds ?? []);
    const reqInvoices = allInvoices.filter((inv) => inv.serviceRequestId === reqId);
    const reqInvoice = reqInvoices[0] ?? null;

    return {
      ...r.request,
      workflowStage:
        r.request.workflowStage || mapRequestStatusToWorkflowStage(r.request.status),
      serviceName: r.serviceName,
      serviceCode: r.serviceCode,
      serviceSlug: r.serviceSlug,
      basePriceIdr: r.basePriceIdr,
      serviceEstimatedDays: r.serviceEstimatedDays,
      isGhostwriting: isGw,
      customerName: r.customerName,
      customerEmail: r.customerEmail,
      customerPhone: r.request.contactPhone || r.customerPhone,
      selectedPackage: r.request.packageId
        ? (allPkgs.find((p) => p.id === r.request.packageId) ?? null)
        : null,
      selectedAddons: allAddons.filter((a) => selectedAddonSet.has(a.id)),
      supportingFile: r.request.supportingFileAssetId
        ? (fileMap.get(r.request.supportingFileAssetId) ?? null)
        : null,
      quotations: allQuos
        .filter((q) => q.serviceRequestId === reqId)
        .map((q) => ({
          ...q,
          items: allQuoItems.filter((it) => it.quotationId === q.id),
        })),
      contract: allContracts.find((c) => c.serviceRequestId === reqId) ?? null,
      invoice: reqInvoice
        ? {
            ...reqInvoice,
            payments: allPayments.filter((p) => p.invoiceId === reqInvoice.id),
          }
        : null,
      invoices: reqInvoices,
      project: allProjects.find((p) => p.serviceRequestId === reqId) ?? null,
      workflowLogs: allLogs.filter((l) => l.serviceRequestId === reqId),
    };
  });
}

export async function startKaryaRequestReview(
  serviceRequestId: number,
  actor: { id: number; name: string },
  adminNotes?: string,
  req?: Request,
) {
  const [sr] = await db
    .select()
    .from(serviceRequests)
    .where(and(eq(serviceRequests.id, serviceRequestId), isNull(serviceRequests.deletedAt)))
    .limit(1);
  if (!sr) throw new NotFoundError('Permintaan layanan tidak ditemukan.');

  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(serviceRequests)
      .set({
        status: 'UNDER_REVIEW',
        workflowStage: 'REVIEW',
        ...(adminNotes !== undefined ? { adminNotes } : {}),
        updatedAt: new Date(),
      })
      .where(eq(serviceRequests.id, sr.id))
      .returning();

    await tx.insert(serviceWorkflowLogs).values({
      serviceRequestId: sr.id,
      actorUserId: actor.id,
      actorLabel: actor.name,
      fromStatus: sr.status,
      toStatus: 'UNDER_REVIEW',
      stage: 'REVIEW',
      note: adminNotes?.trim() || 'Tim Limena Karya mulai meninjau kebutuhan proyek.',
    });

    return row;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'KARYA_REQUEST_REVIEW',
    entityType: 'SERVICE_REQUEST',
    entityId: sr.id,
    req,
  });

  return updated;
}

export async function createKaryaQuotation(
  input: {
    serviceRequestId: number;
    scopeSummary: string;
    estimatedDays: number;
    validUntil: string;
    discountIdr?: number;
    discountNote?: string | null;
    adminNotes?: string | null;
    items: QuotationLineItemInput[];
  },
  actor: { id: number; name: string },
  req?: Request,
) {
  const [sr] = await db
    .select()
    .from(serviceRequests)
    .where(and(eq(serviceRequests.id, input.serviceRequestId), isNull(serviceRequests.deletedAt)))
    .limit(1);
  if (!sr) throw new NotFoundError('Permintaan layanan tidak ditemukan.');

  const calc = calculateQuotationTotals(input.items, input.discountIdr ?? 0);
  if (calc.items.length === 0) {
    throw new AppError('Minimal satu item pekerjaan harus diisi.', 400, 'VALIDATION_ERROR');
  }
  if (calc.totalIdr < 100000) {
    throw new AppError(
      'Total akhir quotation setelah diskon minimal Rp 100.000.',
      400,
      'VALIDATION_ERROR',
    );
  }

  const existingQuos = await db
    .select()
    .from(quotations)
    .where(eq(quotations.serviceRequestId, sr.id));
  const revisionNumber = existingQuos.length + 1;

  const result = await db.transaction(async (tx) => {
    // Supersede any previously SENT quotation on the same request
    for (const oldQ of existingQuos) {
      if (oldQ.status === 'SENT' || oldQ.status === 'REVISION_REQUESTED') {
        await tx
          .update(quotations)
          .set({ status: 'SUPERSEDED', updatedAt: new Date() })
          .where(eq(quotations.id, oldQ.id));
      }
    }

    const [quo] = await tx
      .insert(quotations)
      .values({
        code: makeCode('QUO'),
        serviceRequestId: sr.id,
        subtotalIdr: calc.subtotalIdr,
        discountIdr: calc.discountIdr,
        discountNote: input.discountNote ?? null,
        amountIdr: calc.totalIdr,
        scopeSummary: input.scopeSummary,
        adminNotes: input.adminNotes ?? null,
        estimatedDays: input.estimatedDays,
        validUntil: input.validUntil.slice(0, 10),
        revisionNumber,
        status: 'SENT',
        sentAt: new Date(),
      })
      .returning();

    const savedItems = await tx
      .insert(quotationItems)
      .values(
        calc.items.map((it) => ({
          quotationId: quo.id,
          itemType: it.itemType,
          description: it.description,
          quantity: it.quantity,
          unitPriceIdr: it.unitPriceIdr,
          subtotalIdr: it.subtotalIdr,
        })),
      )
      .returning();

    const [updatedSr] = await tx
      .update(serviceRequests)
      .set({
        status: 'QUOTED',
        workflowStage: 'QUOTATION',
        updatedAt: new Date(),
      })
      .where(eq(serviceRequests.id, sr.id))
      .returning();

    await tx.insert(serviceWorkflowLogs).values({
      serviceRequestId: sr.id,
      actorUserId: actor.id,
      actorLabel: actor.name,
      fromStatus: sr.status,
      toStatus: 'QUOTED',
      stage: 'QUOTATION',
      note: `Quotation ${quo.code} (Rev #${revisionNumber}) dikirim sebesar Rp ${calc.totalIdr.toLocaleString('id-ID')}.`,
    });

    await tx.insert(notifications).values({
      userId: sr.customerUserId,
      title: `Quotation Baru: ${quo.code}`,
      message: `Penawaran resmi sebesar Rp ${calc.totalIdr.toLocaleString('id-ID')} untuk "${sr.projectTitle}" siap ditinjau di Portal Pelanggan.`,
      linkPath: '/pelanggan',
    });

    return { quotation: quo, items: savedItems, serviceRequest: updatedSr };
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'KARYA_QUOTATION_SEND',
    entityType: 'QUOTATION',
    entityId: result.quotation.id,
    req,
    metadata: {
      code: result.quotation.code,
      subtotalIdr: calc.subtotalIdr,
      discountIdr: calc.discountIdr,
      totalIdr: calc.totalIdr,
      revisionNumber,
    },
  });

  return result;
}

export async function respondKaryaQuotation(
  quotationId: number,
  input: {
    decision: 'APPROVE' | 'REJECT' | 'REQUEST_ADJUSTMENT';
    customerNotes?: string;
  },
  actor: { id: number; name: string; role: string },
  req?: Request,
) {
  const [quo] = await db
    .select()
    .from(quotations)
    .where(eq(quotations.id, quotationId))
    .limit(1);
  if (!quo) throw new NotFoundError('Quotation tidak ditemukan.');

  const [sr] = await db
    .select()
    .from(serviceRequests)
    .where(eq(serviceRequests.id, quo.serviceRequestId))
    .limit(1);
  if (!sr) throw new NotFoundError('Permintaan layanan tidak ditemukan.');

  if (sr.customerUserId !== actor.id && actor.role !== 'ADMIN') {
    throw new ForbiddenError('Hanya pelanggan terkait yang dapat merespons quotation.');
  }

  const check = validateQuotationCustomerDecision(
    quo.status,
    quo.validUntil,
    input.decision,
    input.customerNotes,
  );
  if (!check.valid) {
    throw new AppError(check.error ?? 'Keputusan quotation tidak valid.', 400, 'INVALID_STATE');
  }

  const nextQuoStatus =
    input.decision === 'APPROVE'
      ? 'APPROVED'
      : input.decision === 'REQUEST_ADJUSTMENT'
        ? 'REVISION_REQUESTED'
        : 'REJECTED';

  const nextSrStatus =
    input.decision === 'APPROVE'
      ? 'QUOTATION_APPROVED'
      : input.decision === 'REQUEST_ADJUSTMENT'
        ? 'QUOTATION_REVISION_REQUESTED'
        : 'QUOTATION_REJECTED';

  const nextStage = mapRequestStatusToWorkflowStage(nextSrStatus);

  const result = await db.transaction(async (tx) => {
    const [updatedQuo] = await tx
      .update(quotations)
      .set({
        status: nextQuoStatus,
        customerNotes: input.customerNotes?.trim() || null,
        respondedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(quotations.id, quo.id))
      .returning();

    const [updatedSr] = await tx
      .update(serviceRequests)
      .set({
        status: nextSrStatus,
        workflowStage: nextStage,
        updatedAt: new Date(),
      })
      .where(eq(serviceRequests.id, sr.id))
      .returning();

    const logNote =
      input.decision === 'APPROVE'
        ? `Pelanggan menyetujui quotation ${quo.code}. Siap diteruskan ke penyusunan kontrak digital.`
        : input.decision === 'REQUEST_ADJUSTMENT'
          ? `Pelanggan meminta penyesuaian quotation ${quo.code}: ${input.customerNotes?.trim()}`
          : `Pelanggan menolak quotation ${quo.code}: ${input.customerNotes?.trim()}`;

    await tx.insert(serviceWorkflowLogs).values({
      serviceRequestId: sr.id,
      actorUserId: actor.id,
      actorLabel: actor.name,
      fromStatus: sr.status,
      toStatus: nextSrStatus,
      stage: nextStage,
      note: logNote,
    });

    return { quotation: updatedQuo, serviceRequest: updatedSr };
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: `KARYA_QUOTATION_${input.decision}`,
    entityType: 'QUOTATION',
    entityId: quo.id,
    req,
    metadata: { code: quo.code, nextSrStatus },
  });

  return result;
}

export async function issueOrUpdateKaryaContract(
  serviceRequestId: number,
  input: {
    title?: string;
    clauses?: Partial<ServiceContractClauses>;
  },
  actor: { id: number; name: string },
  req?: Request,
) {
  const [srRow] = await db
    .select({
      sr: serviceRequests,
      serviceName: servicesCatalog.name,
      serviceCode: servicesCatalog.code,
      serviceSlug: servicesCatalog.slug,
      serviceEstimatedDays: servicesCatalog.estimatedDays,
    })
    .from(serviceRequests)
    .innerJoin(servicesCatalog, eq(serviceRequests.serviceId, servicesCatalog.id))
    .where(and(eq(serviceRequests.id, serviceRequestId), isNull(serviceRequests.deletedAt)))
    .limit(1);

  if (!srRow) throw new NotFoundError('Permintaan layanan tidak ditemukan.');
  const { sr } = srRow;
  const isGw = isGhostwritingService({
    code: srRow.serviceCode,
    slug: srRow.serviceSlug,
    name: srRow.serviceName,
  });

  const [approvedQuo] = await db
    .select()
    .from(quotations)
    .where(
      and(
        eq(quotations.serviceRequestId, sr.id),
        eq(quotations.status, 'APPROVED'),
      ),
    )
    .orderBy(desc(quotations.createdAt))
    .limit(1);

  if (!approvedQuo) {
    throw new AppError(
      'Kontrak hanya dapat diterbitkan setelah pelanggan menyetujui quotation resmi.',
      400,
      'QUOTATION_NOT_APPROVED',
    );
  }

  const defaults = buildDefaultContractClauses({
    projectTitle: sr.projectTitle,
    serviceName: srRow.serviceName,
    scopeSummary: approvedQuo.scopeSummary,
    estimatedDays: approvedQuo.estimatedDays || srRow.serviceEstimatedDays,
    totalValueIdr: approvedQuo.amountIdr,
    isGhostwriting: isGw,
  });

  const mergedClauses: ServiceContractClauses = {
    ...defaults,
    ...(input.clauses ?? {}),
    ...(isGw
      ? {
          ghostwriting: {
            ...defaults.ghostwriting!,
            ...(input.clauses?.ghostwriting ?? {}),
          },
        }
      : {}),
  };

  if (isGw) {
    const gw = mergedClauses.ghostwriting;
    if (
      !gw?.copyrightHolder?.trim() ||
      !gw?.manuscriptOwnership?.trim() ||
      !gw?.authorCredit?.trim() ||
      !gw?.confidentialityDetail?.trim() ||
      !gw?.clientMaterialUsage?.trim() ||
      !gw?.revisionLimit?.trim() ||
      !gw?.paymentSchedule?.trim() ||
      !gw?.terminationTerms?.trim()
    ) {
      throw new AppError(
        'Seluruh klausul wajib kontrak ghostwriting harus diisi secara tertulis.',
        400,
        'VALIDATION_ERROR',
      );
    }
  }

  const [existingContract] = await db
    .select()
    .from(contracts)
    .where(and(eq(contracts.serviceRequestId, sr.id), isNull(contracts.deletedAt)))
    .orderBy(desc(contracts.createdAt))
    .limit(1);

  const contractResult = await db.transaction(async (tx) => {
    let savedContract;
    const title =
      input.title?.trim() ||
      (isGw
        ? `Kontrak Ghostwriting Limena Karya: ${sr.projectTitle}`
        : `Kontrak Layanan Limena Karya: ${sr.projectTitle}`);

    if (existingContract && existingContract.approvalStatus !== 'SIGNED') {
      const nextVersion = (existingContract.versionNumber ?? 1) + 1;
      const [updated] = await tx
        .update(contracts)
        .set({
          title,
          termsSummary: mergedClauses.scope,
          isGhostwriting: isGw,
          contractClauses: mergedClauses,
          quotationId: approvedQuo.id,
          totalValueIdr: approvedQuo.amountIdr,
          versionNumber: nextVersion,
          approvalStatus: 'PENDING',
          copyrightTransferAgreed: false,
          status: 'DRAFT',
          updatedAt: new Date(),
        })
        .where(eq(contracts.id, existingContract.id))
        .returning();
      await tx.insert(contractVersions).values({
        contractId: updated.id,
        versionNumber: nextVersion,
        title: updated.title,
        termsSummary: updated.termsSummary,
        contractClauses: mergedClauses,
        totalValueIdr: updated.totalValueIdr,
        approvalStatus: 'PENDING',
        changeNote: `Pembaruan draf kontrak versi ${nextVersion}.`,
        createdByUserId: actor.id,
      });
      savedContract = updated;
    } else if (existingContract && existingContract.approvalStatus === 'SIGNED') {
      throw new AppError(
        'Kontrak untuk proyek ini sudah ditandatangani dan tidak dapat diubah langsung.',
        400,
        'CONTRACT_LOCKED',
      );
    } else {
      const [created] = await tx
        .insert(contracts)
        .values({
          code: makeCode(isGw ? 'CTR-GW' : 'CTR-KRY'),
          type: isGw ? 'KARYA_GHOSTWRITING' : 'KARYA_SERVICE',
          userId: sr.customerUserId,
          serviceRequestId: sr.id,
          quotationId: approvedQuo.id,
          title,
          termsSummary: mergedClauses.scope,
          isGhostwriting: isGw,
          contractClauses: mergedClauses,
          copyrightTransferAgreed: false,
          totalValueIdr: approvedQuo.amountIdr,
          versionNumber: 1,
          approvalStatus: 'PENDING',
          status: 'DRAFT',
          adminApprovedByUserId: actor.id,
          adminApprovedAt: new Date(),
        })
        .returning();
      await tx.insert(contractVersions).values({
        contractId: created.id,
        versionNumber: 1,
        title: created.title,
        termsSummary: created.termsSummary,
        contractClauses: mergedClauses,
        totalValueIdr: created.totalValueIdr,
        approvalStatus: 'PENDING',
        changeNote: 'Penerbitan draf kontrak awal.',
        createdByUserId: actor.id,
      });
      savedContract = created;
    }

    await tx
      .update(serviceRequests)
      .set({
        status: 'CONTRACT_DRAFT',
        workflowStage: 'CONTRACT',
        updatedAt: new Date(),
      })
      .where(eq(serviceRequests.id, sr.id));

    await tx.insert(serviceWorkflowLogs).values({
      serviceRequestId: sr.id,
      actorUserId: actor.id,
      actorLabel: actor.name,
      fromStatus: sr.status,
      toStatus: 'CONTRACT_DRAFT',
      stage: 'CONTRACT',
      note: `Kontrak digital ${savedContract.code} dikirim ke pelanggan untuk ditinjau & disetujui.`,
    });

    await tx.insert(notifications).values({
      userId: sr.customerUserId,
      title: `Kontrak Digital Siap Ditinjau: ${savedContract.code}`,
      message: isGw
        ? `Kontrak ghostwriting untuk "${sr.projectTitle}" memuat klausul hak cipta tertulis dan siap Anda tinjau.`
        : `Kontrak layanan untuk "${sr.projectTitle}" siap Anda tinjau dan setujui di Portal Pelanggan.`,
      linkPath: '/pelanggan',
    });

    return savedContract;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'KARYA_CONTRACT_ISSUE',
    entityType: 'CONTRACT',
    entityId: contractResult.id,
    req,
    metadata: { code: contractResult.code, isGhostwriting: isGw },
  });

  return contractResult;
}

export async function respondKaryaContract(
  contractId: number,
  input: {
    decision: 'SIGN' | 'REQUEST_REVISION';
    signedName?: string;
    notes?: string;
    copyrightTransferAgreed?: boolean;
    termsAccepted?: boolean;
  },
  actor: { id: number; name: string; role: string },
  req?: Request,
) {
  const [ctr] = await db
    .select()
    .from(contracts)
    .where(and(eq(contracts.id, contractId), isNull(contracts.deletedAt)))
    .limit(1);
  if (!ctr) throw new NotFoundError('Kontrak tidak ditemukan.');
  if (!ctr.serviceRequestId) {
    throw new AppError('Kontrak ini bukan kontrak layanan Limena Karya.', 400, 'INVALID_TYPE');
  }
  if (ctr.userId !== actor.id && actor.role !== 'ADMIN') {
    throw new ForbiddenError('Hanya pelanggan pemilik proyek yang dapat menandatangani kontrak.');
  }
  if (ctr.approvalStatus === 'SIGNED') {
    throw new AppError('Kontrak sudah ditandatangani.', 400, 'ALREADY_SIGNED');
  }

  if (input.decision === 'REQUEST_REVISION') {
    if (!input.notes || input.notes.trim().length < 5) {
      throw new AppError(
        'Tuliskan catatan perubahan kontrak minimal 5 karakter.',
        400,
        'VALIDATION_ERROR',
      );
    }
    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(contracts)
        .set({
          approvalStatus: 'REVISION_REQUESTED',
          authorNotes: input.notes!.trim(),
          copyrightTransferAgreed: false,
          updatedAt: new Date(),
        })
        .where(eq(contracts.id, ctr.id))
        .returning();

      await tx.insert(serviceWorkflowLogs).values({
        serviceRequestId: ctr.serviceRequestId!,
        actorUserId: actor.id,
        actorLabel: actor.name,
        fromStatus: 'CONTRACT_DRAFT',
        toStatus: 'CONTRACT_DRAFT',
        stage: 'CONTRACT',
        note: `Pelanggan meminta revisi kontrak ${ctr.code}: ${input.notes!.trim()}`,
      });
      return row;
    });
    return updated;
  }

  const check = validateContractForSigning({
    isGhostwriting: ctr.isGhostwriting,
    clauses: (ctr.contractClauses as ServiceContractClauses | null) ?? null,
    signedName: input.signedName ?? '',
    copyrightTransferAgreed: Boolean(input.copyrightTransferAgreed),
    termsAccepted: Boolean(input.termsAccepted),
  });
  if (!check.valid) {
    throw new AppError(check.error ?? 'Persetujuan kontrak belum lengkap.', 400, 'VALIDATION_ERROR');
  }

  const signed = await db.transaction(async (tx) => {
    const now = new Date();
    const [row] = await tx
      .update(contracts)
      .set({
        approvalStatus: 'SIGNED',
        status: 'ACTIVE',
        copyrightTransferAgreed: ctr.isGhostwriting ? true : Boolean(input.copyrightTransferAgreed),
        customerSignedName: input.signedName!.trim(),
        customerSignatureNote: input.notes?.trim() || null,
        customerSignedAt: now,
        authorApprovedAt: now,
        signedAt: now,
        updatedAt: now,
      })
      .where(eq(contracts.id, ctr.id))
      .returning();

    await tx
      .update(serviceRequests)
      .set({
        status: 'CONTRACT_SIGNED',
        workflowStage: 'CONTRACT',
        updatedAt: now,
      })
      .where(eq(serviceRequests.id, ctr.serviceRequestId!));

    await tx.insert(serviceWorkflowLogs).values({
      serviceRequestId: ctr.serviceRequestId!,
      actorUserId: actor.id,
      actorLabel: actor.name,
      fromStatus: 'CONTRACT_DRAFT',
      toStatus: 'CONTRACT_SIGNED',
      stage: 'CONTRACT',
      note: ctr.isGhostwriting
        ? `Kontrak ghostwriting ${ctr.code} ditandatangani oleh ${input.signedName!.trim()} dengan kesepakatan hak cipta tertulis eksplisit.`
        : `Kontrak layanan ${ctr.code} ditandatangani oleh ${input.signedName!.trim()}.`,
    });

    return row;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'KARYA_CONTRACT_SIGN',
    entityType: 'CONTRACT',
    entityId: ctr.id,
    req,
    metadata: {
      code: ctr.code,
      isGhostwriting: ctr.isGhostwriting,
      copyrightTransferAgreed: signed.copyrightTransferAgreed,
    },
  });

  return signed;
}

export async function issueKaryaInvoice(
  serviceRequestId: number,
  input: { amountIdr?: number; dueDays?: number },
  actor: { id: number; name: string },
  req?: Request,
) {
  const [sr] = await db
    .select()
    .from(serviceRequests)
    .where(and(eq(serviceRequests.id, serviceRequestId), isNull(serviceRequests.deletedAt)))
    .limit(1);
  if (!sr) throw new NotFoundError('Permintaan layanan tidak ditemukan.');

  const [ctr] = await db
    .select()
    .from(contracts)
    .where(
      and(
        eq(contracts.serviceRequestId, sr.id),
        eq(contracts.approvalStatus, 'SIGNED'),
        isNull(contracts.deletedAt),
      ),
    )
    .orderBy(desc(contracts.createdAt))
    .limit(1);

  if (!ctr) {
    throw new AppError(
      'Invoice hanya dapat diterbitkan setelah kontrak digital ditandatangani pelanggan.',
      400,
      'CONTRACT_NOT_SIGNED',
    );
  }

  const amountIdr = input.amountIdr ?? ctr.totalValueIdr ?? 0;
  if (amountIdr < 100000) {
    throw new AppError('Nominal invoice minimal Rp 100.000.', 400, 'VALIDATION_ERROR');
  }
  if (ctr.totalValueIdr && amountIdr > ctr.totalValueIdr) {
    throw new AppError(
      'Nominal invoice tidak boleh melebihi nilai kontrak.',
      400,
      'VALIDATION_ERROR',
    );
  }

  const result = await db.transaction(async (tx) => {
    const [inv] = await tx
      .insert(invoices)
      .values({
        code: makeCode('INV'),
        userId: sr.customerUserId,
        sourceType: 'KARYA_SERVICE',
        serviceRequestId: sr.id,
        amountIdr,
        status: 'UNPAID',
        dueDate: futureDateIso(input.dueDays ?? 7),
      })
      .returning();

    const [existingProj] = await tx
      .select()
      .from(clientProjects)
      .where(eq(clientProjects.serviceRequestId, sr.id))
      .limit(1);

    let project = existingProj;
    if (!project) {
      const parsedRevLimit = parseDefaultRevisionLimitFromContract(
        ctr.contractClauses?.ghostwriting?.revisionLimit ||
          ctr.contractClauses?.revisionTerms,
      );
      const [createdProj] = await tx
        .insert(clientProjects)
        .values({
          code: makeCode('PRJ'),
          serviceRequestId: sr.id,
          customerUserId: sr.customerUserId,
          title: sr.projectTitle,
          status: 'PENDING_PAYMENT',
          progressStage: 'BRIEF',
          progressPct: 10,
          briefSummary: sr.requirements,
          revisionLimit: parsedRevLimit,
          revisionsUsed: 0,
        })
        .returning();
      project = createdProj;
    }

    await tx
      .update(serviceRequests)
      .set({
        status: 'INVOICED',
        workflowStage: 'INVOICE',
        updatedAt: new Date(),
      })
      .where(eq(serviceRequests.id, sr.id));

    await tx.insert(serviceWorkflowLogs).values({
      serviceRequestId: sr.id,
      actorUserId: actor.id,
      actorLabel: actor.name,
      fromStatus: sr.status,
      toStatus: 'INVOICED',
      stage: 'INVOICE',
      note: `Invoice ${inv.code} diterbitkan sebesar Rp ${amountIdr.toLocaleString('id-ID')} (jatuh tempo ${inv.dueDate}).`,
    });

    await tx.insert(notifications).values({
      userId: sr.customerUserId,
      title: `Invoice Baru Diterbitkan: ${inv.code}`,
      message: `Tagihan sebesar Rp ${amountIdr.toLocaleString('id-ID')} untuk proyek "${sr.projectTitle}" siap dibayar di Portal Pelanggan.`,
      linkPath: '/pelanggan',
    });

    return { invoice: inv, project };
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'KARYA_INVOICE_ISSUE',
    entityType: 'INVOICE',
    entityId: result.invoice.id,
    req,
    metadata: { code: result.invoice.code, amountIdr },
  });

  return result;
}

export async function updateKaryaWorkStatus(
  serviceRequestId: number,
  nextStatus: 'IN_PROGRESS' | 'COMPLETED',
  note: string | undefined,
  actor: { id: number; name: string },
  req?: Request,
) {
  const [sr] = await db
    .select()
    .from(serviceRequests)
    .where(and(eq(serviceRequests.id, serviceRequestId), isNull(serviceRequests.deletedAt)))
    .limit(1);
  if (!sr) throw new NotFoundError('Permintaan layanan tidak ditemukan.');

  const paidInvoices = await db
    .select()
    .from(invoices)
    .where(
      and(
        eq(invoices.serviceRequestId, sr.id),
        eq(invoices.status, 'PAID'),
      ),
    );
  if (paidInvoices.length === 0 && sr.status !== 'PAID' && sr.status !== 'IN_PROGRESS') {
    throw new AppError(
      'Pengerjaan proyek hanya dapat dimulai setelah pembayaran invoice diverifikasi lunas.',
      400,
      'PAYMENT_REQUIRED',
    );
  }

  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(serviceRequests)
      .set({
        status: nextStatus,
        workflowStage: 'PRODUCTION',
        updatedAt: new Date(),
      })
      .where(eq(serviceRequests.id, sr.id))
      .returning();

    await tx
      .update(clientProjects)
      .set({
        status: nextStatus === 'COMPLETED' ? 'COMPLETED' : 'ACTIVE',
        ...(nextStatus === 'IN_PROGRESS' ? { startedAt: new Date() } : {}),
        ...(nextStatus === 'COMPLETED' ? { completedAt: new Date() } : {}),
        updatedAt: new Date(),
      })
      .where(eq(clientProjects.serviceRequestId, sr.id));

    await tx.insert(serviceWorkflowLogs).values({
      serviceRequestId: sr.id,
      actorUserId: actor.id,
      actorLabel: actor.name,
      fromStatus: sr.status,
      toStatus: nextStatus,
      stage: 'PRODUCTION',
      note:
        note?.trim() ||
        (nextStatus === 'COMPLETED'
          ? 'Pekerjaan layanan Limena Karya telah selesai diserahterimakan.'
          : 'Tim produksi Limena Karya memulai pengerjaan proyek.'),
    });

    await tx.insert(notifications).values({
      userId: sr.customerUserId,
      title:
        nextStatus === 'COMPLETED'
          ? `Proyek Selesai: ${sr.projectTitle}`
          : `Proyek Dimulai: ${sr.projectTitle}`,
      message:
        note?.trim() ||
        (nextStatus === 'COMPLETED'
          ? 'Seluruh hasil akhir proyek Anda telah diselesaikan.'
          : 'Tim Limena Karya telah memulai tahap produksi proyek Anda.'),
      linkPath: '/pelanggan',
    });

    return row;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: nextStatus === 'COMPLETED' ? 'KARYA_PROJECT_COMPLETE' : 'KARYA_PROJECT_START',
    entityType: 'SERVICE_REQUEST',
    entityId: sr.id,
    req,
  });

  return updated;
}

export async function recordPaymentSubmittedLog(
  invoiceId: number,
  actor: { id: number; name: string },
) {
  const [inv] = await db
    .select()
    .from(invoices)
    .where(eq(invoices.id, invoiceId))
    .limit(1);
  if (!inv || inv.sourceType !== 'KARYA_SERVICE' || !inv.serviceRequestId) return;

  await db
    .update(serviceRequests)
    .set({
      status: 'PAYMENT_SUBMITTED',
      workflowStage: 'PAYMENT',
      updatedAt: new Date(),
    })
    .where(eq(serviceRequests.id, inv.serviceRequestId));

  await db.insert(serviceWorkflowLogs).values({
    serviceRequestId: inv.serviceRequestId,
    actorUserId: actor.id,
    actorLabel: actor.name,
    fromStatus: 'INVOICED',
    toStatus: 'PAYMENT_SUBMITTED',
    stage: 'PAYMENT',
    note: `Konfirmasi pembayaran dikirim untuk invoice ${inv.code}. Menunggu verifikasi Admin.`,
  });
}

export async function recordPaymentVerifiedLog(
  invoiceId: number,
  approved: boolean,
  actor: { id: number; name: string },
) {
  const [inv] = await db
    .select()
    .from(invoices)
    .where(eq(invoices.id, invoiceId))
    .limit(1);
  if (!inv || inv.sourceType !== 'KARYA_SERVICE' || !inv.serviceRequestId) return;

  if (approved) {
    await db
      .update(serviceRequests)
      .set({
        status: 'PAID',
        workflowStage: 'PRODUCTION',
        updatedAt: new Date(),
      })
      .where(eq(serviceRequests.id, inv.serviceRequestId));

    await db
      .update(clientProjects)
      .set({
        status: 'ACTIVE',
        startedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(clientProjects.serviceRequestId, inv.serviceRequestId));

    await db.insert(serviceWorkflowLogs).values({
      serviceRequestId: inv.serviceRequestId,
      actorUserId: actor.id,
      actorLabel: actor.name,
      fromStatus: 'PAYMENT_SUBMITTED',
      toStatus: 'PAID',
      stage: 'PRODUCTION',
      note: `Pembayaran invoice ${inv.code} terverifikasi lunas. Proyek siap memasuki produksi.`,
    });
  } else {
    await db
      .update(serviceRequests)
      .set({
        status: 'INVOICED',
        workflowStage: 'INVOICE',
        updatedAt: new Date(),
      })
      .where(eq(serviceRequests.id, inv.serviceRequestId));

    await db.insert(serviceWorkflowLogs).values({
      serviceRequestId: inv.serviceRequestId,
      actorUserId: actor.id,
      actorLabel: actor.name,
      fromStatus: 'PAYMENT_SUBMITTED',
      toStatus: 'INVOICED',
      stage: 'INVOICE',
      note: `Pembayaran invoice ${inv.code} ditolak Admin. Silakan kirim ulang bukti yang valid.`,
    });
  }
}
