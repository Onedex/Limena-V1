import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateOrderSubtotal,
  calculateRoyaltyAmount,
  canStartKaryaProduction,
  evaluateManuscriptTransition,
  getNextServiceRequestStatusOnAction,
  getProductionProgress,
  resolveGradeBConsent,
} from './domain';

test('Grade B manuscript offers Limena Karya without auto-creating paid customer order', () => {
  const result = evaluateManuscriptTransition('B');
  assert.equal(result.status, 'GRADED_B_OFFERED');
  assert.equal(result.authorConsentStatus, 'PENDING');
  assert.equal(result.autoCreateKaryaOrder, false);
});

test('Grade A, C, D manuscript evaluations map to expected editorial statuses', () => {
  assert.equal(evaluateManuscriptTransition('A').status, 'GRADED_A');
  assert.equal(evaluateManuscriptTransition('C').status, 'REVISION_REQUESTED');
  assert.equal(evaluateManuscriptTransition('D').status, 'REJECTED');
});

test('Grade B requires explicit author consent before creating Limena Karya request', () => {
  const accepted = resolveGradeBConsent('GRADED_B_OFFERED', 'PENDING', 'ACCEPT');
  assert.equal(accepted.allowed, true);
  assert.equal(accepted.nextStatus, 'GRADED_B_ACCEPTED');
  assert.equal(accepted.shouldCreateKaryaRequest, true);

  const declined = resolveGradeBConsent('GRADED_B_OFFERED', 'PENDING', 'DECLINE');
  assert.equal(declined.allowed, true);
  assert.equal(declined.nextStatus, 'GRADED_B_DECLINED');
  assert.equal(declined.shouldCreateKaryaRequest, false);

  const invalid = resolveGradeBConsent('GRADED_A', 'NONE', 'ACCEPT');
  assert.equal(invalid.allowed, false);
});

test('Limena Karya workflow blocks production start before invoice payment verification', () => {
  assert.equal(canStartKaryaProduction('INVOICED', 'UNPAID'), false);
  assert.equal(canStartKaryaProduction('INVOICED', 'AWAITING_VERIFICATION'), false);
  assert.equal(canStartKaryaProduction('PAID', 'PAID'), true);

  const invalidStart = getNextServiceRequestStatusOnAction('INVOICED', 'START_WORK');
  assert.equal(invalidStart.valid, false);

  const validStart = getNextServiceRequestStatusOnAction('PAID', 'START_WORK');
  assert.equal(validStart.valid, true);
  assert.equal(validStart.nextStatus, 'IN_PROGRESS');
});

test('Production progress and royalty calculations are exact', () => {
  assert.equal(getProductionProgress('EDITING'), 15);
  assert.equal(getProductionProgress('DISTRIBUTION_READY'), 100);
  assert.equal(
    calculateOrderSubtotal([
      { unitPriceIdr: 125000, quantity: 2 },
      { unitPriceIdr: 98000, quantity: 1 },
    ]),
    348000,
  );
  assert.equal(calculateRoyaltyAmount(250000, 15), 37500);
});
