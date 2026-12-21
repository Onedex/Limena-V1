import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canAccessPrivateProjectAsset,
  getProgressPctForStage,
  isAllowedProjectDocumentFile,
  parseDefaultRevisionLimitFromContract,
  PROJECT_PROGRESS_STAGES,
  sanitizeDownloadFilename,
  validateDeliverableResponse,
} from './customerPortalDomain.ts';

test('defines exact 7 ordered project progress stages from Brief to Penyerahan hasil', () => {
  assert.equal(PROJECT_PROGRESS_STAGES.length, 7);
  assert.deepEqual(
    PROJECT_PROGRESS_STAGES.map((s) => s.label),
    [
      'Brief',
      'Persiapan',
      'Pengerjaan',
      'Review internal',
      'Revisi pelanggan',
      'Finalisasi',
      'Penyerahan hasil',
    ],
  );
  assert.equal(getProgressPctForStage('BRIEF'), 10);
  assert.equal(getProgressPctForStage('HANDOVER'), 100);
});

test('validateDeliverableResponse enforces approval lock, feedback length, and contract revision limit', () => {
  // Already approved deliverable cannot be modified
  assert.equal(
    validateDeliverableResponse({
      deliverableStatus: 'APPROVED',
      decision: 'REQUEST_REVISION',
      feedback: 'Tolong ubah sampul belakang.',
      revisionsUsed: 0,
      revisionLimit: 2,
    }).valid,
    false,
  );

  // Exceeding contract revision limit is rejected
  const limitRes = validateDeliverableResponse({
    deliverableStatus: 'PENDING_APPROVAL',
    decision: 'REQUEST_REVISION',
    feedback: 'Perbaiki ejaan bab 3.',
    revisionsUsed: 2,
    revisionLimit: 2,
  });
  assert.equal(limitRes.valid, false);
  assert.match(limitRes.error ?? '', /Kuota revisi/);

  // Short feedback rejected
  assert.equal(
    validateDeliverableResponse({
      deliverableStatus: 'PENDING_APPROVAL',
      decision: 'REQUEST_REVISION',
      feedback: 'ok',
      revisionsUsed: 0,
      revisionLimit: 2,
    }).valid,
    false,
  );

  // Valid revision within limit passes
  assert.equal(
    validateDeliverableResponse({
      deliverableStatus: 'PENDING_APPROVAL',
      decision: 'REQUEST_REVISION',
      feedback: 'Mohon sesuaikan warna tipografi judul agar lebih kontras.',
      revisionsUsed: 1,
      revisionLimit: 2,
    }).valid,
    true,
  );

  // Approval passes even if revisions used up
  assert.equal(
    validateDeliverableResponse({
      deliverableStatus: 'PENDING_APPROVAL',
      decision: 'APPROVE',
      revisionsUsed: 2,
      revisionLimit: 2,
    }).valid,
    true,
  );
});

test('isAllowedProjectDocumentFile accepts safe publishing docs and blocks executables', () => {
  assert.equal(isAllowedProjectDocumentFile('naskah-revisi.pdf', 'application/pdf'), true);
  assert.equal(
    isAllowedProjectDocumentFile(
      'brief.docx',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ),
    true,
  );
  assert.equal(isAllowedProjectDocumentFile('cover.png', 'image/png'), true);
  assert.equal(isAllowedProjectDocumentFile('malware.exe', 'application/octet-stream'), false);
  assert.equal(isAllowedProjectDocumentFile('script.html', 'text/html'), false);
  assert.equal(isAllowedProjectDocumentFile('payload.js', 'application/javascript'), false);
});

test('canAccessPrivateProjectAsset enforces owner and authorized staff boundaries', () => {
  // Uploader can access
  assert.equal(
    canAccessPrivateProjectAsset({
      actorId: 10,
      actorRole: 'CUSTOMER',
      actorPermissions: [],
      assetUploadedByUserId: 10,
      projectOwnerUserId: 99,
    }),
    true,
  );
  // Project owner can access deliverable uploaded by admin
  assert.equal(
    canAccessPrivateProjectAsset({
      actorId: 10,
      actorRole: 'CUSTOMER',
      actorPermissions: [],
      assetUploadedByUserId: 5,
      projectOwnerUserId: 10,
    }),
    true,
  );
  // Another customer is denied
  assert.equal(
    canAccessPrivateProjectAsset({
      actorId: 11,
      actorRole: 'CUSTOMER',
      actorPermissions: [],
      assetUploadedByUserId: 5,
      projectOwnerUserId: 10,
    }),
    false,
  );
  // Unrelated CMS role without project/payment permission is denied
  assert.equal(
    canAccessPrivateProjectAsset({
      actorId: 12,
      actorRole: 'USER',
      actorPermissions: ['cms:read', 'books:read'],
      assetUploadedByUserId: 5,
      projectOwnerUserId: 10,
    }),
    false,
  );
  // Authorized staff with production:read or ADMIN is allowed
  assert.equal(
    canAccessPrivateProjectAsset({
      actorId: 13,
      actorRole: 'EDITOR',
      actorPermissions: ['production:read'],
      assetUploadedByUserId: 5,
      projectOwnerUserId: 10,
    }),
    true,
  );
  assert.equal(
    canAccessPrivateProjectAsset({
      actorId: 5,
      actorRole: 'ADMIN',
      actorPermissions: [],
      assetUploadedByUserId: 10,
      projectOwnerUserId: 10,
    }),
    true,
  );
});

test('sanitizeDownloadFilename strips header injection and path segments', () => {
  assert.equal(sanitizeDownloadFilename('../../etc/passwd'), 'passwd');
  assert.equal(sanitizeDownloadFilename('a"b\r\nc.pdf'), 'abc.pdf');
});

test('parseDefaultRevisionLimitFromContract parses revision terms safely', () => {
  assert.equal(
    parseDefaultRevisionLimitFromContract('Maksimal 3 (tiga) putaran revisi minor.'),
    3,
  );
  assert.equal(parseDefaultRevisionLimitFromContract('Tanpa angka.'), 2);
});
