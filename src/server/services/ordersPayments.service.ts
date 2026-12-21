import crypto from 'node:crypto';
import type { Request } from 'express';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  books,
  cartItems,
  carts,
  clientProjects,
  contracts,
  inventoryMovements,
  invoices,
  notifications,
  orderItems,
  orders,
  paymentEvents,
  payments,
  productionJobs,
  royaltyLedger,
  serviceRequests,
  shipments,
  users,
} from '../../db/schema.ts';
import { ensureSeeded } from '../../db/seed.ts';
import {
  calculateOrderSubtotal,
  getProductionProgress,
} from '../../lib/domain.ts';
import { calculateContractRoyalty } from '../../lib/productionDomain.ts';
import { AppError, ForbiddenError, NotFoundError } from '../../lib/errors.ts';
import { recordAuditLog } from '../middleware/security.ts';

function makeCode(prefix: string): string {
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function futureDateIso(daysAhead: number): string {
  return new Date(Date.now() + daysAhead * 86400000).toISOString().slice(0, 10);
}

export async function getActiveCartV1(userId: number) {
  await ensureSeeded();
  let [cart] = await db
    .select()
    .from(carts)
    .where(and(eq(carts.userId, userId), eq(carts.status, 'ACTIVE')))
    .limit(1);

  if (!cart) {
    [cart] = await db
      .insert(carts)
      .values({ userId, status: 'ACTIVE' })
      .returning();
  }

  const items = await db
    .select({
      item: cartItems,
      bookTitle: books.title,
      bookSlug: books.slug,
      priceIdr: books.priceIdr,
      stock: books.stock,
    })
    .from(cartItems)
    .innerJoin(books, eq(cartItems.bookId, books.id))
    .where(eq(cartItems.cartId, cart.id));

  return {
    cart,
    items: items.map((r) => ({
      ...r.item,
      bookTitle: r.bookTitle,
      bookSlug: r.bookSlug,
      priceIdr: r.priceIdr,
      stock: r.stock,
      subtotalIdr: r.priceIdr * r.item.quantity,
    })),
  };
}

export async function upsertCartItemV1(
  userId: number,
  input: { bookId: number; quantity: number },
) {
  await ensureSeeded();
  const [book] = await db
    .select()
    .from(books)
    .where(and(eq(books.id, input.bookId), eq(books.isPublished, true), isNull(books.deletedAt)))
    .limit(1);

  if (!book) throw new NotFoundError('Buku tidak ditemukan.');
  if (book.stock < input.quantity) {
    throw new AppError(`Stok buku "${book.title}" tersisa ${book.stock}.`, 400, 'INSUFFICIENT_STOCK');
  }

  const { cart } = await getActiveCartV1(userId);
  const [existing] = await db
    .select()
    .from(cartItems)
    .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.bookId, input.bookId)))
    .limit(1);

  if (existing) {
    await db
      .update(cartItems)
      .set({ quantity: input.quantity, updatedAt: new Date() })
      .where(eq(cartItems.id, existing.id));
  } else {
    await db.insert(cartItems).values({
      cartId: cart.id,
      bookId: input.bookId,
      quantity: input.quantity,
    });
  }

  return getActiveCartV1(userId);
}

export async function listOrdersV1(actor: { id: number; role: string }) {
  await ensureSeeded();
  const isAdmin = actor.role === 'ADMIN';
  const orderRows = isAdmin
    ? await db
        .select()
        .from(orders)
        .where(isNull(orders.deletedAt))
        .orderBy(desc(orders.createdAt))
    : await db
        .select()
        .from(orders)
        .where(and(eq(orders.userId, actor.id), isNull(orders.deletedAt)))
        .orderBy(desc(orders.createdAt));

  const [allItems, allInvoices, allShipments] = await Promise.all([
    db
      .select({
        item: orderItems,
        bookTitle: books.title,
        bookSlug: books.slug,
      })
      .from(orderItems)
      .innerJoin(books, eq(orderItems.bookId, books.id)),
    db.select().from(invoices).where(isNull(invoices.deletedAt)),
    db.select().from(shipments),
  ]);

  return orderRows.map((o) => ({
    ...o,
    items: allItems
      .filter((i) => i.item.orderId === o.id)
      .map((i) => ({ ...i.item, bookTitle: i.bookTitle, bookSlug: i.bookSlug })),
    invoice: allInvoices.find((inv) => inv.orderId === o.id) ?? null,
    shipment: allShipments.find((s) => s.orderId === o.id) ?? null,
  }));
}

