import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatFileSize,
  getPaginationRange,
  resolveStatusDescriptor,
} from './dsUtils';

test('resolveStatusDescriptor maps domain statuses to Indonesian labels and tones', () => {
  const gradeA = resolveStatusDescriptor('GRADED_A');
  assert.equal(gradeA.tone, 'pustaka');
  assert.ok(gradeA.label.includes('Limena Pustaka'));

  const paid = resolveStatusDescriptor('PAID');
  assert.equal(paid.tone, 'karya');
  assert.equal(paid.label, 'Lunas');

  const custom = resolveStatusDescriptor('CUSTOM_STATE', 'Menunggu Kurator', 'gold');
  assert.equal(custom.label, 'Menunggu Kurator');
  assert.equal(custom.tone, 'gold');
});

test('getPaginationRange computes compact page numbers with ellipsis for long lists', () => {
  assert.deepEqual(getPaginationRange(1, 1), [1]);
  assert.deepEqual(getPaginationRange(1, 4), [1, 2, 3, 4]);
  assert.deepEqual(getPaginationRange(5, 10), [1, 'ellipsis', 4, 5, 6, 'ellipsis', 10]);
  assert.deepEqual(getPaginationRange(2, 10), [1, 2, 3, 'ellipsis', 10]);
});

test('formatFileSize formats bytes, kilobytes, and megabytes', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(2 * 1024 * 1024), '2.00 MB');
});
