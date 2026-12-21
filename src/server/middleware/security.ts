import type { NextFunction, Request, Response } from 'express';
import { getServerConfig } from '../../config/env.ts';
import { db } from '../../db/index.ts';
import { auditLogs } from '../../db/schema.ts';

export function buildCorsAllowlist(env: Record<string, string | undefined> = process.env): string[] {
  const config = getServerConfig(env);
  const base = [
    config.appUrl,
    `http://localhost:${config.port}`,
    `http://127.0.0.1:${config.port}`,
  ];
  const extra = (env['CORS_ALLOWED_ORIGINS'] ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  return Array.from(new Set([...base, ...extra].map((origin) => origin.replace(/\/+$/, ''))));
}

export function isOriginAllowed(origin: string | undefined, allowlist: string[]): boolean {
  if (!origin) return true; // same-origin / server-to-server / curl without Origin
  const normalized = origin.trim().replace(/\/+$/, '');
  if (allowlist.includes(normalized)) return true;

  try {
    const parsed = new URL(normalized);
    if (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    if (parsed.protocol === 'https:' && parsed.hostname.endsWith('.run.app')) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
}

export function corsAllowlistMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const allowlist = buildCorsAllowlist();
  const origin = req.headers.origin;

  if (origin) {
    if (!isOriginAllowed(origin, allowlist)) {
      res.status(403).json({
        error: 'Origin tidak diizinkan oleh kebijakan CORS LIMENA.',
        code: 'CORS_FORBIDDEN',
      });
      return;
    }
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Authorization, Content-Type, X-Requested-With',
    );
    res.setHeader(
      'Access-Control-Allow-Methods',
      'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    );
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  next();
}

interface RateBucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  keyPrefix: string;
}) {
  const buckets = new Map<string, RateBucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const clientIp =
      (typeof req.ip === 'string' && req.ip) ||
      req.socket?.remoteAddress ||
      'unknown';
    const key = `${options.keyPrefix}:${clientIp}`;

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, options.max - bucket.count);
    const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

    res.setHeader('X-RateLimit-Limit', String(options.max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > options.max) {
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'Terlalu banyak permintaan. Silakan coba beberapa saat lagi.',
        code: 'RATE_LIMITED',
      });
      return;
    }

    if (buckets.size > 5000) {
      for (const [k, b] of buckets.entries()) {
        if (b.resetAt <= now) buckets.delete(k);
      }
    }

    next();
  };
}

export async function recordAuditLog(params: {
  actorUserId: number | null;
  action: string;
  entityType: string;
  entityId: string | number;
  req?: Request;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      actorUserId: params.actorUserId,
      action: params.action,
      entityType: params.entityType,
      entityId: String(params.entityId),
      ipAddress: params.req?.ip ?? null,
      metadata: params.metadata ?? null,
    });
  } catch (err) {
    console.error('Audit log insert warning:', err);
  }
}

export function securityHeadersMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // Note: X-Frame-Options is intentionally omitted so embedded preview iframes function properly.
  next();
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function csrfOriginCheckMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!MUTATING_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  // Exempt HMAC-signed payment gateway webhook
  if (req.path === '/api/ecommerce/webhook') {
    next();
    return;
  }

  // Requests authenticated explicitly via Authorization: Bearer are not susceptible to cookie CSRF
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
    next();
    return;
  }

  // Check only when a session cookie is present
  const cookieHeader = req.headers.cookie ?? '';
  if (!cookieHeader.includes('limena_session=')) {
    next();
    return;
  }

  const originHeader = req.headers.origin;
  const refererHeader = req.headers.referer;
  const candidate = originHeader || refererHeader;

  // If no Origin/Referer header, require an explicit non-simple header (e.g. X-Requested-With)
  if (!candidate) {
    const xRequested = req.headers['x-requested-with'];
    if (xRequested) {
      next();
      return;
    }
    res.status(403).json({
      error: 'Permintaan diblokir oleh perlindungan CSRF (header Origin tidak ditemukan).',
      code: 'CSRF_FORBIDDEN',
    });
    return;
  }

  try {
    const parsed = new URL(candidate);
    const forwardedHost = req.headers['x-forwarded-host'];
    const hostRaw = (Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost) || req.headers.host || '';
    const allowedHosts = hostRaw
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean);

    const candidateHost = parsed.host.toLowerCase();
    const allowlist = buildCorsAllowlist();

    if (
      allowedHosts.includes(candidateHost) ||
      isOriginAllowed(`${parsed.protocol}//${parsed.host}`, allowlist)
    ) {
      next();
      return;
    }
  } catch {
    // Fall through to 403
  }

  res.status(403).json({
    error: 'Origin permintaan tidak valid (CSRF check gagal).',
    code: 'CSRF_FORBIDDEN',
  });
}

