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
        h(n.NeuKanban, {
          columns: data[mode.value] ?? data.normal,
          dir: mode.value === 'rtl' ? 'rtl' : 'ltr',
          columnWidth: '280px',
          showCounts: mode.value !== 'compact',
          showWipLimit: mode.value !== 'compact',
          onCardMove: (e) => events.push(e),
        }),
      ];
    },
  }).provide(n.NEURAL_LOCALE, 'es');
}
if (typeof window !== 'undefined') fixture().mount('main');
