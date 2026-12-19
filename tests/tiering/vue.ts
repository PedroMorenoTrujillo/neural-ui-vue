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
        mode.value === 'slot'
          ? h(
              n.NeuTieredMenu,
              { key: 'rtl', dir: 'rtl', items: data, onExpandedKeysChange: (v) => events.push(v) },
              { item: ({ $implicit }) => h('b', $implicit.label) },
            )
          : h(n.NeuTieredMenu, {
              items: data,
              expandedKeys: mode.value === 'locked' ? [] : undefined,
              onExpandedKeysChange: (v) => events.push(v),
              onItemClick: (i) => events.push(i.key),
            }),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
