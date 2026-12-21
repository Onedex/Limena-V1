import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response } from 'express';
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  books,
  cartItems,
  carts,
  contracts,
  ebookDownloads,
  fileAssets,
  inventoryMovements,
  invoices,
  notifications,
  orderItems,
  orders,
  paymentEvents,
  payments,
  royaltyLedger,
  shipments,
  users,
  vouchers,
} from '../../db/schema.ts';
import { ensureSeeded } from '../../db/seed.ts';
import { calculateContractRoyalty } from '../../lib/productionDomain.ts';
import { AppError, ForbiddenError, NotFoundError } from '../../lib/errors.ts';
import { recordAuditLog } from '../middleware/security.ts';

const COURIER_RATE_MAP: Record<string, number> = {
  'jne reguler': 15000,
  'jne yes': 30000,
  'jne oke': 12000,
  'sicepat reg': 14000,
  'sicepat best': 28000,
  'j&t express': 15000,
  'pos indonesia': 13000,
  'digital / ebook only': 0,
  'ebook only': 0,
};

function resolveServerShippingCost(courier: string): number {
  const key = courier.trim().toLowerCase();
  if (key in COURIER_RATE_MAP) {
    return COURIER_RATE_MAP[key]!;
  }
  return 15000;
}

const EPHEMERAL_EBOOK_SECRET = crypto.randomBytes(32).toString('hex');

function getEbookSigningSecret(): string {
  return process.env['EBOOK_SIGNING_SECRET']?.trim() || EPHEMERAL_EBOOK_SECRET;
}

export function computePaymentWebhookSignature(params: {
  orderCode: string;
  transactionId: string;
  status: string;
  amount: number;
  secret: string;
}): string {
  const payload = `${params.orderCode}|${params.transactionId}|${params.status}|${params.amount}`;
  return crypto.createHmac('sha256', params.secret).update(payload).digest('hex');
}

function verifyWebhookSignature(payload: {
  orderCode: string;
  transactionId: string;
  status: string;
  amount: number;
  signature: string;
}): void {
  const secret = process.env['PAYMENT_WEBHOOK_SECRET']?.trim();
  if (!secret) {
    throw new AppError(
      'Webhook pembayaran belum dikonfigurasi pada server (PAYMENT_WEBHOOK_SECRET tidak tersedia).',
      503,
      'WEBHOOK_NOT_CONFIGURED',
    );
  }
  const provided = (payload.signature || '').trim().toLowerCase();
  if (!provided || !/^[0-9a-f]{64}$/.test(provided)) {
    throw new AppError('Signature webhook tidak valid.', 401, 'INVALID_SIGNATURE');
  }
  const expected = computePaymentWebhookSignature({
    orderCode: payload.orderCode,
    transactionId: payload.transactionId,
    status: payload.status,
    amount: payload.amount,
    secret,
  });
  const ok = crypto.timingSafeEqual(
    Buffer.from(provided, 'hex'),
    Buffer.from(expected, 'hex'),
  );
  if (!ok) {
    throw new AppError('Signature webhook tidak cocok.', 401, 'INVALID_SIGNATURE');
  }
}

function makeCode(prefix: string): string {
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function futureDateIso(daysAhead: number): string {
  return new Date(Date.now() + daysAhead * 86400000).toISOString().slice(0, 10);
}

// ==========================================================
// 1. CART MANAGEMENT
// ==========================================================
export async function getActiveCart(userId: number) {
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
      coverUrl: books.coverUrl,
      priceIdr: books.priceIdr,
      stock: books.stock,
      category: books.category,
    })
    .from(cartItems)
    .innerJoin(books, eq(cartItems.bookId, books.id))
    .where(eq(cartItems.cartId, cart.id));

  const mappedItems = items.map((r) => ({
    id: r.item.id,
    bookId: r.item.bookId,
    quantity: r.item.quantity,
    bookTitle: r.bookTitle,
    bookSlug: r.bookSlug,
    coverUrl: r.coverUrl,
    priceIdr: r.priceIdr,
    stock: r.stock,
    category: r.category,
    subtotalIdr: r.priceIdr * r.item.quantity,
  }));

  const subtotalIdr = mappedItems.reduce((acc, i) => acc + i.subtotalIdr, 0);

  return {
    cartId: cart.id,
    items: mappedItems,
    subtotalIdr,
  };
}

