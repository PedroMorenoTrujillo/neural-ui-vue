import { h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';
import { data } from './cases.ts';
export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const folder = ref(null);
      const mode = ref('');
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });

      return () => [
        h(n.NeuFileManager, {
          entries: data,
          readonly: mode.value === 'locked',
          folderId:
            mode.value === 'nested'
              ? 'docs'
              : mode.value === 'cycle'
                ? 'a'
                : mode.value === 'absent'
                  ? 'none'
                  : folder.value,
          'onUpdate:folderId': (id) => {
            folder.value = id;
            events.push(id);
          },
          onRequest: (e) => events.push(e),
        }),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