export async function createOrderV1(
  input: {
    recipientName: string;
    phone: string;
    shippingAddress: string;
    courier: string;
    items: Array<{ bookId: number; quantity: number }>;
  },
  actorId: number,
  req?: Request,
) {
  await ensureSeeded();

  const resolved: Array<{
    bookId: number;
    quantity: number;
    unitPriceIdr: number;
    subtotalIdr: number;
  }> = [];

  for (const item of input.items) {
    const [book] = await db
      .select()
      .from(books)
      .where(
        and(
          eq(books.id, item.bookId),
          eq(books.isPublished, true),
          isNull(books.deletedAt),
        ),
      )
      .limit(1);
    if (!book) throw new NotFoundError('Salah satu buku tidak ditemukan.');
    if (book.stock < item.quantity) {
      throw new AppError(
        `Stok buku "${book.title}" tersisa ${book.stock} eksemplar.`,
        400,
        'INSUFFICIENT_STOCK',
      );
    }
    resolved.push({
      bookId: book.id,
      quantity: item.quantity,
      unitPriceIdr: book.priceIdr,
      subtotalIdr: book.priceIdr * item.quantity,
    });
  }

  const totalIdr = calculateOrderSubtotal(resolved);

  const created = await db.transaction(async (tx) => {
    const [order] = await tx
      .insert(orders)
      .values({
        code: makeCode('ORD'),
        userId: actorId,
        recipientName: input.recipientName,
        phone: input.phone,
        shippingAddress: input.shippingAddress,
        totalIdr,
        status: 'PENDING_PAYMENT',
      })
      .returning();

    for (const item of resolved) {
      await tx.insert(orderItems).values({
        orderId: order.id,
        bookId: item.bookId,
        quantity: item.quantity,
        unitPriceIdr: item.unitPriceIdr,
        subtotalIdr: item.subtotalIdr,
      });
    }

    const [invoice] = await tx
      .insert(invoices)
      .values({
        code: makeCode('INV'),
        userId: actorId,
        sourceType: 'BOOK_ORDER',
        orderId: order.id,
        amountIdr: totalIdr,
        status: 'UNPAID',
        dueDate: futureDateIso(3),
      })
      .returning();

    const [shipment] = await tx
      .insert(shipments)
      .values({
        orderId: order.id,
        courier: input.courier,
        status: 'PREPARING',
      })
      .returning();

    await tx
      .update(carts)
      .set({ status: 'CHECKED_OUT', updatedAt: new Date() })
      .where(and(eq(carts.userId, actorId), eq(carts.status, 'ACTIVE')));

    return { order, invoice, shipment };
  });

  await recordAuditLog({
    actorUserId: actorId,
    action: 'ORDER_CREATE',
    entityType: 'ORDER',
    entityId: created.order.id,
    req,
    metadata: { code: created.order.code, totalIdr },
  });

  return created;
}

