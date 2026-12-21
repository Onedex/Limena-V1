import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCorsAllowlist,
  createRateLimiter,
  isOriginAllowed,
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
  assert.equal(isOriginAllowed('https://evil-phishing.example.com', allowlist), false);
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
