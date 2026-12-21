import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_MENU_SPECS,
  aggregateMonthlyRevenueSeries,
  canAccessAdminMenu,
  filterAndPaginateRecords,
  hasPermission,
  serializeCsvRows,
} from './adminDomain';

test('ADMIN_MENU_SPECS exposes all 31 required operational modules', () => {
  assert.equal(ADMIN_MENU_SPECS.length, 31);
  const ids = new Set(ADMIN_MENU_SPECS.map((m) => m.id));
  assert.equal(ids.size, 31);
  for (const required of [
    'overview',
    'customers',
    'scouting',
    'books',
    'imprints',
    'categories',
    'authors',
    'writer-assignments',
    'submissions',
    'curation',
    'editorial',
    'production',
    'services',
    'karya-scheme',
    'quotations',
    'client-projects',
    'contracts',
    'orders',
    'payments',
    'finance-ledger',
    'sales',
    'marketplace',
    'royalties',
    'certificates',
    'articles',
    'media',
    'users',
    'roles',
    'reports',
    'settings',
    'audit-logs',
  ]) {
    assert.ok(ids.has(required as any), `Missing menu ${required}`);
  }
});

test('hasPermission and canAccessAdminMenu strictly enforce granted permissions without implicit bypass', () => {
  const limitedPerms = ['dashboard:read', 'books:read', 'submissions:read'];
  assert.equal(hasPermission(limitedPerms, 'books:read'), true);
  assert.equal(hasPermission(limitedPerms, 'payments:verify'), false);
  assert.equal(canAccessAdminMenu(limitedPerms, 'books'), true);
  assert.equal(canAccessAdminMenu(limitedPerms, 'payments'), false);
  assert.equal(canAccessAdminMenu([], 'overview'), false);
  assert.equal(canAccessAdminMenu(null, 'users'), false);
});

test('filterAndPaginateRecords filters by search and predicate and computes exact page bounds', () => {
  const items = [
    { id: 1, title: 'Arsitektur Kota', imprint: 'PUSTAKA' },
    { id: 2, title: 'Ekologi Tropis', imprint: 'PUSTAKA' },
    { id: 3, title: 'Kepemimpinan Nalar', imprint: 'KARYA' },
    { id: 4, title: 'Kota Sunyi', imprint: 'PUSTAKA' },
  ];
  const res = filterAndPaginateRecords(items, {
    search: 'kota',
    searchFields: [(i) => i.title],
    predicate: (i) => i.imprint === 'PUSTAKA',
    page: 1,
    pageSize: 1,
  });
  assert.equal(res.total, 2);
  assert.equal(res.totalPages, 2);
  assert.equal(res.items.length, 1);
  assert.equal(res.items[0]?.id, 1);

  const page2 = filterAndPaginateRecords(items, {
    search: 'kota',
    searchFields: [(i) => i.title],
    predicate: (i) => i.imprint === 'PUSTAKA',
    page: 99,
    pageSize: 1,
  });
  assert.equal(page2.page, 2);
  assert.equal(page2.items[0]?.id, 4);
});

test('serializeCsvRows escapes quotes and neutralizes spreadsheet formula injection', () => {
  const csv = serializeCsvRows(
    ['Kode', 'Catatan'],
    [
      ['ORD-1', '=CMD|calc'],
      ['ORD-2', 'Judul "Baru", Edisi 1'],
    ],
  );
  assert.equal(csv, 'Kode,Catatan\nORD-1,\'=CMD|calc\nORD-2,"Judul ""Baru"", Edisi 1"');
});

test('aggregateMonthlyRevenueSeries groups bookstore and Karya revenues across months', () => {
  const series = aggregateMonthlyRevenueSeries(
    [
      { month: '2026-03', sourceType: 'BOOK_ORDER', amountIdr: 300000 },
      { month: '2026-04', sourceType: 'BOOK_ORDER', amountIdr: 461000 },
      { month: '2026-04', sourceType: 'KARYA_SERVICE', amountIdr: 15250000 },
    ],
    ['2026-03', '2026-04'],
  );
  assert.equal(series.length, 2);
  assert.equal(series[0]?.label, 'Mar');
  assert.equal(series[0]?.totalIdr, 300000);
  assert.equal(series[1]?.bookstoreIdr, 461000);
  assert.equal(series[1]?.karyaIdr, 15250000);
  assert.equal(series[1]?.totalIdr, 15711000);
});
