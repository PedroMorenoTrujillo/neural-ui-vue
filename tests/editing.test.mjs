import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const output = await build({
  entryPoints: ['src/table/internal/editing/neu-table-editing.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  external: ['vue'],
  write: false,
});
import { writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('.parity', { recursive: true });
writeFileSync('.parity/editing.mjs', output.outputFiles[0].text);
const editing = await import('../.parity/editing.mjs');

test('a cell draft updates its computed value and commits only actual changes', () => {
  const row = Object.freeze({ id: 1, city: 'Madrid' });
  const columns = [{ id: 'city', header: 'Ciudad', field: 'city', edit: { field: 'city' } }];
  const state = { kind: 'cell', key: 1, columnId: 'city' };
  const session = editing.createNeuTableEditSession({ generation: 1, state, row, columns });
  const value = editing.neuTableEditValueSignal(session, 'city');
  assert.equal(value.value, 'Madrid');
  assert.equal(editing.setNeuTableEditDraftValue(session, 'city', 'Madrid'), false);
  assert.equal(editing.setNeuTableEditDraftValue(session, 'missing', 'Sevilla'), false);
  session.errors.value = [{ message: 'Invalid' }];
  assert.equal(editing.setNeuTableEditDraftValue(session, 'city', 'Sevilla'), true);
  assert.deepEqual(session.errors.value, []);
  assert.equal(value.value, 'Sevilla');
  assert.deepEqual(editing.buildNeuTableEditCommit(session), {
    key: 1,
    row,
    changes: [{ columnId: 'city', field: 'city', previous: 'Madrid', value: 'Sevilla' }],
  });
  editing.setNeuTableEditDraftValue(session, 'city', 'Madrid');
  assert.deepEqual(editing.buildNeuTableEditCommit(session).changes, []);
  assert.equal(row.city, 'Madrid');
});
