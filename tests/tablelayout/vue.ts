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
      const layout = shallowRef({ order: [], hidden: [], widths: {}, pinnedStart: [], pinnedEnd: [] });
      const table = ref();
      if (typeof window !== 'undefined') window.table = () => table.value;

      return () => [
        h(n.NeuTable, {
          ref: table,
          ...data.resolve(mode.value),
          layout: layout.value,
          onLayoutChange: (e) => {
            events.push(e);
            layout.value = e.next;
          },
        }),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