export async function updateOrderShipmentV1(
  orderId: number,
  input: { courier?: string; trackingNumber?: string; status: 'PREPARING' | 'SHIPPED' | 'DELIVERED' },
  actorId: number,
  req?: Request,
) {
  const [shipment] = await db
    .select()
    .from(shipments)
    .where(eq(shipments.orderId, orderId))
    .limit(1);
  if (!shipment) throw new NotFoundError('Data pengiriman tidak ditemukan.');

  const result = await db.transaction(async (tx) => {
    const [updatedShipment] = await tx
      .update(shipments)
      .set({
        ...(input.courier ? { courier: input.courier } : {}),
        ...(input.trackingNumber ? { trackingNumber: input.trackingNumber } : {}),
        status: input.status,
        ...(input.status === 'SHIPPED' ? { shippedAt: new Date() } : {}),
        ...(input.status === 'DELIVERED' ? { deliveredAt: new Date() } : {}),
        updatedAt: new Date(),
      })
      .where(eq(shipments.id, shipment.id))
      .returning();

    if (input.status === 'SHIPPED' || input.status === 'DELIVERED') {
      await tx
        .update(orders)
        .set({ status: input.status, updatedAt: new Date() })
        .where(eq(orders.id, orderId));
    }

    return updatedShipment;
  });

  await recordAuditLog({
    actorUserId: actorId,
    action: 'SHIPMENT_UPDATE',
    entityType: 'ORDER',
    entityId: orderId,
    req,
    metadata: { status: input.status, trackingNumber: input.trackingNumber },
  });

  return result;
}

export async function listInvoicesAndPaymentsV1(actor: { id: number; role: string }) {
  await ensureSeeded();
  const isAdmin = actor.role === 'ADMIN';
  const rows = isAdmin
    ? await db
        .select({
          invoice: invoices,
          customerName: users.name,
          customerEmail: users.email,
        })
        .from(invoices)
        .innerJoin(users, eq(invoices.userId, users.id))
        .where(isNull(invoices.deletedAt))
        .orderBy(desc(invoices.createdAt))
    : await db
        .select({
          invoice: invoices,
          customerName: users.name,
          customerEmail: users.email,
        })
        .from(invoices)
        .innerJoin(users, eq(invoices.userId, users.id))
        .where(and(eq(invoices.userId, actor.id), isNull(invoices.deletedAt)))
        .orderBy(desc(invoices.createdAt));

  const [allPayments, allEvents] = await Promise.all([
    db.select().from(payments).orderBy(desc(payments.createdAt)),
    db.select().from(paymentEvents).orderBy(desc(paymentEvents.createdAt)),
  ]);

  return rows.map((r) => ({
    ...r.invoice,
    customerName: r.customerName,
    customerEmail: r.customerEmail,
    payments: allPayments
      .filter((p) => p.invoiceId === r.invoice.id)
      .map((p) => ({
        ...p,
        events: allEvents.filter((e) => e.paymentId === p.id),
      })),
  }));
}

export async function submitPaymentForInvoiceV1(
  invoiceId: number,
  input: {
    method: string;
    referenceCode: string;
    amountIdr?: number;
    proofAssetId?: number;
  },
  actor: { id: number; role: string },
  req?: Request,
) {
  const [inv] = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.id, invoiceId), isNull(invoices.deletedAt)))
    .limit(1);
  if (!inv) throw new NotFoundError('Invoice tidak ditemukan.');

  if (inv.userId !== actor.id && actor.role !== 'ADMIN') {
    throw new ForbiddenError('Anda tidak berhak mengirim pembayaran untuk invoice ini.');
  }
  if (inv.status === 'PAID') {
    throw new AppError('Invoice sudah berstatus lunas.', 400, 'ALREADY_PAID');
  }

  const result = await db.transaction(async (tx) => {
    const [payment] = await tx
      .insert(payments)
      .values({
        code: makeCode('PMT'),
        invoiceId: inv.id,
        userId: actor.id,
        amountIdr: input.amountIdr ?? inv.amountIdr,
        method: input.method,
        referenceCode: input.referenceCode,
        proofAssetId: input.proofAssetId ?? null,
        status: 'SUBMITTED',
      })
      .returning();

    await tx.insert(paymentEvents).values({
      paymentId: payment.id,
      eventType: 'PROOF_UPLOADED',
      actorUserId: actor.id,
      notes: `Bukti transfer dikirim (${input.method} / ${input.referenceCode}).`,
    });

    const [updatedInv] = await tx
      .update(invoices)
      .set({
        status: 'AWAITING_VERIFICATION',
        paymentMethod: input.method,
        paymentReference: input.referenceCode,
        paymentProofAssetId: input.proofAssetId ?? null,
        paidAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(invoices.id, inv.id))
      .returning();

    return { payment, invoice: updatedInv };
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: 'PAYMENT_SUBMIT',
    entityType: 'PAYMENT',
    entityId: result.payment.id,
    req,
    metadata: { invoiceId: inv.id, referenceCode: input.referenceCode },
  });

  return result;
}