export async function upsertCartItem(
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
  if (book.stock < input.quantity && book.stock >= 0) {
    throw new AppError(`Stok buku "${book.title}" tersisa ${book.stock}.`, 400, 'INSUFFICIENT_STOCK');
  }

  const { cartId } = await getActiveCart(userId);
  const [existing] = await db
    .select()
    .from(cartItems)
    .where(and(eq(cartItems.cartId, cartId), eq(cartItems.bookId, input.bookId)))
    .limit(1);

  if (existing) {
    await db
      .update(cartItems)
      .set({ quantity: input.quantity, updatedAt: new Date() })
      .where(eq(cartItems.id, existing.id));
  } else {
    await db.insert(cartItems).values({
      cartId,
      bookId: input.bookId,
      quantity: input.quantity,
    });
  }

  return getActiveCart(userId);
}

export async function removeCartItem(userId: number, cartItemId: string) {
  await ensureSeeded();
  const { cartId } = await getActiveCart(userId);
  await db
    .delete(cartItems)
    .where(and(eq(cartItems.id, cartItemId), eq(cartItems.cartId, cartId)));
  return getActiveCart(userId);
}

// ==========================================================
// 2. VOUCHER VALIDATION
// ==========================================================
export async function validateAndApplyVoucher(code: string, subtotalIdr: number) {
  await ensureSeeded();
  const cleanCode = code.trim().toUpperCase();
  const [voucher] = await db
    .select()
    .from(vouchers)
    .where(and(eq(vouchers.code, cleanCode), eq(vouchers.isActive, true)))
    .limit(1);

  if (!voucher) {
    throw new AppError('Kode voucher tidak valid atau sudah tidak aktif.', 404, 'VOUCHER_INVALID');
  }

  if (voucher.usedCount >= voucher.quota) {
    throw new AppError('Kuota penggunaan voucher ini telah habis.', 400, 'VOUCHER_QUOTA_EXCEEDED');
  }

  if (subtotalIdr < voucher.minOrderAmountIdr) {
    throw new AppError(
      `Minimum belanja untuk voucher ini adalah Rp ${voucher.minOrderAmountIdr.toLocaleString('id-ID')}.`,
      400,
      'VOUCHER_MIN_AMOUNT',
    );
  }

  let discountIdr = 0;
  if (voucher.discountType === 'PERCENTAGE') {
    discountIdr = Math.round((subtotalIdr * voucher.discountValue) / 100);
    if (voucher.maxDiscountAmountIdr && discountIdr > voucher.maxDiscountAmountIdr) {
      discountIdr = voucher.maxDiscountAmountIdr;
    }
  } else {
    discountIdr = voucher.discountValue;
  }

  if (discountIdr > subtotalIdr) discountIdr = subtotalIdr;

  return {
    voucherId: voucher.id,
    code: voucher.code,
    discountType: voucher.discountType,
    discountValue: voucher.discountValue,
    discountIdr,
  };
}

