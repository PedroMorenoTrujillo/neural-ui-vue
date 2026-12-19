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
      return () => [
        h(
          n.NeuTable,
          {
            key: mode.value === 'custom' ? 1 : 0,
            rowKey: data.key,
            data: data.rows,
            columns: data.columns,
            query: query.value,
            filterOptions:
              mode.value === 'immediate' ? data.immediate : mode.value === 'menu' ? data.menu : data.row,
            onQueryChange: (q) => {
              query.value = q;
              events.push(q);
            },
          },
          mode.value === 'custom'
            ? {
                'filter-name': ({ apply, clear, rule, value }) => [
                  h('button', { id: 'custom', onClick: () => apply('Al') }, rule + '-' + (value ?? '')),
                  h('button', { id: 'reset', onClick: () => clear() }, 'Clear'),
                ],
              }
            : undefined,
        ),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
