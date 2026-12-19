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
      const selection = shallowRef({ kind: 'keys', keys: [] }),
        expanded = shallowRef([]);
      return () => [
        h(
          n.NeuTable,
          {
            rowKey: data.key,
            columns: data.columns,
            data: data.rows,
            selectionOptions: mode.value === 'single' ? data.single : data.multi,
            selection: selection.value,
            onSelectionChange: (e) => {
              events.push(e);
              if (mode.value !== 'reject') selection.value = e.next;
            },
            appearance: data.appearance,
            rowOptions: data.rowOptions,
            expandedKeys: expanded.value,
            expansionOptions: data.expand,
            onExpandedKeysChange: (e) => {
              events.push(e);
              expanded.value = e.next;
            },
            onRowAction: (e) => events.push(e),
            onRowReorder: (e) => events.push(e),
            paginationOptions: data.pages,
          },
          {
            caption: () => 'Ciudades',
            toolbar: () => h('b', 'Top'),
            rowDetail: ({ row, index, selected }) => h('b', index + ' ' + row.city + ' ' + selected),
            paginator: ({ humanPage }) => h('span', humanPage),
          },
        ),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
