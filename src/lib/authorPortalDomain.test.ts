import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultMilestones,
  calculateNetRoyalty,
  computeAuthorDashboardMetrics,
  isAllowedAvatarFile,
  isAllowedDocumentFile,
  isResourceOwnedByUser,
  isSafeHttpUrl,
} from './authorPortalDomain';

test('isAllowedDocumentFile accepts PDF and DOCX and rejects unsafe formats', () => {
  assert.equal(isAllowedDocumentFile('naskah.pdf', 'application/pdf'), true);
  assert.equal(
    isAllowedDocumentFile(
      'proposal.docx',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ),
    true,
  );
  assert.equal(isAllowedDocumentFile('malware.exe', 'application/octet-stream'), false);
  assert.equal(isAllowedDocumentFile('script.html', 'text/html'), false);
  assert.equal(isAllowedDocumentFile('spoof.pdf', 'text/html'), false);
});

test('isAllowedAvatarFile only permits PNG, JPG, WEBP images', () => {
  assert.equal(isAllowedAvatarFile('foto.png', 'image/png'), true);
  assert.equal(isAllowedAvatarFile('foto.jpg', 'image/jpeg'), true);
  assert.equal(isAllowedAvatarFile('foto.webp', 'image/webp'), true);
  assert.equal(isAllowedAvatarFile('avatar.svg', 'image/svg+xml'), false);
});

test('isSafeHttpUrl blocks javascript: and invalid URLs', () => {
  assert.equal(isSafeHttpUrl('https://penulis.id'), true);
  assert.equal(isSafeHttpUrl('http://limena.id/profil'), true);
  assert.equal(isSafeHttpUrl(''), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>'), false);
});

test('computeAuthorDashboardMetrics counts every status bucket accurately', () => {
  const metrics = computeAuthorDashboardMetrics({
    manuscriptStatuses: [
      'SUBMITTED',
      'IN_REVIEW',
      'REVISION_REQUESTED',
      'GRADED_A',
      'GRADED_B_ACCEPTED',
      'GRADED_B_OFFERED',
      'REJECTED',
    ],
    productionStages: ['EDITING', 'COVER_DESIGN', 'DISTRIBUTION_READY'],
    publishedBooksCount: 3,
  });

  assert.deepEqual(metrics, {
    totalSubmissions: 7,
    inReviewCount: 2,
    revisionRequiredCount: 1,
    acceptedCount: 2,
    inProductionCount: 2,
    publishedBooksCount: 3,
  });
});

test('calculateNetRoyalty clamps contract deductions and computes net correctly', () => {
  assert.deepEqual(
    calculateNetRoyalty({
      grossRevenueIdr: 1_000_000,
      royaltyPct: 15,
      contractDeductionIdr: 22_500,
    }),
    {
      grossRoyaltyIdr: 150_000,
      contractDeductionIdr: 22_500,
      netRoyaltyIdr: 127_500,
    },
  );

  // Deductions cannot push net royalty below zero
  assert.deepEqual(
    calculateNetRoyalty({
      grossRevenueIdr: 100_000,
      royaltyPct: 10,
      contractDeductionIdr: 50_000,
    }),
    {
      grossRoyaltyIdr: 10_000,
      contractDeductionIdr: 10_000,
      netRoyaltyIdr: 0,
    },
  );
});

test('buildDefaultMilestones tracks current progress accurately', () => {
  const milestones = buildDefaultMilestones('COVER_DESIGN', '2026-01-01T00:00:00.000Z');
  assert.equal(milestones.length, 6);
  assert.equal(milestones[0].status, 'DONE');
  assert.equal(milestones[1].status, 'DONE');
  assert.equal(milestones[2].status, 'IN_PROGRESS');
  assert.equal(milestones[3].status, 'PENDING');
});

test('isResourceOwnedByUser strictly matches owner IDs', () => {
  assert.equal(isResourceOwnedByUser(1, 1), true);
  assert.equal(isResourceOwnedByUser(1, 2), false);
  assert.equal(isResourceOwnedByUser(null, 1), false);
  assert.equal(isResourceOwnedByUser(1, undefined), false);
});
