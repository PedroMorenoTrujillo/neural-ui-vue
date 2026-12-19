import { h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';
import { data } from './cases.ts';
export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const mode = ref('');
      const menu = shallowRef<InstanceType<typeof n.NeuMenu>>();
      if (typeof window !== 'undefined') {
        Object.assign(window, { activateAt: (i: number) => menu.value!.activate(data[i]) });
      }
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });
      const handlers = { items: data, onItemClick: (i) => events.push(i.key) },
        slots = { item: ({ item }) => h('b', item.label) };
      return () => [
        mode.value === 'popup'
          ? h(n.NeuMenuButton, { ...handlers, onOpenChange: (o) => events.push(o) })
          : mode.value === 'bar'
            ? h(n.NeuMenubar, { ...handlers, key: 1 })
            : mode.value === 'barSlot'
              ? h(n.NeuMenubar, { items: data, key: 2 }, slots)
              : mode.value === 'slot'
                ? h(n.NeuMenu, { items: data, key: 3 }, slots)
                : h(n.NeuMenu, {
                    ...handlers,
                    ref: menu,
                    key: 4,
                    expandedKeys: mode.value === 'owned' ? [] : undefined,
                    onExpandedKeysChange: (k) => events.push(k),
                  }),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
