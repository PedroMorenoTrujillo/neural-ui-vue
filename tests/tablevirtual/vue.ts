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
      const query = shallowRef({ page: 0, pageSize: 25, sort: [], filters: null, search: '' });
      const table = ref();
      if (typeof window !== 'undefined') window.table = () => table.value;

      return () => [
        h(n.NeuTable, {
          ref: table,
          ...data.resolve(mode.value),
          query: query.value,
          onQueryChange: (e) => {
            events.push(e);
            query.value = e;
          },
          onDataRequest: (e) => {
            events.push(e);
          },
          onRangeChange: (e) => {
            events.push(e);
          },
        }),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
