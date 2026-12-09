import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateEstimate } from '../lib/cost-model.ts';
import { stockVolume } from '../lib/manufacturing.ts';

const base = {
  stock: 100, finished: 40, quantity: 10, complexity: 1,
  eur: 40, usd: 32, material: 100, extra: 10, overhead: 10,
  operations: [{ id: 'mill', name: 'Freze', share: 100, hourly: 600, removal: 20, setup: 30, auxiliary: 2 }],
};

test('reconciles machining, setup, material and overhead for a batch', () => {
  const { estimate, issues } = calculateEstimate(base);
  assert.deepEqual(issues, []);
  assert.equal(estimate.machining, 500);
  assert.equal(estimate.setup, 300);
  assert.equal(estimate.total, 2090);
  assert.equal(estimate.unit, 209);
});

test('rejects an operation route that leaves material removal unallocated', () => {
  const invalid = calculateEstimate({ ...base, operations: [{ ...base.operations[0], share: 90 }] });
  assert.equal(invalid.estimate, null);
  assert.ok(invalid.issues.some(issue => issue.field === 'shares'));
});

test('converts rectangular stock volume from mm³ to cm³', () => {
  const stock = { shape: 'block', axis: 2, diameter: 0, length: 0, x: 20, y: 30, z: 40 };
  assert.equal(stockVolume(stock), 24);
});
