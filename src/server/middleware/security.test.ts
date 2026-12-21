import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCorsAllowlist,
  corsAllowlistMiddleware,
  createRateLimiter,
  isOriginAllowed,
  normalizeOrigin,
} from './security.ts';

test('CORS allowlist accepts configured APP_URL and localhost and rejects unknown origins', () => {
  const allowlist = buildCorsAllowlist({
    APP_URL: 'https://limena.lintasmenara.id',
    CORS_ALLOWED_ORIGINS: 'https://admin.lintasmenara.id',
    PORT: '3000',
  });

  assert.equal(isOriginAllowed(undefined, allowlist), true);
  assert.equal(isOriginAllowed('https://limena.lintasmenara.id', allowlist), true);
  assert.equal(isOriginAllowed('https://admin.lintasmenara.id', allowlist), true);
  assert.equal(isOriginAllowed('http://localhost:3000', allowlist), true);
  assert.equal(isOriginAllowed('https://limena.up.railway.app', allowlist), true);
  assert.equal(isOriginAllowed('https://evil-phishing.example.com', allowlist), false);
});

test('CORS parsing trims spaces, strips quotes and trailing slashes, and supports comma-separated origins + APP_BASE_URL', () => {
  assert.equal(normalizeOrigin(' "https://Limena.up.railway.app/" '), 'https://limena.up.railway.app');

  const allowlist = buildCorsAllowlist({
    APP_BASE_URL: 'https://portal.limena.id/',
    CORS_ALLOWED_ORIGINS: ' https://satu.limena.id/ , "https://dua.limena.id/" ,  ',
    RAILWAY_PUBLIC_DOMAIN: 'custom-prod.up.railway.app',
    PORT: '3000',
  });

  assert.equal(isOriginAllowed('https://portal.limena.id', allowlist), true);
  assert.equal(isOriginAllowed('https://satu.limena.id/', allowlist), true);
  assert.equal(isOriginAllowed('https://dua.limena.id', allowlist), true);
  assert.equal(isOriginAllowed('https://custom-prod.up.railway.app', allowlist), true);
});

test('corsAllowlistMiddleware permits same-origin reverse proxy requests, missing Origin, and https://limena.up.railway.app while blocking unknown cross-origin', () => {
  const makeMockRes = () => {
    const headers: Record<string, string> = {};
    let statusCode = 200;
    let body: unknown = null;
    return {
      headers,
      get statusCode() {
        return statusCode;
      },
      get body() {
        return body;
      },
      setHeader(k: string, v: string) {
        headers[k] = v;
      },
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(payload: unknown) {
        body = payload;
        return this;
      },
      end() {
        return this;
      },
    };
  };

  // 1. Same-origin behind reverse proxy (even if custom host is not listed in CORS_ALLOWED_ORIGINS)
  let sameOriginNext = false;
  const sameOriginRes = makeMockRes();
  corsAllowlistMiddleware(
    {
      method: 'POST',
      protocol: 'https',
      secure: true,
      headers: {
        origin: 'https://custom-railway-host.example.com',
        host: '127.0.0.1:3000',
        'x-forwarded-host': 'custom-railway-host.example.com',
        'x-forwarded-proto': 'https',
      },
    } as any,
    sameOriginRes as any,
    () => {
      sameOriginNext = true;
    },
  );
  assert.equal(sameOriginNext, true);
  assert.equal(sameOriginRes.headers['Access-Control-Allow-Origin'], 'https://custom-railway-host.example.com');

  // 2. Production Railway origin always allowed
  let railwayNext = false;
  const railwayRes = makeMockRes();
  corsAllowlistMiddleware(
    {
      method: 'POST',
      protocol: 'https',
      headers: {
        origin: 'https://limena.up.railway.app',
        host: 'limena.up.railway.app',
      },
    } as any,
    railwayRes as any,
    () => {
      railwayNext = true;
    },
  );
  assert.equal(railwayNext, true);
  assert.equal(railwayRes.headers['Access-Control-Allow-Origin'], 'https://limena.up.railway.app');

  // 3. No Origin header allowed
  let noOriginNext = false;
  corsAllowlistMiddleware(
    {
      method: 'POST',
      headers: {},
    } as any,
    makeMockRes() as any,
    () => {
      noOriginNext = true;
    },
  );
  assert.equal(noOriginNext, true);

  // 4. Unknown cross-origin blocked with 403 CORS_FORBIDDEN
  let blockedNext = false;
  const blockedRes = makeMockRes();
  corsAllowlistMiddleware(
    {
      method: 'POST',
      protocol: 'https',
      headers: {
        origin: 'https://evil-phishing.example.com',
        host: 'limena.up.railway.app',
      },
    } as any,
    blockedRes as any,
    () => {
      blockedNext = true;
    },
  );
  assert.equal(blockedNext, false);
  assert.equal(blockedRes.statusCode, 403);
  assert.equal((blockedRes.body as any)?.code, 'CORS_FORBIDDEN');
});

test('createRateLimiter enforces max requests per window with 429 status', () => {
  const limiter = createRateLimiter({
    windowMs: 60_000,
    max: 2,
    keyPrefix: 'unit-test',
  });

  const makeMockRes = () => {
    const headers: Record<string, string> = {};
    let statusCode = 200;
    let body: unknown = null;
    return {
      headers,
      get statusCode() {
        return statusCode;
      },
      get body() {
        return body;
      },
      setHeader(k: string, v: string) {
        headers[k] = v;
      },
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(payload: unknown) {
        body = payload;
        return this;
      },
    };
  };

  const mockReq = { ip: '10.0.0.1' } as any;

  let nextCount = 0;
  limiter(mockReq, makeMockRes() as any, () => {
    nextCount += 1;
  });
  limiter(mockReq, makeMockRes() as any, () => {
    nextCount += 1;
  });

  const blockedRes = makeMockRes();
  limiter(mockReq, blockedRes as any, () => {
    nextCount += 1;
  });

  assert.equal(nextCount, 2);
  assert.equal(blockedRes.statusCode, 429);
  assert.ok(blockedRes.headers['Retry-After']);
});
