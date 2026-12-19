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
      const query = shallowRef(data.query),
        answer = shallowRef(null);
      let last;
      if (typeof window !== 'undefined')
        Object.assign(window, {
          state: (m) => {
            if (['answer', 'respond', 'sorted'].includes(m)) answer.value = last;
            mode.value = m;
          },
        });
      return () => [
        h(n.NeuTable, {
          rowKey: data.key,
          columns: data.columns,
          data: data.response(mode.value, query.value, data.rows),
          dataMode: data.remote(mode.value) ? 'remote' : 'client',
          metadata: data.metadata(mode.value, answer.value),
          paginationOptions: mode.value === 'both' ? data.dual : data.pages,
          filterOptions: data.filter,
          query: query.value,
          onQueryChange: (e) => {
            query.value = e;
            events.push(e);
          },
          onDataRequest: (e) => {
            last = e;
            events.push(e);
          },
        }),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