// ==========================================================
// 3. CHECKOUT & ORDER CREATION
// ==========================================================
export async function createEcommerceOrder(
  userId: number,
  input: {
    recipientName: string;
    phone: string;
    shippingAddress: string;
    courier: string;
    shippingCostIdr: number;
    paymentMethod: string; // VA_BCA | QRIS | BANK_TRANSFER
    voucherCode?: string | null;
  },
  req?: Request,
) {
  await ensureSeeded();
  const cartData = await getActiveCart(userId);
  if (cartData.items.length === 0) {
    throw new AppError('Keranjang belanja Anda masih kosong.', 400, 'EMPTY_CART');
  }

  let discountIdr = 0;
  let appliedVoucherCode: string | null = null;
  if (input.voucherCode) {
    const vRes = await validateAndApplyVoucher(input.voucherCode, cartData.subtotalIdr);
    discountIdr = vRes.discountIdr;
    appliedVoucherCode = vRes.code;
  }

  const shippingCost = resolveServerShippingCost(input.courier || 'JNE Reguler');
  const totalIdr = Math.max(0, cartData.subtotalIdr - discountIdr) + shippingCost;

  // Validate stock for all items
  for (const item of cartData.items) {
    if (item.stock < item.quantity && item.stock >= 0) {
      throw new AppError(`Stok buku "${item.bookTitle}" tersisa ${item.stock}.`, 400, 'INSUFFICIENT_STOCK');
    }
  }

  const result = await db.transaction(async (tx) => {
    // 1. Create Order
    const [order] = await tx
      .insert(orders)
      .values({
        code: makeCode('ORD'),
        userId,
        recipientName: input.recipientName.trim(),
        phone: input.phone.trim(),
        shippingAddress: input.shippingAddress.trim(),
        totalIdr,
        status: 'PENDING_PAYMENT',
      })
      .returning();

    // 2. Create Order Items & Deduct Stock
    for (const item of cartData.items) {
      await tx.insert(orderItems).values({
        orderId: order.id,
        bookId: item.bookId,
        quantity: item.quantity,
        unitPriceIdr: item.priceIdr,
        subtotalIdr: item.priceIdr * item.quantity,
      });

      // Deduct stock
      await tx
        .update(books)
        .set({
          stock: sql`GREATEST(0, stock - ${item.quantity})`,
          salesCount: sql`sales_count + ${item.quantity}`,
          updatedAt: new Date(),
        })
        .where(eq(books.id, item.bookId));

      // Record inventory movement
      await tx.insert(inventoryMovements).values({
        bookId: item.bookId,
        movementType: 'ORDER_OUT',
        quantityDelta: -item.quantity,
        referenceCode: order.code,
      });
    }

    // 3. Create Invoice
    const [invoice] = await tx
      .insert(invoices)
      .values({
        code: makeCode('INV'),
        userId,
        sourceType: 'BOOK_ORDER',
        orderId: order.id,
        amountIdr: totalIdr,
        status: 'UNPAID',
        paymentMethod: input.paymentMethod,
        dueDate: futureDateIso(1), // 24 hours expiry for ecommerce
      })
      .returning();

    // 4. Create Initial Payment record (Pending Gateway Charge)
    const [payment] = await tx
      .insert(payments)
      .values({
        code: makeCode('PAY'),
        invoiceId: invoice.id,
        userId,
        amountIdr: totalIdr,
        method: input.paymentMethod,
        referenceCode: `GATEWAY-TX-${order.code}`,
        status: 'SUBMITTED',
      })
      .returning();

    await tx.insert(paymentEvents).values({
      paymentId: payment.id,
      eventType: 'CREATED',
      actorUserId: userId,
      notes: `Transaksi pembayaran e-commerce dibuat via ${input.paymentMethod}.`,
    });

    // 5. Create Shipment record
    await tx.insert(shipments).values({
      orderId: order.id,
      courier: input.courier || 'JNE Reguler',
      status: 'PREPARING',
    });

    // 6. Increment voucher usage if applied
    if (appliedVoucherCode) {
      await tx
        .update(vouchers)
        .set({
          usedCount: sql`used_count + 1`,
          updatedAt: new Date(),
        })
        .where(eq(vouchers.code, appliedVoucherCode));
    }

    // 7. Clear cart items and mark cart checked out
    await tx.delete(cartItems).where(eq(cartItems.cartId, cartData.cartId));
    await tx
      .update(carts)
      .set({ status: 'CHECKED_OUT', updatedAt: new Date() })
      .where(eq(carts.id, cartData.cartId));

    return { order, invoice, payment };
  });

  await recordAuditLog({
    actorUserId: userId,
    action: 'ECOMMERCE_ORDER_CREATE',
    entityType: 'ORDER',
    entityId: String(result.order.id),
    req,
    metadata: { code: result.order.code, totalIdr, paymentMethod: input.paymentMethod },
  });

  return result;
}

