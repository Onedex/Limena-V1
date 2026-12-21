import { Router } from 'express';
import { z } from 'zod';
import {
  requireAccountType,
  requireAuth,
  requirePermission,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { AppError } from '../../lib/errors.ts';
import * as ecoSvc from '../services/ecommerce.service.ts';

export const ecommerceRouter = Router();
export const ecommerceAdminRouter = Router();

// ==========================================
// PUBLIC & CUSTOMER ECOMMERCE ROUTES (/api/ecommerce)
// ==========================================

ecommerceRouter.get('/cart', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const cart = await ecoSvc.getActiveCart(req.dbUser!.id);
    res.json(cart);
  } catch (err) {
    next(err);
  }
});

const cartItemSchema = z.object({
  bookId: z.coerce.number().int().positive(),
  quantity: z.coerce.number().int().min(1).max(99).default(1),
});

ecommerceRouter.post('/cart', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const parsed = cartItemSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError('Data item keranjang tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const cart = await ecoSvc.upsertCartItem(req.dbUser!.id, parsed.data);
    res.json(cart);
  } catch (err) {
    next(err);
  }
});

ecommerceRouter.delete('/cart/:id', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const cartItemId = String(req.params.id);
    const cart = await ecoSvc.removeCartItem(req.dbUser!.id, cartItemId);
    res.json(cart);
  } catch (err) {
    next(err);
  }
});

const voucherApplySchema = z.object({
  code: z.string().trim().min(2).max(40),
  subtotalIdr: z.coerce.number().int().nonnegative(),
});

ecommerceRouter.post('/voucher/apply', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const parsed = voucherApplySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError('Kode voucher tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const result = await ecoSvc.validateAndApplyVoucher(parsed.data.code, parsed.data.subtotalIdr);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

const checkoutSchema = z.object({
  recipientName: z.string().trim().min(2, 'Nama penerima minimal 2 karakter').max(120),
  phone: z.string().trim().min(8, 'Nomor telepon tidak valid').max(30),
  shippingAddress: z.string().trim().min(10, 'Alamat pengiriman minimal 10 karakter').max(500),
  courier: z.string().trim().min(2).max(60).default('JNE Reguler'),
  shippingCostIdr: z.coerce.number().int().nonnegative().default(15000),
  paymentMethod: z.string().trim().min(2).max(50).default('VA_BCA'),
  voucherCode: z.string().trim().max(40).optional().nullable(),
});

ecommerceRouter.post('/checkout', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const parsed = checkoutSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || 'Data checkout tidak valid.',
        400,
        'VALIDATION_ERROR',
      );
    }
    const result = await ecoSvc.createEcommerceOrder(req.dbUser!.id, parsed.data, req);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

// Webhook for Payment Gateway (Idempotent & Signature checked)
const webhookSchema = z.object({
  orderCode: z.string().trim().min(3),
  transactionId: z.string().trim().min(2),
  status: z.enum(['SUCCESS', 'FAILED', 'EXPIRED']),
  amount: z.coerce.number().int().positive(),
  paymentMethod: z.string().trim(),
  signature: z.string().trim(),
});

ecommerceRouter.post('/webhook', async (req, res, next) => {
  try {
    const parsed = webhookSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError('Payload webhook pembayaran tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const result = await ecoSvc.processPaymentWebhook(parsed.data, req);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

ecommerceRouter.get('/ebooks/:bookId/download-token', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const bookId = Number(req.params.bookId);
    if (!Number.isInteger(bookId) || bookId <= 0) {
      throw new AppError('ID buku tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const tokenData = await ecoSvc.generateEbookDownloadToken(req.dbUser!.id, bookId);
    res.json(tokenData);
  } catch (err) {
    next(err);
  }
});

ecommerceRouter.get('/ebooks/download', async (req, res, next) => {
  try {
    const token = String(req.query.token || '');
    const bookId = Number(req.query.b || 0);
    if (!token || !bookId) {
      throw new AppError('Parameter unduhan ebook tidak lengkap.', 400, 'VALIDATION_ERROR');
    }
    await ecoSvc.verifyAndServeEbook(token, bookId, res, req);
  } catch (err) {
    next(err);
  }
});

// ==========================================
// ADMIN ECOMMERCE ROUTES (/api/admin/ecommerce)
// ==========================================
ecommerceAdminRouter.use(requireAuth);
ecommerceAdminRouter.use(requireAccountType(['ADMIN', 'SUPERADMIN']));
ecommerceAdminRouter.use(requirePermission('services:manage'));

ecommerceAdminRouter.get('/orders', async (_req, res, next) => {
  try {
    const orders = await ecoSvc.adminListOrders();
    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

const adminOrderStatusSchema = z.object({
  status: z.enum([
    'PENDING_PAYMENT',
    'PAID',
    'PROCESSING',
    'SHIPPED',
    'DELIVERED',
    'COMPLETED',
    'CANCELLED',
    'FAILED',
    'EXPIRED',
  ]),
});

const adminShipmentSchema = z.object({
  courier: z.string().trim().min(2).max(60).optional(),
  trackingNumber: z.string().trim().max(80).optional(),
  status: z.enum(['PREPARING', 'SHIPPED', 'DELIVERED']).optional(),
});

ecommerceAdminRouter.patch('/orders/:id/status', async (req: AuthRequest, res, next) => {
  try {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      throw new AppError('ID pesanan tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const parsed = adminOrderStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError('Status pesanan tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const updated = await ecoSvc.adminUpdateOrderStatus(orderId, parsed.data.status, req);
    res.json({ order: updated });
  } catch (err) {
    next(err);
  }
});

ecommerceAdminRouter.patch('/orders/:id/shipment', async (req: AuthRequest, res, next) => {
  try {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      throw new AppError('ID pesanan tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const parsed = adminShipmentSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError('Data pengiriman tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const shipment = await ecoSvc.adminUpdateShipment(orderId, parsed.data, req);
    res.json({ shipment });
  } catch (err) {
    next(err);
  }
});

ecommerceAdminRouter.get('/vouchers', async (_req, res, next) => {
  try {
    const vouchers = await ecoSvc.adminListVouchers();
    res.json({ vouchers });
  } catch (err) {
    next(err);
  }
});

const voucherUpsertSchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().trim().min(2).max(40),
  discountType: z.enum(['PERCENTAGE', 'FIXED']).default('PERCENTAGE'),
  discountValue: z.coerce.number().int().positive(),
  minOrderAmountIdr: z.coerce.number().int().nonnegative().default(0),
  maxDiscountAmountIdr: z.coerce.number().int().nonnegative().optional().nullable(),
  quota: z.coerce.number().int().positive().default(100),
  expiresAt: z.string().trim().optional().nullable(),
  isActive: z.boolean().default(true),
});

ecommerceAdminRouter.post('/vouchers', async (req: AuthRequest, res, next) => {
  try {
    const parsed = voucherUpsertSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError('Data voucher tidak valid.', 400, 'VALIDATION_ERROR');
    }
    const voucher = await ecoSvc.adminUpsertVoucher(parsed.data);
    res.status(parsed.data.id ? 200 : 201).json({ voucher });
  } catch (err) {
    next(err);
  }
});

ecommerceAdminRouter.get('/analytics', async (_req, res, next) => {
  try {
    const analytics = await ecoSvc.adminGetSalesAnalytics();
    res.json(analytics);
  } catch (err) {
    next(err);
  }
});
