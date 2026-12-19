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

      return () => [
        h(
          n.NeuDashboardGrid,
          {
            tiles: data,
            dir: mode.value === 'rtl' ? 'rtl' : 'ltr',
            columns: mode.value === 'wide' ? 2 : 3,
            onOrderChange: (e) => events.push(e),
          },
          () => [
            h('strong', { 'data-tile-id': 'a' }, 'A'),
            h('span', { 'data-tile-id': 'c' }, 'C'),
            h('span', { 'data-tile-id': 'ignored' }, 'Not a tile'),
          ],
        ),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
