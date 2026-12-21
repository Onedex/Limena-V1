import crypto from 'node:crypto';
import type { Request } from 'express';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  contracts,
  fileAssets,
  invoices,
  notifications,
  quotationItems,
  quotations,
  servicePackages,
  serviceRequests,
  servicesCatalog,
  users,
} from '../../db/schema.ts';
import { ensureSeeded } from '../../db/seed.ts';
import { getNextServiceRequestStatusOnAction } from '../../lib/domain.ts';
import { AppError, ForbiddenError, NotFoundError } from '../../lib/errors.ts';
import { recordAuditLog } from '../middleware/security.ts';

function makeCode(prefix: string): string {
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function futureDateIso(daysAhead: number): string {
  return new Date(Date.now() + daysAhead * 86400000).toISOString().slice(0, 10);
}

export async function listServicesAndPackagesV1() {
  await ensureSeeded();
  const [services, packages] = await Promise.all([
    db.select().from(servicesCatalog).where(eq(servicesCatalog.isActive, true)),
    db.select().from(servicePackages).where(eq(servicePackages.isActive, true)),
  ]);

  return services.map((s) => ({
    ...s,
    packages: packages.filter((p) => p.serviceId === s.id),
  }));
}

export async function listServiceRequestsV1(actor: { id: number; role: string }) {
  await ensureSeeded();
  const isStaff = actor.role === 'ADMIN' || actor.role === 'EDITOR';

  const rows = isStaff
    ? await db
        .select({
          request: serviceRequests,
          serviceName: servicesCatalog.name,
          serviceCode: servicesCatalog.code,
          customerName: users.name,
          customerEmail: users.email,
        })
        .from(serviceRequests)
        .innerJoin(servicesCatalog, eq(serviceRequests.serviceId, servicesCatalog.id))
        .innerJoin(users, eq(serviceRequests.customerUserId, users.id))
        .where(isNull(serviceRequests.deletedAt))
        .orderBy(desc(serviceRequests.createdAt))
    : await db
        .select({
          request: serviceRequests,
          serviceName: servicesCatalog.name,
          serviceCode: servicesCatalog.code,
          customerName: users.name,
          customerEmail: users.email,
        })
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

  const [allQuotations, allItems] = await Promise.all([
    db.select().from(quotations).orderBy(desc(quotations.createdAt)),
    db.select().from(quotationItems),
  ]);

  return rows.map((r) => ({
    ...r.request,
    serviceName: r.serviceName,
    serviceCode: r.serviceCode,
    customerName: r.customerName,
    customerEmail: r.customerEmail,
    quotations: allQuotations
      .filter((q) => q.serviceRequestId === r.request.id)
      .map((q) => ({
        ...q,
        items: allItems.filter((i) => i.quotationId === q.id),
      })),
  }));
}

export async function createServiceRequestV1(
  input: {
    serviceId: number;
    projectTitle: string;
    requirements: string;
    wordCountEstimate?: number | null;
    targetDeadline?: string | null;
    fileAssetId?: number;
  },
  actor: { id: number; role: string },
  req?: Request,
) {
  await ensureSeeded();
  const [svc] = await db
    .select()
    .from(servicesCatalog)
    .where(eq(servicesCatalog.id, input.serviceId))
    .limit(1);
  if (!svc) throw new NotFoundError('Layanan Limena Karya tidak ditemukan.');

  const [created] = await db
    .insert(serviceRequests)
    .values({
      code: makeCode('LK'),
      customerUserId: actor.id,
      serviceId: input.serviceId,
      projectTitle: input.projectTitle,
      requirements: input.requirements,
      wordCountEstimate: input.wordCountEstimate ?? null,
      targetDeadline: input.targetDeadline ?? null,
      status: 'REQUESTED',
    })
    .returning();

  if (input.fileAssetId) {
    await db
      .update(fileAssets)
      .set({ entityId: created.id })
      .where(
        and(
          eq(fileAssets.id, input.fileAssetId),
          eq(fileAssets.uploadedByUserId, actor.id),
        ),
      );
  }

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'SERVICE_REQUEST_CREATE',
    entityType: 'SERVICE_REQUEST',
    entityId: created.id,
    req,
    metadata: { code: created.code, serviceCode: svc.code },
  });

  return created;
}

export async function listQuotationsV1(actor: { id: number; role: string }) {
  await ensureSeeded();
  const isStaff = actor.role === 'ADMIN' || actor.role === 'EDITOR';

  const rows = isStaff
    ? await db
        .select({
          quotation: quotations,
          serviceRequest: serviceRequests,
        })
        .from(quotations)
        .innerJoin(
          serviceRequests,
          eq(quotations.serviceRequestId, serviceRequests.id),
        )
        .orderBy(desc(quotations.createdAt))
    : await db
        .select({
          quotation: quotations,
          serviceRequest: serviceRequests,
        })
        .from(quotations)
        .innerJoin(
          serviceRequests,
          eq(quotations.serviceRequestId, serviceRequests.id),
        )
        .where(eq(serviceRequests.customerUserId, actor.id))
        .orderBy(desc(quotations.createdAt));

  const items = await db.select().from(quotationItems);

  return rows.map((r) => ({
    ...r.quotation,
    projectTitle: r.serviceRequest.projectTitle,
    serviceRequestCode: r.serviceRequest.code,
    items: items.filter((i) => i.quotationId === r.quotation.id),
  }));
}