export async function verifyPaymentByIdV1(
  paymentId: string,
  input: { decision: 'APPROVE' | 'REJECT'; notes?: string },
  actorId: number,
  req?: Request,
) {
  const [pmt] = await db
    .select()
    .from(payments)
    .where(eq(payments.id, paymentId))
    .limit(1);
  if (!pmt) throw new NotFoundError('Transaksi pembayaran tidak ditemukan.');

  const [inv] = await db
    .select()
    .from(invoices)
    .where(eq(invoices.id, pmt.invoiceId))
    .limit(1);
  if (!inv) throw new NotFoundError('Invoice terkait tidak ditemukan.');

  if (pmt.status === 'VERIFIED' && input.decision === 'APPROVE') {
    return { payment: pmt, invoice: inv, idempotent: true };
  }

  const result = await db.transaction(async (tx) => {
    if (input.decision === 'REJECT') {
      const [rejectedPmt] = await tx
        .update(payments)
        .set({
          status: 'REJECTED',
          verifiedByUserId: actorId,
          verifiedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(payments.id, pmt.id))
        .returning();

      await tx.insert(paymentEvents).values({
        paymentId: pmt.id,
        eventType: 'REJECTED',
        actorUserId: actorId,
        notes: input.notes ?? 'Pembayaran ditolak admin.',
      });

      const [rejectedInv] = await tx
        .update(invoices)
        .set({
          status: 'REJECTED',
          verifiedByUserId: actorId,
          verifiedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(invoices.id, inv.id))
        .returning();

      return { payment: rejectedPmt, invoice: rejectedInv };
    }

    const [verifiedPmt] = await tx
      .update(payments)
      .set({
        status: 'VERIFIED',
        verifiedByUserId: actorId,
        verifiedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(payments.id, pmt.id))
      .returning();

    await tx.insert(paymentEvents).values({
      paymentId: pmt.id,
      eventType: 'VERIFIED',
      actorUserId: actorId,
      notes: input.notes ?? 'Pembayaran diverifikasi admin LIMENA.',
    });

    const [paidInv] = await tx
      .update(invoices)
      .set({
        status: 'PAID',
        paidAt: inv.paidAt ?? new Date(),
        verifiedByUserId: actorId,
        verifiedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(invoices.id, inv.id))
      .returning();

    if (inv.sourceType === 'KARYA_SERVICE' && inv.serviceRequestId) {
      const [sr] = await tx
        .select()
        .from(serviceRequests)
        .where(eq(serviceRequests.id, inv.serviceRequestId))
        .limit(1);

      if (sr) {
        await tx
          .update(serviceRequests)
          .set({ status: 'IN_PROGRESS', updatedAt: new Date() })
          .where(eq(serviceRequests.id, sr.id));

        await tx
          .update(contracts)
          .set({ status: 'SIGNED', signedAt: new Date(), updatedAt: new Date() })
          .where(eq(contracts.serviceRequestId, sr.id));

        const [existingProj] = await tx
          .select({ id: clientProjects.id })
          .from(clientProjects)
          .where(eq(clientProjects.serviceRequestId, sr.id))
          .limit(1);

        if (existingProj) {
          await tx
            .update(clientProjects)
            .set({ status: 'ACTIVE', startedAt: new Date(), updatedAt: new Date() })
            .where(eq(clientProjects.id, existingProj.id));
        } else {
          await tx.insert(clientProjects).values({
            code: makeCode('PRJ'),
            serviceRequestId: sr.id,
            customerUserId: sr.customerUserId,
            title: sr.projectTitle,
            status: 'ACTIVE',
            startedAt: new Date(),
          });
        }

        const [existingJob] = await tx
          .select({ id: productionJobs.id })
          .from(productionJobs)
          .where(eq(productionJobs.serviceRequestId, sr.id))
          .limit(1);

        if (!existingJob) {
          await tx.insert(productionJobs).values({
            code: makeCode('PRD'),
            title: sr.projectTitle,
            imprint: 'KARYA',
            serviceRequestId: sr.id,
            ownerUserId: sr.customerUserId,
            stage: 'EDITING',
            progressPct: getProductionProgress('EDITING'),
            notes: 'Pembayaran terverifikasi. Proyek Limena Karya dimulai.',
          });
        }
      }
    }

    if (inv.sourceType === 'BOOK_ORDER' && inv.orderId) {
      await tx
        .update(orders)
        .set({ status: 'PAID', updatedAt: new Date() })
        .where(eq(orders.id, inv.orderId));

      const items = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, inv.orderId));

      const periodMonth = new Date().toISOString().slice(0, 7);
      for (const item of items) {
        const [book] = await tx
          .select()
          .from(books)
          .where(eq(books.id, item.bookId))
          .limit(1);
        if (book) {
          await tx
            .update(books)
            .set({
              stock: Math.max(0, book.stock - item.quantity),
              updatedAt: new Date(),
            })
            .where(eq(books.id, book.id));

          await tx.insert(inventoryMovements).values({
            bookId: book.id,
            movementType: 'ORDER_OUT',
            quantityDelta: -item.quantity,
            referenceCode: inv.code,
          });

          const [existingRoyalty] = await tx
            .select({ id: royaltyLedger.id })
            .from(royaltyLedger)
            .where(
              and(
                eq(royaltyLedger.orderId, inv.orderId),
                eq(royaltyLedger.bookId, book.id),
              ),
            )
            .limit(1);

          if (!existingRoyalty) {
            let effectiveRatePct = book.royaltyRatePct;
            let contractId: number | null = null;
            if (book.authorUserId) {
              const [activeContract] = await tx
                .select()
                .from(contracts)
                .where(
                  and(
                    eq(contracts.userId, book.authorUserId),
                    eq(contracts.type, 'PUSTAKA_PUBLISHING'),
                    isNull(contracts.deletedAt),
                  ),
                )
                .orderBy(desc(contracts.createdAt))
                .limit(1);
              if (activeContract && typeof activeContract.royaltyPct === 'number') {
                effectiveRatePct = activeContract.royaltyPct;
                contractId = activeContract.id;
              }
            }
            const calc = calculateContractRoyalty({
              grossRevenueIdr: item.subtotalIdr,
              royaltyPct: effectiveRatePct,
            });
            await tx.insert(royaltyLedger).values({
              bookId: book.id,
              authorUserId: book.authorUserId,
              orderId: inv.orderId,
              contractId,
              periodMonth,
              unitsSold: item.quantity,
              grossRevenueIdr: item.subtotalIdr,
              royaltyPct: Math.round(calc.effectiveRoyaltyPct),
              grossRoyaltyIdr: calc.grossRoyaltyIdr,
              contractDeductionIdr: calc.deductionIdr,
              royaltyAmountIdr: calc.netRoyaltyIdr,
              payoutStatus: 'ACCRUED',
            });
          }
        }
      }
    }

    await tx.insert(notifications).values({
      userId: inv.userId,
      title: `Pembayaran ${inv.code} Terverifikasi`,
      message: `Pembayaran invoice ${inv.code} telah diverifikasi oleh tim administrasi LIMENA.`,
      linkPath: '/portal-pelanggan',
    });

    return { payment: verifiedPmt, invoice: paidInv };
  });

  await recordAuditLog({
    actorUserId: actorId,
    action: input.decision === 'APPROVE' ? 'PAYMENT_VERIFY_APPROVE' : 'PAYMENT_VERIFY_REJECT',
    entityType: 'PAYMENT',
    entityId: pmt.id,
    req,
    metadata: { invoiceId: inv.id },
  });

  return result;
}
