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
        h(n.NeuDataImporter, {
          columns: data,
          disabled: mode.value === 'locked',
          editable: mode.value === 'edit',
          onImported: (e) => events.push(e),
        }),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
