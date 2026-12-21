import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout } from 'node:timers/promises';
import { runTasks } from './index.js';

test('caps parallel work and passes prerequisite outputs', async () => {
  let active = 0;
  let peak = 0;
  const roots = [1, 2, 3].map((value) => ({
    id: String(value),
    run: async () => {
      peak = Math.max(peak, ++active);
      await setTimeout(5);
      active--;
      return value;
    },
  }));
  const result = await runTasks([
    { id: 'sum', needs: ['1', '2', '3'], run: (inputs) => [...inputs.values()].reduce((a, b) => a + b) },
    ...roots,
  ], { concurrency: 2 });
  assert.equal(peak, 2);
  assert.deepEqual([...result.keys()], ['sum', '1', '2', '3']);
  assert.deepEqual(result.get('sum'), { status: 'succeeded', value: 6 });
});

test('propagates skips and finishes independent branches', async () => {
  const failure = new Error('build failed');
  let ranDependent = false;
  const dependent = () => { ranDependent = true; };
  const result = await runTasks([
    { id: 'failure', run: () => { throw failure; } },
    { id: 'child', needs: ['failure'], run: dependent },
    { id: 'grandchild', needs: ['child'], run: dependent },
    { id: 'independent', run: async () => 42 },
  ], { concurrency: 1 });
  assert.equal(ranDependent, false);
  assert.equal(result.get('failure').error, failure);
  assert.deepEqual(result.get('child'), { status: 'skipped', blockedBy: ['failure'] });
  assert.deepEqual(result.get('grandchild'), { status: 'skipped', blockedBy: ['child'] });
  assert.equal(result.get('independent').value, 42);
});

test('validates the full graph before executing tasks', async () => {
  let ran = false;
  const run = () => { ran = true; };
  await assert.rejects(runTasks([{ id: 'ok', run }, { id: 'cycle', needs: ['cycle'], run }]), /cycle/);
  await assert.rejects(runTasks([{ id: 'missing', needs: ['unknown'], run }]), /unknown task/);
  await assert.rejects(runTasks([{ id: 'same', run }, { id: 'same', run }]), /unique/);
  await assert.rejects(runTasks([], { concurrency: 0 }), /positive integer/);
  assert.equal(ran, false);
  assert.deepEqual(await runTasks([]), new Map());
});
