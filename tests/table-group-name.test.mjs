import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { NeuTable } from '../dist/neural.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const props = {
  columns: [{ id: 'zone', header: 'Región', field: 'zone' }],
  data: [
    { id: 1, zone: 'EU' },
    { id: 2, zone: 'EU' },
  ],
  rowKey: (r) => r.id,
  grouping: { by: ['zone'], expandedGroupIds: [] },
  groupingOptions: { mode: 'subheader', scope: 'loaded' },
  query: { page: 0, pageSize: 25, sort: [], filters: null, search: '' },
};
for (const mode of ['default', 'projected', 'empty', 'decorative', 'hidden'])
  test('Table group name with ' + mode + ' header', async () => {
    const custom = mode !== 'default';
    const slots = custom
      ? {
          groupHeader: ({ value, rows }) =>
            mode === 'decorative' || mode === 'hidden'
              ? h('span', mode === 'hidden' ? { hidden: '' } : { 'aria-hidden': 'true' }, '▸')
              : mode === 'empty'
                ? null
                : h('strong', 'Región ' + value + ' · ' + rows.length + ' pedidos'),
        }
      : undefined;
    const html = await renderToString(createSSRApp({ render: () => h(NeuTable, props, slots) }));
    const btn = html.match(/<button[^>]*neu-table2__disclosure[^>]*>[\s\S]*?<\/button>/)?.[0];
    if (!btn) throw Error('Missing button');
    if (mode === 'projected') {
      assert.doesNotMatch(btn, /aria-label=/);
      assert.match(btn, /Región EU · 2 pedidos/);
    } else if (mode === 'decorative' || mode === 'hidden') {
      assert.match(btn, /aria-label="Group EU"/);
      assert.match(btn, /▸/);
    } else {
      assert.match(btn, />\s*Group EU\s*</);
      if (!custom) assert.match(btn, /aria-label="Group EU"/);
    }
  });
