import { h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';
import { data } from './cases.ts';
import { createRouter, createMemoryHistory } from 'vue-router';
export function fixture() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: { render: () => null } }],
  });
  if (typeof window !== 'undefined')
    Object.assign(window, { path: () => router.currentRoute.value.fullPath });
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const mode = ref('');
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });
      const cp = ref();
      return () => [
        h(
          'button',
          { key: 'open' + (mode.value === 'slot'), id: 'open', onClick: () => cp.value.open() },
          'Open',
        ),
        h('input', {
          key: 'external' + (mode.value === 'slot'),
          id: 'editable',
          'aria-label': 'External',
        }),
        h(
          n.NeuCommandPalette,
          {
            key: 'palette' + (mode.value === 'slot'),
            ref: cp,
            commands: mode.value === 'empty' ? [] : data,
            onCommandAction: (c) => events.push(c.id),
          },
          mode.value === 'slot'
            ? { item: ({ item, index }) => h('b', index + '-' + item.label) }
            : undefined,
        ),
      ];
    },
  }).use(router);
}
if (typeof window !== 'undefined') fixture().mount('main');
