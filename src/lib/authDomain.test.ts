import assert from 'node:assert/strict';
import test from 'node:test';
import {
  expandGranularPermissionsWithLegacy,
  resolveAccountType,
  resolvePortalRedirectForAccountType,
  validatePasswordStrength,
} from './authDomain.ts';

test('validatePasswordStrength enforces minimum 8 chars and letter + number combination', () => {
  assert.equal(validatePasswordStrength('short1').valid, false);
  assert.equal(validatePasswordStrength('onlyletters').valid, false);
  assert.equal(validatePasswordStrength('12345678').valid, false);
  assert.equal(validatePasswordStrength('Limena2026!').valid, true);
});

test('resolvePortalRedirectForAccountType maps all 4 account types distinctly', () => {
  assert.equal(resolvePortalRedirectForAccountType('CUSTOMER'), '/pelanggan');
  assert.equal(resolvePortalRedirectForAccountType('WRITER'), '/penulis');
  assert.equal(resolvePortalRedirectForAccountType('ADMIN'), '/admin');
  assert.equal(resolvePortalRedirectForAccountType('SUPERADMIN'), '/superadmin');
});

test('resolveAccountType keeps Customer and Writer separated and maps legacy roles safely', () => {
  assert.equal(resolveAccountType({ accountType: 'WRITER', role: 'CUSTOMER' }), 'WRITER');
  assert.equal(resolveAccountType({ role: 'AUTHOR' }), 'WRITER');
  assert.equal(resolveAccountType({ role: 'CUSTOMER' }), 'CUSTOMER');
  assert.equal(resolveAccountType({ role: 'EDITOR' }), 'ADMIN');
  assert.equal(resolveAccountType({ role: 'USER' }), 'CUSTOMER');
});

test('expandGranularPermissionsWithLegacy maps granular RBAC codes to backend route permissions', () => {
  const editorial = expandGranularPermissionsWithLegacy([
    'manuscripts:view',
    'manuscripts:approve',
  ]);
  assert.ok(editorial.includes('submissions:read'));
  assert.ok(editorial.includes('submissions:evaluate'));
  assert.equal(editorial.includes('payments:verify'), false);

  const superPerms = expandGranularPermissionsWithLegacy([], true);
  assert.ok(superPerms.includes('superadmin:manage'));
  assert.ok(superPerms.includes('roles:manage'));
  assert.ok(superPerms.includes('payments:verify'));
});