// ==========================================================
// 4. PAYMENT GATEWAY ADAPTER & WEBHOOK HANDLER
// ==========================================================
export interface PaymentWebhookPayload {
  orderCode: string;
  transactionId: string;
  status: 'SUCCESS' | 'FAILED' | 'EXPIRED';
  amount: number;
  paymentMethod: string;
  signature: string;
}

export async function processPaymentWebhook(payload: PaymentWebhookPayload, req?: Request) {
  // 0. Always verify HMAC-SHA256 webhook signature (fail-closed)
  verifyWebhookSignature(payload);

  await ensureSeeded();

  // 1. Find Order by code
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.code, payload.orderCode))
    .limit(1);

  if (!order) {
    throw new NotFoundError(`Pesanan dengan kode ${payload.orderCode} tidak ditemukan.`);
  }

  // 2. Find Invoice & Payment (null-check invoice before accessing invoice.id)
  const [invoice] = await db
    .select()
    .from(invoices)
    .where(eq(invoices.orderId, order.id))
    .limit(1);

  if (!invoice) {
    throw new NotFoundError('Invoice pesanan tidak ditemukan.');
  }

  const [payment] = await db
    .select()
    .from(payments)
    .where(eq(payments.invoiceId, invoice.id))
    .limit(1);

  if (!payment) {
    throw new NotFoundError('Data pembayaran pesanan tidak ditemukan.');
  }

  // 3. Verify exact amount
  if (Number(payload.amount) !== Number(order.totalIdr)) {
    throw new AppError('Nominal pembayaran webhook tidak sesuai dengan total tagihan.', 400, 'AMOUNT_MISMATCH');
  }

  // 4. Idempotency check
  if (payment.status === 'VERIFIED' && payload.status === 'SUCCESS') {
    return { success: true, message: 'Webhook sudah diproses sebelumnya (idempotent).' };
  }
  if (
    (order.status === 'FAILED' || order.status === 'EXPIRED') &&
    (payload.status === 'FAILED' || payload.status === 'EXPIRED')
  ) {
    return { success: true, message: 'Webhook status gagal/kedaluwarsa sudah diproses sebelumnya (idempotent).' };
  }

  const result = await db.transaction(async (tx) => {
    if (payload.status === 'SUCCESS') {
      // Update Payment
      await tx
        .update(payments)
        .set({
          status: 'VERIFIED',
          verifiedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(payments.id, payment.id));

      await tx.insert(paymentEvents).values({
        paymentId: payment.id,
        eventType: 'VERIFIED',
        notes: `Webhook gateway sukses diterima (Ref: ${payload.transactionId}).`,
      });

      // Update Invoice
      await tx
        .update(invoices)
        .set({
          status: 'PAID',
          paidAt: new Date(),
          verifiedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(invoices.id, invoice.id));

      // Update Order Status
      await tx
        .update(orders)
        .set({
          status: 'PAID',
          updatedAt: new Date(),
        })
        .where(eq(orders.id, order.id));

      // Record contract-aware royalty ledger entries (idempotent per orderId + bookId)
      const items = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, order.id));

      const periodMonth = new Date().toISOString().slice(0, 7);
      for (const item of items) {
        const [existingEntry] = await tx
          .select({ id: royaltyLedger.id })
          .from(royaltyLedger)
          .where(
            and(
              eq(royaltyLedger.orderId, order.id),
              eq(royaltyLedger.bookId, item.bookId),
            ),
          )
          .limit(1);
        if (existingEntry) continue;

        const [book] = await tx
          .select()
          .from(books)
          .where(eq(books.id, item.bookId))
          .limit(1);
        if (!book) continue;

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
          orderId: order.id,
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

      // Create notification for customer
      await tx.insert(notifications).values({
        userId: order.userId,
        title: `Pembayaran Pesanan ${order.code} Lunas`,
        message: `Pembayaran Anda sebesar Rp ${order.totalIdr.toLocaleString('id-ID')} telah diverifikasi sistem. Pesanan sedang disiapkan.`,
        linkPath: '/pelanggan',
      });
    } else {
      // Failed or Expired (restore stock only if transitioning out of PENDING_PAYMENT)
      const shouldRestoreStock = order.status === 'PENDING_PAYMENT';
      const newStatus = payload.status === 'EXPIRED' ? 'EXPIRED' : 'FAILED';
      await tx
        .update(payments)
        .set({
          status: 'REJECTED',
          updatedAt: new Date(),
        })
        .where(eq(payments.id, payment.id));

      await tx.insert(paymentEvents).values({
        paymentId: payment.id,
        eventType: 'REJECTED',
        notes: `Pembayaran ${newStatus} dari gateway (Ref: ${payload.transactionId}).`,
      });

      await tx
        .update(invoices)
        .set({ status: 'REJECTED', updatedAt: new Date() })
        .where(eq(invoices.id, invoice.id));

      await tx
        .update(orders)
        .set({ status: newStatus, updatedAt: new Date() })
        .where(eq(orders.id, order.id));

      if (shouldRestoreStock) {
        const items = await tx
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, order.id));

        for (const item of items) {
          await tx
            .update(books)
            .set({
              stock: sql`stock + ${item.quantity}`,
              salesCount: sql`GREATEST(0, sales_count - ${item.quantity})`,
              updatedAt: new Date(),
            })
            .where(eq(books.id, item.bookId));

          await tx.insert(inventoryMovements).values({
            bookId: item.bookId,
            movementType: 'ADJUSTMENT',
            quantityDelta: item.quantity,
            referenceCode: `${order.code}-RESTOCK`,
          });
        }
      }
    }

    return { orderCode: order.code, status: payload.status };
  });

  await recordAuditLog({
    actorUserId: null,
    action: 'PAYMENT_WEBHOOK_PROCESSED',
    entityType: 'ORDER',
    entityId: String(order.id),
    req,
    metadata: { orderCode: order.code, status: payload.status, transactionId: payload.transactionId },
  });

  return result;
}

