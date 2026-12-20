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
      const grouping = shallowRef({ by: ['zone'], expandedGroupIds: [] });
      const query = shallowRef({ page: 0, pageSize: 25, sort: [], filters: null, search: '' });
      const table = ref();
      if (typeof window !== 'undefined') window.table = () => table.value;

      return () => [
        h(
          n.NeuTable,
          {
            ref: table,
            ...data.resolve(mode.value),
            grouping: grouping.value,
            query: query.value,
            onGroupingChange: (e) => {
              events.push(e);
              grouping.value = e.next;
            },
            onQueryChange: (e) => {
              events.push(e);
              query.value = e;
            },
          },
          mode.value === 'localized'
            ? {
                groupHeader: ({ value, rows }) =>
                  h('strong', 'Región ' + value + ' · ' + rows.length + ' pedidos'),
              }
            : mode.value === 'custom'
              ? {
                  groupHeader: ({ level, value, rows }) =>
                    h(
                      'strong',
                      { 'data-level': level, 'data-count': rows.length },
                      'Group ' + value,
                    ),
                  groupFooter: ({ id, expanded }) => h('i', id + ' ' + expanded),
                }
              : {},
        ),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
