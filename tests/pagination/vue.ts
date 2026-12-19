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
      const current = ref(1),
        size = ref(10);
      return () => [
        h('div', { style: { height: mode.value === 'above' ? '400px' : '0px' } }),
        h(n.NeuPagination, {
          page: current.value,
          total: mode.value === 'none' ? 0 : 370,
          pageSize: size.value,
          maxVisible: 5,
          pageSizeOptions: mode.value === 'none' ? [] : data.sizes,
          onPageChange: (v) => {
            events.push(['page', v]);
            if (mode.value !== 'reject') current.value = v;
          },
          onPageSizeChange: (v) => {
            events.push(['size', v]);
            if (mode.value !== 'reject') size.value = v;
          },
        }),
      ];
    },
  }).provide(n.NEURAL_LOCALE, 'es');
}
if (typeof window !== 'undefined') fixture().mount('main');