// ==========================================================
// 5. SECURE SIGNED EBOOK DOWNLOADS
// ==========================================================
export async function generateEbookDownloadToken(userId: number, bookId: number) {
  try {
    await ensureSeeded();
    // 1. Verify ownership: user has a paid, shipped, delivered, or completed order containing this book
    const userOrders = await db
      .select({ orderId: orders.id, status: orders.status })
      .from(orders)
      .where(
        and(
          eq(orders.userId, userId),
          inArray(orders.status, ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'COMPLETED']),
        ),
      );

    const orderIds = userOrders.map((o) => o.orderId);
    if (orderIds.length === 0) {
      throw new ForbiddenError('Anda belum memiliki pembelian yang lunas untuk mengunduh ebook ini.');
    }

    const [purchasedItem] = await db
      .select()
      .from(orderItems)
      .where(and(inArray(orderItems.orderId, orderIds), eq(orderItems.bookId, bookId)))
      .limit(1);

    if (!purchasedItem) {
      throw new ForbiddenError('Buku ini tidak ditemukan dalam riwayat pesanan lunas Anda.');
    }

    const [book] = await db
      .select({ id: books.id, title: books.title, ebookAssetId: books.ebookAssetId, ebookUrl: books.ebookUrl })
      .from(books)
      .where(eq(books.id, bookId))
      .limit(1);

    if (!book) {
      throw new NotFoundError('Buku tidak ditemukan.');
    }

    // 2. Generate HMAC token valid for 2 hours
    const expiresAt = new Date(Date.now() + 2 * 3600 * 1000);
    const rawData = `${userId}:${bookId}:${expiresAt.getTime()}`;
    const tokenHash = crypto
      .createHmac('sha256', getEbookSigningSecret())
      .update(rawData)
      .digest('hex');

    await db.insert(ebookDownloads).values({
      userId,
      bookId,
      orderId: purchasedItem.orderId,
      tokenHash,
      expiresAt,
    });

    const downloadUrl = `/api/ecommerce/ebooks/download?token=${tokenHash}&b=${bookId}`;
    return { downloadUrl, expiresAt: expiresAt.toISOString() };
  } catch (err) {
    console.error('generateEbookDownloadToken failed:', err);
    throw err;
  }
}

