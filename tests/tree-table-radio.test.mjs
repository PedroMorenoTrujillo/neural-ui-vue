import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { NeuTreeTable } from '../dist/neural.js';

test('TreeTable single selection renders a checked radio without a checkbox-only attribute', async () => {
  const loaded = keys => ({
    status: 'loaded', keys, total: keys.length, relationRevision: 1, appliedRequestId: null, completeness: 'complete',
  });
  const html = await renderToString(createSSRApp({
    render: () => h(NeuTreeTable, {
      columns: [{ id: 'name', field: 'name', header: 'Name' }],
      data: [{ id: 'a', name: 'Design' }],
      rowKey: row => row.id,
      hierarchyOptions: { treeColumnId: 'name', indentSize: 20 },
      hierarchy: {
        hierarchyRevision: 1, queryRevision: 0, roots: loaded(['a']),
        children: [{ parentKey: 'a', relation: loaded([]) }],
      },
      selectionOptions: { mode: 'single', indicator: 'radio', selectOnRowClick: true, allowClear: false },
      selection: { kind: 'keys', keys: ['a'] },
    }),
  }));
  const radio = html.match(/<input[^>]*type="radio"[^>]*>/)?.[0];
  assert.ok(radio);
  assert.match(radio, /aria-checked="true"/);
  assert.match(radio, /\schecked(?:[\s=>])/);
  assert.doesNotMatch(radio, /indeterminate/);
  assert.doesNotMatch(html, /<(?:th|td)\b[^>]*\sstyle=""/);
});
