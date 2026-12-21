import crypto from 'node:crypto';
import type { AccountType } from '../../lib/authDomain.ts';

export interface AccessTokenPayload {
  sub: number;
  uid: string;
  email: string;
  role: string;
  accountType: AccountType;
  jti: string;
  iat: number;
  exp: number;
}

export interface TwoFactorChallengePayload {
  typ: '2FA_CHALLENGE';
  sub: number;
  email: string;
  jti: string;
  iat: number;
  exp: number;
}

export interface ReauthTokenPayload {
  typ: 'REAUTH';
  sub: number;
  jti: string;
  iat: number;
  exp: number;
}

const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32);
const REVOKED_JTI = new Map<string, number>();

function getSigningKey(): Buffer | string {
  const configured = process.env['AUTH_TOKEN_SECRET']?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  return EPHEMERAL_FALLBACK_KEY;
}

function encodeBase64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function decodeBase64Url(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

function signHmacToken(prefix: string, headerObj: Record<string, unknown>, payloadObj: Record<string, unknown>): string {
  const header = encodeBase64Url(JSON.stringify(headerObj));
  const encodedPayload = encodeBase64Url(JSON.stringify(payloadObj));
  const signingInput = `${header}.${encodedPayload}`;
  const signature = encodeBase64Url(
    crypto.createHmac('sha256', getSigningKey()).update(signingInput).digest(),
  );
  return `${prefix}.${signingInput}.${signature}`;
}

function verifyHmacToken<T>(token: string, prefix: string): T | null {
  if (!token || !token.startsWith(`${prefix}.`)) return null;
  const raw = token.slice(prefix.length + 1);
  const parts = raw.split('.');
  if (parts.length !== 3) return null;

  const [header, encodedPayload, providedSig] = parts;
  if (!header || !encodedPayload || !providedSig) return null;

  const signingInput = `${header}.${encodedPayload}`;
  const expectedSig = encodeBase64Url(
    crypto.createHmac('sha256', getSigningKey()).update(signingInput).digest(),
  );

  const providedBuf = Buffer.from(providedSig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(decodeBase64Url(encodedPayload)) as T & { exp?: number; jti?: string };
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < nowSec) return null;
    if (payload.jti) {
      const revokedUntil = REVOKED_JTI.get(payload.jti);
      if (revokedUntil && revokedUntil > nowSec) return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function generateOneTimeToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  return {
    rawToken,
    tokenHash: hashOneTimeToken(rawToken),
  };
}

export function hashOneTimeToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
}

export function signAccessToken(
  user: { id: number; uid: string; email: string; role: string; accountType?: string | null },
  ttlSeconds = 60 * 60 * 24,
  customJti?: string,
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const accountType = (
    user.accountType?.toUpperCase() ||
    (user.role === 'AUTHOR'
      ? 'WRITER'
      : user.role === 'ADMIN' || user.role === 'EDITOR'
        ? 'ADMIN'
        : 'CUSTOMER')
  ) as AccountType;

  const payload: AccessTokenPayload = {
    sub: user.id,
    uid: user.uid,
    email: user.email,
    role: user.role,
    accountType,
    jti: customJti || crypto.randomUUID(),
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  return signHmacToken('lmn', { alg: 'HS256', typ: 'LMN' }, payload as unknown as Record<string, unknown>);
}

export function verifyAccessToken(token: string): AccessTokenPayload | null {
  const payload = verifyHmacToken<AccessTokenPayload>(token, 'lmn');
  if (!payload || !payload.sub) return null;
  return payload;
}

export function signTwoFactorChallengeToken(user: { id: number; email: string }, ttlSeconds = 300): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: TwoFactorChallengePayload = {
    typ: '2FA_CHALLENGE',
    sub: user.id,
    email: user.email,
    jti: crypto.randomUUID(),
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  return signHmacToken('lmn2fa', { alg: 'HS256', typ: '2FA' }, payload as unknown as Record<string, unknown>);
}

export function verifyTwoFactorChallengeToken(token: string): TwoFactorChallengePayload | null {
  const payload = verifyHmacToken<TwoFactorChallengePayload>(token, 'lmn2fa');
  if (!payload || payload.typ !== '2FA_CHALLENGE' || !payload.sub) return null;
  return payload;
}

export function signReauthToken(userId: number, ttlSeconds = 600): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: ReauthTokenPayload = {
    typ: 'REAUTH',
    sub: userId,
    jti: crypto.randomUUID(),
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  return signHmacToken('lmnre', { alg: 'HS256', typ: 'REAUTH' }, payload as unknown as Record<string, unknown>);
}

export function verifyReauthToken(token: string, expectedUserId: number): ReauthTokenPayload | null {
  const payload = verifyHmacToken<ReauthTokenPayload>(token, 'lmnre');
  if (!payload || payload.typ !== 'REAUTH' || payload.sub !== expectedUserId) return null;
  return payload;
}

export function revokeAccessToken(token: string): void {
  const payload = verifyAccessToken(token);
  if (payload?.jti) {
    REVOKED_JTI.set(payload.jti, payload.exp);
    const nowSec = Math.floor(Date.now() / 1000);
    for (const [jti, exp] of REVOKED_JTI.entries()) {
      if (exp <= nowSec) REVOKED_JTI.delete(jti);
    }
  }
}