export async function verifyAndServeEbook(token: string, bookIdNum: number, res: Response, req?: Request) {
  await ensureSeeded();
  const [downloadRecord] = await db
    .select()
    .from(ebookDownloads)
    .where(eq(ebookDownloads.tokenHash, token))
    .limit(1);

  if (!downloadRecord || downloadRecord.bookId !== bookIdNum) {
    throw new ForbiddenError('Token unduhan ebook tidak valid.');
  }

  if (new Date() > new Date(downloadRecord.expiresAt)) {
    throw new ForbiddenError('Token unduhan ebook telah kedaluwarsa. Silakan minta tautan baru.');
  }

  // Find asset or file URL
  const [book] = await db
    .select({ title: books.title, ebookAssetId: books.ebookAssetId, ebookUrl: books.ebookUrl })
    .from(books)
    .where(eq(books.id, bookIdNum))
    .limit(1);

  if (!book) throw new NotFoundError('Buku tidak ditemukan.');

  let asset: any = null;
  if (book.ebookAssetId) {
    [asset] = await db
      .select()
      .from(fileAssets)
      .where(eq(fileAssets.id, book.ebookAssetId))
      .limit(1);
  }

  // Increment download count
  await db
    .update(ebookDownloads)
    .set({ downloadCount: sql`download_count + 1` })
    .where(eq(ebookDownloads.id, downloadRecord.id));

  // If fileAsset exists on disk (confined strictly inside object_storage)
  if (asset && asset.storageKey) {
    const rootDir = path.resolve(process.cwd(), 'object_storage');
    const resolvedPath = path.resolve(rootDir, String(asset.storageKey));

    if (
      resolvedPath.startsWith(rootDir + path.sep) &&
      fs.existsSync(resolvedPath)
    ) {
      const safeName = asset.originalName.replace(/["\\/]/g, '_');
      res.setHeader('Content-Type', asset.mimeType || 'application/epub+zip');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
      return res.sendFile(resolvedPath);
    }
  }

  // Fallback sample PDF/EPUB bytes if file asset not on physical disk
  const sampleContent = Buffer.from(
    `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj 2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj 3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >> endobj xref\ntrailer << /Root 1 0 R >>\n%%EOF\n`,
  );
  const safeTitle = (book.title || 'Ebook-Limena').replace(/[^a-zA-Z0-9-_]/g, '_');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}.pdf"`);
  return res.send(sampleContent);
}

// ==========================================================
// 6. ADMIN ECOMMERCE MANAGEMENT
// ==========================================================
export async function adminListOrders() {
  await ensureSeeded();
  const orderRows = await db
    .select({
      order: orders,
      userEmail: users.email,
      userName: users.name,
    })
    .from(orders)
    .innerJoin(users, eq(orders.userId, users.id))
    .where(isNull(orders.deletedAt))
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

  return orderRows.map((r) => ({
    ...r.order,
    userEmail: r.userEmail,
    userName: r.userName,
    items: allItems
      .filter((i) => i.item.orderId === r.order.id)
      .map((i) => ({ ...i.item, bookTitle: i.bookTitle, bookSlug: i.bookSlug })),
    invoice: allInvoices.find((inv) => inv.orderId === r.order.id) ?? null,
    shipment: allShipments.find((s) => s.orderId === r.order.id) ?? null,
  }));
}

export async function adminUpdateOrderStatus(orderId: number, status: string, req?: Request) {
  await ensureSeeded();
  const [updated] = await db
    .update(orders)
    .set({ status, updatedAt: new Date() })
    .where(eq(orders.id, orderId))
    .returning();

  if (!updated) throw new NotFoundError('Pesanan tidak ditemukan.');

  await recordAuditLog({
    actorUserId: (req as any)?.dbUser?.id ?? null,
    action: 'ADMIN_UPDATE_ORDER_STATUS',
    entityType: 'ORDER',
    entityId: String(orderId),
    req,
    metadata: { status },
  });

  return updated;
}

export async function adminUpdateShipment(
  orderId: number,
  input: { courier?: string; trackingNumber?: string; status?: string },
  req?: Request,
) {
  await ensureSeeded();
  const [existing] = await db
    .select()
    .from(shipments)
    .where(eq(shipments.orderId, orderId))
    .limit(1);

  let updated: any;
  if (existing) {
    [updated] = await db
      .update(shipments)
      .set({
        courier: input.courier ?? existing.courier,
        trackingNumber: input.trackingNumber ?? existing.trackingNumber,
        status: input.status ?? existing.status,
        shippedAt: input.status === 'SHIPPED' && !existing.shippedAt ? new Date() : existing.shippedAt,
        deliveredAt: input.status === 'DELIVERED' && !existing.deliveredAt ? new Date() : existing.deliveredAt,
        updatedAt: new Date(),
      })
      .where(eq(shipments.id, existing.id))
      .returning();
  } else {
    [updated] = await db
      .insert(shipments)
      .values({
        orderId,
        courier: input.courier || 'JNE Reguler',
        trackingNumber: input.trackingNumber || null,
        status: input.status || 'SHIPPED',
        shippedAt: new Date(),
      })
      .returning();
  }

  if (input.status === 'SHIPPED' || input.status === 'DELIVERED') {
    await db
      .update(orders)
      .set({ status: input.status === 'DELIVERED' ? 'COMPLETED' : 'SHIPPED', updatedAt: new Date() })
      .where(eq(orders.id, orderId));
  }

  await recordAuditLog({
    actorUserId: (req as any)?.dbUser?.id ?? null,
    action: 'ADMIN_UPDATE_SHIPMENT',
    entityType: 'ORDER',
    entityId: String(orderId),
    req,
    metadata: input,
  });

  return updated;
}

export async function adminListVouchers() {
  await ensureSeeded();
  return db.select().from(vouchers).orderBy(desc(vouchers.createdAt));
}

export async function adminUpsertVoucher(input: {
  id?: string;
  code: string;
  discountType: string;
  discountValue: number;
  minOrderAmountIdr?: number;
  maxDiscountAmountIdr?: number | null;
  quota?: number;
  expiresAt?: string | null;
  isActive?: boolean;
}) {
  await ensureSeeded();
  const cleanCode = input.code.trim().toUpperCase();
  if (input.id) {
    const [updated] = await db
      .update(vouchers)
      .set({
        code: cleanCode,
        discountType: input.discountType,
        discountValue: input.discountValue,
        minOrderAmountIdr: input.minOrderAmountIdr ?? 0,
        maxDiscountAmountIdr: input.maxDiscountAmountIdr ?? null,
        quota: input.quota ?? 100,
        expiresAt: input.expiresAt || null,
        isActive: input.isActive ?? true,
        updatedAt: new Date(),
      })
      .where(eq(vouchers.id, input.id))
      .returning();
    return updated;
  } else {
    const [created] = await db
      .insert(vouchers)
      .values({
        code: cleanCode,
        discountType: input.discountType,
        discountValue: input.discountValue,
        minOrderAmountIdr: input.minOrderAmountIdr ?? 0,
        maxDiscountAmountIdr: input.maxDiscountAmountIdr ?? null,
        quota: input.quota ?? 100,
        expiresAt: input.expiresAt || null,
        isActive: input.isActive ?? true,
      })
      .returning();
    return created;
  }
}

export async function adminGetSalesAnalytics() {
  await ensureSeeded();
  const allOrders = await db.select().from(orders).where(isNull(orders.deletedAt));
  const paidOrders = allOrders.filter((o) => o.status === 'PAID' || o.status === 'COMPLETED' || o.status === 'SHIPPED');

  const totalGrossRevenueIdr = paidOrders.reduce((acc, o) => acc + o.totalIdr, 0);
  const totalOrdersCount = allOrders.length;
  const paidOrdersCount = paidOrders.length;

  const allItems = await db.select().from(orderItems);
  const totalBooksSold = allItems.reduce((acc, i) => acc + i.quantity, 0);

  return {
    totalGrossRevenueIdr,
    totalOrdersCount,
    paidOrdersCount,
    totalBooksSold,
    recentOrders: allOrders.slice(0, 10),
  };
}
