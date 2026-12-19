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

      return () => [
        mode.value === 'custom'
          ? h(
              n.NeuMegaMenu,
              {
                key: 'slots',
                items: data,
                breakpoint: '540px',
                onMobileActiveChange: (v) => events.push(v),
              },
              {
                item: ({ $implicit, level }) => h('b', level + ' ' + $implicit.label),
                start: () => h('b', 'Start'),
                end: () => h('i', 'End'),
              },
            )
          : h(n.NeuMegaMenu, {
              items: data,
              breakpoint: '540px',
              orientation: mode.value === 'vertical' ? 'vertical' : 'horizontal',
              direction: mode.value === 'rtl' ? 'rtl' : 'ltr',
              disabled: mode.value === 'disabled',
              onItemClick: (i) => events.push(i.key),
            }),
      ];
    },
  }).use(router);
}
if (typeof window !== 'undefined') fixture().mount('main');
