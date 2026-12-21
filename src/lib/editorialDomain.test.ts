import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateWeightedEditorialScore,
  canResubmitKaryaToPustaka,
  DEFAULT_GRADE_THRESHOLDS,
  EDITORIAL_STATUSES,
  filterNotesForAuthor,
  getGradeDecisionMeta,
  mapLegacyStatusToWorkflow,
  suggestGradeFromScore,
  validateGradeThresholds,
  validateImprintTransferRequest,
  validateStatusTransition,
} from './editorialDomain.ts';
import { resolveGradeBConsent } from './domain.ts';

describe('editorialDomain — 10-status workflow', () => {
  it('defines all 10 required workflow statuses', () => {
    assert.deepEqual([...EDITORIAL_STATUSES], [
      'SUBMITTED',
      'INITIAL_SCREENING',
      'UNDER_REVIEW',
      'REVISION_REQUESTED',
      'RESUBMITTED',
      'ACCEPTED',
      'REJECTED',
      'OFFERED_LIMENA_KARYA',
      'CONTRACT_PROCESS',
      'COMPLETED',
    ]);
  });

  it('maps legacy statuses cleanly to canonical workflow statuses', () => {
    assert.equal(mapLegacyStatusToWorkflow('IN_REVIEW'), 'UNDER_REVIEW');
    assert.equal(mapLegacyStatusToWorkflow('GRADED_A'), 'ACCEPTED');
    assert.equal(mapLegacyStatusToWorkflow('GRADED_B_OFFERED'), 'OFFERED_LIMENA_KARYA');
    assert.equal(mapLegacyStatusToWorkflow('GRADED_B_ACCEPTED'), 'CONTRACT_PROCESS');
    assert.equal(mapLegacyStatusToWorkflow('PUBLISHED'), 'COMPLETED');
  });

  it('enforces allowed editorial transitions', () => {
    assert.equal(validateStatusTransition('SUBMITTED', 'INITIAL_SCREENING').allowed, true);
    assert.equal(validateStatusTransition('REVISION_REQUESTED', 'RESUBMITTED').allowed, true);
    assert.equal(validateStatusTransition('RESUBMITTED', 'UNDER_REVIEW').allowed, true);
    assert.equal(validateStatusTransition('SUBMITTED', 'COMPLETED').allowed, false);
    assert.equal(validateStatusTransition('OFFERED_LIMENA_KARYA', 'COMPLETED').allowed, false);
  });
});

describe('editorialDomain — 5-aspect weighted scoring', () => {
  it('calculates exact weighted score (30/20/20/20/10)', () => {
    const score = calculateWeightedEditorialScore({
      substance: 90, // 27
      structure: 80, // 16
      originality: 85, // 17
      market: 70, // 14
      readiness: 60, // 6
    });
    assert.equal(score, 80);
  });

  it('clamps out-of-range aspect scores to 0..100', () => {
    assert.equal(
      calculateWeightedEditorialScore({
        substance: 150,
        structure: 120,
        originality: 100,
        market: 100,
        readiness: 100,
      }),
      100,
    );
    assert.equal(
      calculateWeightedEditorialScore({
        substance: -20,
        structure: 0,
        originality: 0,
        market: 0,
        readiness: 0,
      }),
      0,
    );
  });
});

describe('editorialDomain — configurable grade thresholds', () => {
  it('validates descending order minA > minB > minC', () => {
    assert.equal(validateGradeThresholds({ minA: 85, minB: 70, minC: 55 }).valid, true);
    assert.equal(validateGradeThresholds({ minA: 70, minB: 70, minC: 55 }).valid, false);
    assert.equal(validateGradeThresholds({ minA: 105, minB: 70, minC: 55 }).valid, false);
    assert.equal(validateGradeThresholds({ minA: 85, minB: 50, minC: 60 }).valid, false);
  });

  it('suggests grades dynamically from custom thresholds', () => {
    assert.equal(suggestGradeFromScore(85, DEFAULT_GRADE_THRESHOLDS), 'A');
    assert.equal(suggestGradeFromScore(84.9, DEFAULT_GRADE_THRESHOLDS), 'B');
    assert.equal(suggestGradeFromScore(70, DEFAULT_GRADE_THRESHOLDS), 'B');
    assert.equal(suggestGradeFromScore(55, DEFAULT_GRADE_THRESHOLDS), 'C');
    assert.equal(suggestGradeFromScore(54.9, DEFAULT_GRADE_THRESHOLDS), 'D');

    const strict = { minA: 92, minB: 80, minC: 65 };
    assert.equal(suggestGradeFromScore(88, strict), 'B');
    assert.equal(suggestGradeFromScore(92, strict), 'A');
    assert.equal(suggestGradeFromScore(64, strict), 'D');
  });
});

