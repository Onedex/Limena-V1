import assert from 'node:assert/strict';
import test from 'node:test';
import { hashPassword, verifyPassword } from './password.ts';
import { revokeAccessToken, signAccessToken, verifyAccessToken } from './token.ts';

test('hashPassword never stores plaintext and verifies matching password', async () => {
  const plain = 'LimenaEditorial#2026';
  const hashed = await hashPassword(plain);

  assert.equal(hashed.includes(plain), false);
  assert.ok(hashed.startsWith('scrypt$'));
  assert.equal(await verifyPassword(plain, hashed), true);
  assert.equal(await verifyPassword('WrongPassword123', hashed), false);
});

test('hashPassword uses unique random salt per hash', async () => {
  const h1 = await hashPassword('SameSecret123');
  const h2 = await hashPassword('SameSecret123');
  assert.notEqual(h1, h2);
});

test('signAccessToken and verifyAccessToken handle valid, tampered, and revoked tokens', () => {
  const token = signAccessToken({
    id: 42,
    uid: 'local-42',
    email: 'penulis@limena.id',
    role: 'AUTHOR',
  });

  const payload = verifyAccessToken(token);
  assert.ok(payload);
  assert.equal(payload?.sub, 42);
  assert.equal(payload?.role, 'AUTHOR');

  // Tamper signature
  const tampered = `${token.slice(0, -4)}AAAA`;
  assert.equal(verifyAccessToken(tampered), null);

  // Revoke on logout
  revokeAccessToken(token);
  assert.equal(verifyAccessToken(token), null);
});