export async function createQuotationV1(
  input: {
    serviceRequestId: number;
    scopeSummary: string;
    estimatedDays: number;
    validDays: number;
    items?: Array<{ description: string; quantity: number; unitPriceIdr: number }>;
    amountIdr?: number;
  },
  actorId: number,
  req?: Request,
) {
  const [sr] = await db
    .select()
    .from(serviceRequests)
    .where(
      and(
        eq(serviceRequests.id, input.serviceRequestId),
        isNull(serviceRequests.deletedAt),
      ),
    )
    .limit(1);
  if (!sr) throw new NotFoundError('Permintaan layanan tidak ditemukan.');

  const transition = getNextServiceRequestStatusOnAction(
    sr.status as any,
    'SEND_QUOTATION',
  );
  if (!transition.valid || !transition.nextStatus) {
    throw new AppError(
      transition.error ?? 'Status permintaan layanan tidak valid untuk quotation.',
      400,
      'INVALID_STATE',
    );
  }

  const computedItems = (input.items ?? []).map((item) => ({
    ...item,
    subtotalIdr: item.quantity * item.unitPriceIdr,
  }));
  const totalAmount =
    computedItems.length > 0
      ? computedItems.reduce((sum, i) => sum + i.subtotalIdr, 0)
      : input.amountIdr ?? 0;

  if (totalAmount < 100000) {
    throw new AppError('Nominal total quotation minimal Rp 100.000.', 400, 'VALIDATION_ERROR');
  }

  const result = await db.transaction(async (tx) => {
    const [quo] = await tx
      .insert(quotations)
      .values({
        code: makeCode('QUO'),
        serviceRequestId: sr.id,
        amountIdr: totalAmount,
        scopeSummary: input.scopeSummary,
        estimatedDays: input.estimatedDays,
        validUntil: futureDateIso(input.validDays),
        status: 'SENT',
      })
      .returning();

    const savedItems = [];
    if (computedItems.length > 0) {
      for (const item of computedItems) {
        const [qi] = await tx
          .insert(quotationItems)
          .values({
            quotationId: quo.id,
            description: item.description,
            quantity: item.quantity,
            unitPriceIdr: item.unitPriceIdr,
            subtotalIdr: item.subtotalIdr,
          })
          .returning();
        savedItems.push(qi);
      }
    }

    const [updatedSr] = await tx
      .update(serviceRequests)
      .set({ status: transition.nextStatus, updatedAt: new Date() })
      .where(eq(serviceRequests.id, sr.id))
      .returning();

    await tx.insert(notifications).values({
      userId: sr.customerUserId,
      title: `Penawaran Harga Baru: ${quo.code}`,
      message: `Quotation untuk proyek "${sr.projectTitle}" telah diterbitkan. Silakan tinjau dan setujui di Portal Pelanggan.`,
      linkPath: '/portal-pelanggan',
    });

    return { quotation: quo, items: savedItems, serviceRequest: updatedSr };
  });

  await recordAuditLog({
    actorUserId: actorId,
    action: 'QUOTATION_CREATE',
    entityType: 'QUOTATION',
    entityId: result.quotation.id,
    req,
    metadata: { amountIdr: totalAmount },
  });

  return result;
}

export async function respondQuotationV1(
  quotationId: number,
  input: { decision: 'APPROVE' | 'REJECT'; customerNotes?: string },
  actor: { id: number; role: string },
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
  if (!sr) throw new NotFoundError('Permintaan layanan terkait tidak ditemukan.');

  if (sr.customerUserId !== actor.id && actor.role !== 'ADMIN') {
    throw new ForbiddenError('Hanya pelanggan terkait yang dapat merespons quotation.');
  }

  const action =
    input.decision === 'APPROVE' ? 'APPROVE_QUOTATION' : 'REJECT_QUOTATION';
  const transition = getNextServiceRequestStatusOnAction(sr.status as any, action);
  if (!transition.valid || !transition.nextStatus) {
    throw new AppError(transition.error ?? 'Transisi quotation tidak valid.', 400, 'INVALID_STATE');
  }

  const result = await db.transaction(async (tx) => {
    const [updatedQuo] = await tx
      .update(quotations)
      .set({
        status: input.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED',
        customerNotes: input.customerNotes ?? null,
        respondedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(quotations.id, quo.id))
      .returning();

    let nextRequestStatus = transition.nextStatus!;
    let contract = null;
    let invoice = null;

    if (input.decision === 'APPROVE') {
      const [ctr] = await tx
        .insert(contracts)
        .values({
          code: makeCode('CTR'),
          type: 'KARYA_SERVICE',
          userId: sr.customerUserId,
          serviceRequestId: sr.id,
          title: `Kontrak Layanan Limena Karya: ${sr.projectTitle}`,
          termsSummary: quo.scopeSummary,
          totalValueIdr: quo.amountIdr,
          status: 'ACTIVE',
        })
        .returning();
      contract = ctr;

      const [inv] = await tx
        .insert(invoices)
        .values({
          code: makeCode('INV'),
          userId: sr.customerUserId,
          sourceType: 'KARYA_SERVICE',
          serviceRequestId: sr.id,
          amountIdr: quo.amountIdr,
          status: 'UNPAID',
          dueDate: futureDateIso(7),
        })
        .returning();
      invoice = inv;
      nextRequestStatus = 'INVOICED';
    }

    const [updatedSr] = await tx
      .update(serviceRequests)
      .set({ status: nextRequestStatus, updatedAt: new Date() })
      .where(eq(serviceRequests.id, sr.id))
      .returning();

    return { quotation: updatedQuo, serviceRequest: updatedSr, contract, invoice };
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: input.decision === 'APPROVE' ? 'QUOTATION_APPROVE' : 'QUOTATION_REJECT',
    entityType: 'QUOTATION',
    entityId: quo.id,
    req,
  });

  return result;
}
