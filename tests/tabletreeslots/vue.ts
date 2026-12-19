import { h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';
import { data } from './cases.ts';
export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const mode = ref('');
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });
      const query = shallowRef(data.query);
      const editState = shallowRef({ kind: 'none' });
      const expandedKeys = shallowRef([]);
      const selection = shallowRef({ kind: 'keys', keys: [] });
      const tree = ref();
      if (typeof window !== 'undefined') window.tree = () => tree.value;

      return () => [
        h(
          n.NeuTreeTable,
          {
            ref: tree,
            ...data.resolve(mode.value),
            query: query.value,
            editState: editState.value,
            expandedKeys: expandedKeys.value,
            selection: selection.value,
            onQueryChange: (e) => {
              events.push(e);
              query.value = e;
            },
            onExpandedKeysChange: (e) => {
              events.push(e);
              expandedKeys.value = e.next;
            },
            onSelectionChange: (e) => {
              events.push(e);
              selection.value = e.next;
            },
            onRowAction: (e) => events.push(e),
            onEditStateChange: (e) => {
              events.push(e);
              editState.value = e.next;
            },
            onEditCommit: (e) => events.push(e),
            onEditCancel: (e) => events.push(e),
            onDataRequest: (e) => events.push(e),
            onRangeChange: (e) => events.push(e),
            onFeatureError: (e) => events.push(e.code),
            onExportRequest: (e) => events.push(e),
          },
          {
            caption: () => h('strong', 'Records'),
            toolbar: () => h('em', 'Actions'),
            'header-name': ({ column: c, columnIndex: i }) => h('b', i + ' ' + c.header),
            node: ({ $implicit: r, key, depth, expanded, toggleExpansion }) =>
              h(
                'button',
                { class: 'toggle', onClick: () => toggleExpansion() },
                [r.name, depth, key, expanded].join(' '),
              ),
            'cell-id': ({ $implicit: r, logicalIndex: i }) => h('i', i + ' ' + r.id),
            'footer-id': ({ column: c }) => h('span', c.id),
            summary: () => h('em', 'Total'),
            empty: () => h('i', 'None'),
            loading: () => h('i', 'Wait'),
            error: ({ retry }) => h('button', { onClick: () => retry() }, 'Retry'),
            'editor-id': ({ draftValue: v, update, commit, cancel }) => [
              h('button', { class: 'update', onClick: () => update(42) }, String(v)),
              h('button', { class: 'ok', onClick: () => commit() }, 'Done'),
              h('button', { class: 'abort', onClick: () => cancel() }, 'Abort'),
            ],
          },
        ),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
