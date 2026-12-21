import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateOrderTotal,
  DEFAULT_KARYA_PARAMS,
  LIMENA_V5_PRODUCTS,
  runMonthlySimulation,
} from './karyaScheme';

test('LIMENA_V5_PRODUCTS defines all 9 official v5 products with exact prices', () => {
  assert.equal(LIMENA_V5_PRODUCTS.length, 9);
  const priceById = new Map(LIMENA_V5_PRODUCTS.map((p) => [p.id, p.price]));
  assert.equal(priceById.get('LK-PKG-NAR'), 149000);
  assert.equal(priceById.get('LK-PKG-AKS'), 199000);
  assert.equal(priceById.get('LK-PKG-TER'), 449000);
  assert.equal(priceById.get('LK-PKG-MAE'), 749000);
  assert.equal(priceById.get('LK-SRV-NRK'), 529000);
  assert.equal(priceById.get('LK-CMB-NRK-NAR'), 678000);
  assert.equal(priceById.get('LK-CMB-NRK-AKS'), 728000);
  assert.equal(priceById.get('LK-CMB-NRK-TER'), 978000);
  assert.equal(priceById.get('LK-CMB-NRK-MAE'), 1278000);
});

test('calculateOrderTotal applies 100-page block ceil rounding, Narakarya extra pages, extra copies, and physical certs', () => {
  // Aksara (199k, 1 copy, 16k/block) with 250 pages -> 2 blocks (32k), +2 extra copies (2 * (49k + 2*10k) = 138k), both physical certs (25k)
  const res = calculateOrderTotal({
    productId: 'LK-PKG-AKS',
    pages: 250,
    extraCopies: 2,
    certPubPhysical: true,
    certHkiPhysical: true,
  });
  assert.equal(res.blocks, 2);
  assert.equal(res.billedPages, 300);
  assert.equal(res.addonPagesCost, 32000);
  assert.equal(res.narakaryaPagesCost, 0);
  assert.equal(res.extraCopyUnitPrice, 69000);
  assert.equal(res.extraCopiesCost, 138000);
  assert.equal(res.totalCopies, 3);
  assert.equal(res.certsCost, 25000);
  assert.equal(res.total, 199000 + 32000 + 138000 + 25000);

  // Narakarya standalone (529k) with 125 pages -> 25 extra pages * Rp1.000 = 25.000
  const nrk = calculateOrderTotal({
    productId: 'LK-SRV-NRK',
    pages: 125,
  });
  assert.equal(nrk.extraPages, 25);
  assert.equal(nrk.narakaryaPagesCost, 25000);
  assert.equal(nrk.addonPagesCost, 0);
  assert.equal(nrk.total, 554000);

  // Bundle Ghostwriting + Terbit (978k) with 150 pages -> 1 block (49k) + 50 extra pages * 1000 (50k)
  const bundle = calculateOrderTotal({
    productId: 'LK-CMB-NRK-TER',
    pages: 150,
  });
  assert.equal(bundle.blocks, 1);
  assert.equal(bundle.addonPagesCost, 49000);
  assert.equal(bundle.narakaryaPagesCost, 50000);
  assert.equal(bundle.total, 978000 + 49000 + 50000);
});

test('runMonthlySimulation computes non-negative gross revenue, Pool PT, and shareholder dividends across all 9 v5 products', () => {
  const sim = runMonthlySimulation({
    volumes: { 'LK-PKG-NAR': 2, 'LK-PKG-TER': 1, 'LK-PKG-MAE': 1 },
    params: DEFAULT_KARYA_PARAMS,
  });
  assert.equal(sim.results.length, 9);
  const maestro = sim.results.find((r) => r.code === 'LK-PKG-MAE');
  assert.ok(maestro);
  assert.equal(maestro.hppUnit, 35000);
  assert.equal(maestro.hppTotal, 455000);
  assert.ok(sim.summary.totalGrossRevenue > 0);
  assert.equal(sim.summary.dividendHima + sim.summary.dividendYudha, sim.summary.totalPoolPt);

  const higherOps = runMonthlySimulation({
    volumes: { 'LK-PKG-NAR': 2, 'LK-PKG-TER': 1, 'LK-PKG-MAE': 1 },
    params: { ...DEFAULT_KARYA_PARAMS, operationalFee: 25000 },
  });
  assert.ok(higherOps.summary.totalPoolPt < sim.summary.totalPoolPt);
});
