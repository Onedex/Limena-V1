import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildOtpAuthUri,
  generateTotpCode,
  generateTotpSecret,
  verifyTotpCode,
} from './totp.ts';

test('TOTP secret generation and RFC 6238 code verification work within 30s step window', () => {
  const secret = generateTotpSecret();
  assert.ok(secret.length >= 16);
  assert.match(secret, /^[A-Z2-7]+$/);

  const now = 1_760_000_000_000;
  const code = generateTotpCode(secret, now);
  assert.match(code, /^\d{6}$/);
  assert.equal(verifyTotpCode(secret, code, now), true);
  assert.equal(verifyTotpCode(secret, code, now + 30_000, 1), true);
  assert.equal(verifyTotpCode(secret, code, now + 120_000, 1), false);
  assert.equal(verifyTotpCode(secret, '000000', now, 0), code === '000000');

  const uri = buildOtpAuthUri({ secret, email: 'admin@limena.id' });
  assert.ok(uri.startsWith('otpauth://totp/'));
  assert.ok(uri.includes(secret));
  assert.ok(uri.includes('admin%40limena.id'));
});