describe('editorialDomain — Grade B consent & business rules', () => {
  it('never auto-creates paid Limena Karya customer on any grade decision', () => {
    for (const grade of ['A', 'B', 'C', 'D'] as const) {
      assert.equal(getGradeDecisionMeta(grade).autoCreateKaryaOrder, false);
    }
    assert.equal(getGradeDecisionMeta('B').targetStatus, 'OFFERED_LIMENA_KARYA');
    assert.equal(getGradeDecisionMeta('B').authorConsentStatus, 'PENDING');
  });

  it('supports OFFERED_LIMENA_KARYA and legacy GRADED_B_OFFERED consent', () => {
    const acceptNew = resolveGradeBConsent('OFFERED_LIMENA_KARYA', 'PENDING', 'ACCEPT');
    assert.equal(acceptNew.allowed, true);
    assert.equal(acceptNew.shouldCreateKaryaRequest, true);
    assert.equal(acceptNew.nextConsent, 'ACCEPTED');

    const declineNew = resolveGradeBConsent('OFFERED_LIMENA_KARYA', 'PENDING', 'DECLINE');
    assert.equal(declineNew.allowed, true);
    assert.equal(declineNew.shouldCreateKaryaRequest, false);
    assert.equal(declineNew.nextConsent, 'DECLINED');

    const legacy = resolveGradeBConsent('GRADED_B_OFFERED', 'PENDING', 'ACCEPT');
    assert.equal(legacy.allowed, true);
    assert.equal(legacy.shouldCreateKaryaRequest, true);
  });

  it('blocks Karya request if consent is not pending', () => {
    const denied = resolveGradeBConsent('OFFERED_LIMENA_KARYA', 'NONE', 'ACCEPT');
    assert.equal(denied.allowed, false);
    assert.equal(denied.shouldCreateKaryaRequest, false);
  });

  it('allows eligible Limena Karya manuscripts to resubmit to Pustaka curation', () => {
    assert.equal(
      canResubmitKaryaToPustaka({ status: 'OFFERED_LIMENA_KARYA', currentImprint: 'KARYA' }),
      true,
    );
    assert.equal(
      canResubmitKaryaToPustaka({ status: 'CONTRACT_PROCESS', currentImprint: 'KARYA' }),
      true,
    );
    assert.equal(
      canResubmitKaryaToPustaka({ status: 'SUBMITTED', currentImprint: 'PUSTAKA' }),
      false,
    );
  });
});

describe('editorialDomain — note isolation & imprint transfers', () => {
  it('filters strictly to AUTHOR_FACING notes', () => {
    const filtered = filterNotesForAuthor([
      { id: '1', visibility: 'INTERNAL_EDITOR', content: 'rahasia editor' },
      { id: '2', visibility: 'ADMIN_ONLY', content: 'rahasia admin' },
      { id: '3', visibility: 'AUTHOR_FACING', content: 'halo penulis' },
      { id: '4', visibility: null, content: 'tanpa label' },
    ]);
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].id, '3');
  });

  it('requires documented written justification for imprint transfers', () => {
    assert.equal(
      validateImprintTransferRequest({
        fromImprint: 'PUSTAKA',
        toImprint: 'PUSTAKA',
        reason: 'Alasan cukup panjang sekali',
        documentationNote: 'Dokumentasi persetujuan tertulis lengkap.',
      }).valid,
      false,
    );
    assert.equal(
      validateImprintTransferRequest({
        fromImprint: 'PUSTAKA',
        toImprint: 'KARYA',
        reason: 'Singkat',
        documentationNote: 'Dokumentasi persetujuan tertulis lengkap.',
      }).valid,
      false,
    );
    assert.equal(
      validateImprintTransferRequest({
        fromImprint: 'KARYA',
        toImprint: 'PUSTAKA',
        reason: 'Revisi substantif lulus kurasi ulang',
        documentationNote: 'Pendek',
      }).valid,
      false,
    );
    assert.equal(
      validateImprintTransferRequest({
        fromImprint: 'KARYA',
        toImprint: 'PUSTAKA',
        reason: 'Revisi substantif lulus kurasi ulang',
        documentationNote: 'Berita acara rapat redaksi #2026-07 menyetujui perpindahan imprint.',
      }).valid,
      true,
    );
  });
});
