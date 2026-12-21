import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultContractClauses,
  calculateQuotationTotals,
  getKaryaStatusMeta,
  isGhostwritingService,
  isQuotationExpired,
  KARYA_WORKFLOW_STAGES,
  mapRequestStatusToWorkflowStage,
  validateContractForSigning,
  validateQuotationCustomerDecision,
} from './karyaDomain';

test('workflow defines exact 8 ordered stages from Request to Production', () => {
  assert.deepEqual(
    KARYA_WORKFLOW_STAGES.map((s) => s.id),
    ['REQUEST', 'REVIEW', 'QUOTATION', 'APPROVAL', 'CONTRACT', 'INVOICE', 'PAYMENT', 'PRODUCTION'],
  );
  assert.equal(mapRequestStatusToWorkflowStage('REQUESTED'), 'REQUEST');
  assert.equal(mapRequestStatusToWorkflowStage('UNDER_REVIEW'), 'REVIEW');
  assert.equal(mapRequestStatusToWorkflowStage('QUOTED'), 'QUOTATION');
  assert.equal(mapRequestStatusToWorkflowStage('QUOTATION_APPROVED'), 'APPROVAL');
  assert.equal(mapRequestStatusToWorkflowStage('CONTRACT_DRAFT'), 'CONTRACT');
  assert.equal(mapRequestStatusToWorkflowStage('INVOICED'), 'INVOICE');
  assert.equal(mapRequestStatusToWorkflowStage('PAYMENT_SUBMITTED'), 'PAYMENT');
  assert.equal(mapRequestStatusToWorkflowStage('PAID'), 'PRODUCTION');
  assert.equal(getKaryaStatusMeta('QUOTATION_REVISION_REQUESTED').stage, 'REVIEW');
});

test('calculateQuotationTotals computes subtotals, clamps discount, and strips empty items', () => {
  const result = calculateQuotationTotals(
    [
      { itemType: 'PACKAGE', description: 'Paket Editing Pro', quantity: 1, unitPriceIdr: 4_500_000 },
      { itemType: 'ADDON', description: 'Ilustrasi Bab', quantity: 3, unitPriceIdr: 250_000 },
      { itemType: 'FEE', description: '   ', quantity: 1, unitPriceIdr: 999_999 },
    ],
    500_000,
  );
  assert.equal(result.items.length, 2);
  assert.equal(result.subtotalIdr, 5_250_000);
  assert.equal(result.discountIdr, 500_000);
  assert.equal(result.totalIdr, 4_750_000);

  const clamped = calculateQuotationTotals(
    [{ description: 'Konsultasi', quantity: 1, unitPriceIdr: 950_000 }],
    5_000_000,
  );
  assert.equal(clamped.discountIdr, 950_000);
  assert.equal(clamped.totalIdr, 0);
});

test('validateQuotationCustomerDecision enforces expiry and required notes for adjust/reject', () => {
  const now = new Date('2026-12-20T10:00:00Z');
  assert.equal(isQuotationExpired('2026-12-19', now), true);
  assert.equal(isQuotationExpired('2026-12-25', now), false);

  assert.equal(
    validateQuotationCustomerDecision('SENT', '2026-12-19', 'APPROVE', undefined, now).valid,
    false,
  );
  assert.equal(
    validateQuotationCustomerDecision('SENT', '2026-12-25', 'APPROVE', undefined, now).valid,
    true,
  );
  assert.equal(
    validateQuotationCustomerDecision('SENT', '2026-12-25', 'REQUEST_ADJUSTMENT', 'ok', now).valid,
    false,
  );
  assert.equal(
    validateQuotationCustomerDecision(
      'SENT',
      '2026-12-25',
      'REQUEST_ADJUSTMENT',
      'Mohon pecah termin menjadi 3 kali pembayaran',
      now,
    ).valid,
    true,
  );
  assert.equal(
    validateQuotationCustomerDecision('APPROVED', '2026-12-25', 'REJECT', 'Batal proyek', now).valid,
    false,
  );
});

test('isGhostwritingService detects ghostwriting and v5 Narakarya services accurately', () => {
  assert.equal(isGhostwritingService({ code: 'LK-GW', slug: 'ghostwriting-profesional' }), true);
  assert.equal(isGhostwritingService({ code: 'LK-NRK', slug: 'narakarya', name: 'Narakarya' }), true);
  assert.equal(isGhostwritingService({ code: 'LK-CMB', slug: 'kombinasi-narakarya-paket' }), true);
  assert.equal(isGhostwritingService({ code: 'LK-PKG', name: 'Paket Penerbitan' }), false);
  assert.equal(isGhostwritingService({ code: 'LK-ED', name: 'Editing' }), false);
});

test('buildDefaultContractClauses & validateContractForSigning enforce explicit written ghostwriting copyright agreement', () => {
  const gwClauses = buildDefaultContractClauses({
    projectTitle: 'Biografi Pendiri',
    serviceName: 'Ghostwriting',
    scopeSummary: 'Penulisan buku 40.000 kata',
    estimatedDays: 60,
    totalValueIdr: 28_000_000,
    isGhostwriting: true,
  });

  assert.ok(gwClauses.ghostwriting);
  assert.match(gwClauses.ghostwriting!.copyrightHolder, /Tidak ada pengalihan hak cipta otomatis/i);

  // Rejects when copyrightTransferAgreed is false
  assert.equal(
    validateContractForSigning({
      isGhostwriting: true,
      clauses: gwClauses,
      signedName: 'Budi Santoso',
      copyrightTransferAgreed: false,
      termsAccepted: true,
    }).valid,
    false,
  );

  // Rejects when a mandatory ghostwriting clause is blank
  assert.equal(
    validateContractForSigning({
      isGhostwriting: true,
      clauses: {
        ...gwClauses,
        ghostwriting: { ...gwClauses.ghostwriting!, authorCredit: '   ' },
      },
      signedName: 'Budi Santoso',
      copyrightTransferAgreed: true,
      termsAccepted: true,
    }).valid,
    false,
  );

  // Accepts when all clauses present and explicit written consent checked
  assert.equal(
    validateContractForSigning({
      isGhostwriting: true,
      clauses: gwClauses,
      signedName: 'Budi Santoso',
      copyrightTransferAgreed: true,
      termsAccepted: true,
    }).valid,
    true,
  );

  // Non-ghostwriting accepts without ghostwriting checkbox
  const stdClauses = buildDefaultContractClauses({
    projectTitle: 'Buku Esai',
    serviceName: 'Editing',
    scopeSummary: 'Editing substantif',
    estimatedDays: 14,
    totalValueIdr: 4_500_000,
    isGhostwriting: false,
  });
  assert.equal(
    validateContractForSigning({
      isGhostwriting: false,
      clauses: stdClauses,
      signedName: 'Siti Aminah',
      copyrightTransferAgreed: false,
      termsAccepted: true,
    }).valid,
    true,
  );
});
