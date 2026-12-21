import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFinanceLedgerSummary,
  computeWriterEarningsSummary,
  formatCertificateNumber,
  validateScoutingTransition,
  validateSeparateWriterEmail,
  validateWriterSubmissionUpload,
} from './operationsDomain';
import {
  getProgressPctForStage,
  normalizeToTenStageId,
  resolveTenStageTimeline,
  SERVICE_TEN_STAGES,
} from './customerPortalDomain';

test('SERVICE_TEN_STAGES lists all 10 sequential production stages from Pesanan diterima to Selesai', () => {
  assert.equal(SERVICE_TEN_STAGES.length, 10);
  assert.equal(SERVICE_TEN_STAGES[0]?.label, 'Pesanan diterima');
  assert.equal(SERVICE_TEN_STAGES[9]?.label, 'Selesai');
  assert.equal(getProgressPctForStage('COMPLETED'), 100);
  assert.equal(normalizeToTenStageId('EXECUTION'), 'EDITING');
  const timeline = resolveTenStageTimeline('LAYOUT', true);
  assert.equal(timeline.find((s) => s.id === 'ORDER_RECEIVED')?.status, 'COMPLETED');
  assert.equal(timeline.find((s) => s.id === 'LAYOUT')?.status, 'CURRENT');
  assert.equal(timeline.find((s) => s.id === 'PRINTING')?.status, 'PENDING');
});

test('Scouting state machine validates transitions and enforces separate Writer email', () => {
  assert.equal(validateScoutingTransition('IDENTIFIED', 'UNDER_REVIEW').valid, true);
  assert.equal(validateScoutingTransition('IDENTIFIED', 'ACTIVE_WRITER').valid, false);
  assert.equal(validateScoutingTransition('ACCEPTED', 'ACTIVE_WRITER').valid, true);
  assert.equal(
    validateSeparateWriterEmail('customer@limena.id', 'customer@limena.id').valid,
    false,
  );
  assert.equal(
    validateSeparateWriterEmail('customer@limena.id', 'penulis.baru@limena.id').valid,
    true,
  );
});

test('Writer assignment submission validation and earnings calculations work accurately', () => {
  assert.equal(
    validateWriterSubmissionUpload({
      assignmentStatus: 'IN_PROGRESS',
      title: 'Draf Bab 1-3',
      fileAssetId: 12,
    }).valid,
    true,
  );
  assert.equal(
    validateWriterSubmissionUpload({
      assignmentStatus: 'COMPLETED',
      title: 'Draf Final',
      fileAssetId: 12,
    }).valid,
    false,
  );

  const earnings = computeWriterEarningsSummary(
    [
      { honorariumIdr: 2500000, commissionAmountIdr: 500000, honorariumStatus: 'PAID' },
      { honorariumIdr: 1500000, commissionAmountIdr: 0, honorariumStatus: 'PENDING' },
    ],
    [
      { amountIdr: 750000, status: 'PAID' },
      { amountIdr: 250000, status: 'UNPAID' },
    ],
  );
  assert.equal(earnings.totalHonorariumIdr, 4500000);
  assert.equal(earnings.paidHonorariumIdr, 3000000);
  assert.equal(earnings.pendingHonorariumIdr, 1500000);
  assert.equal(earnings.totalRoyaltyIdr, 1000000);
  assert.equal(earnings.grandTotalEarnedIdr, 5500000);
});

test('Finance ledger summary aggregates income, writer honorarium, printing, and net balance', () => {
  const summary = computeFinanceLedgerSummary([
    { direction: 'INCOME', category: 'SERVICE_PAYMENT', amountIdr: 8000000, status: 'PAID' },
    { direction: 'EXPENSE', category: 'WRITER_HONORARIUM', amountIdr: 2500000, status: 'PAID' },
    { direction: 'EXPENSE', category: 'PRINTING_COST', amountIdr: 1200000, status: 'PAID' },
    { direction: 'EXPENSE', category: 'EDITOR_COMMISSION', amountIdr: 600000, status: 'APPROVED' },
  ]);
  assert.equal(summary.totalIncomeIdr, 8000000);
  assert.equal(summary.totalExpenseIdr, 4300000);
  assert.equal(summary.netBalanceIdr, 3700000);
  assert.equal(summary.writerHonorariumPaidIdr, 2500000);
  assert.equal(summary.productionAndPrintingIdr, 1200000);
  assert.equal(summary.editorCommissionIdr, 600000);
});

test('Certificate numbers follow Limena editorial format', () => {
  assert.equal(
    formatCertificateNumber('HKI_COPYRIGHT', 2026, '0042ab'),
    'LMN-HKI-2026-0042AB',
  );
  assert.equal(
    formatCertificateNumber('PUBLICATION_DIGITAL', 2026, '109'),
    'LMN-SER-DIG-2026-109',
  );
});
