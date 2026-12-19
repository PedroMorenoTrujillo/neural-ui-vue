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
        h(
          n.NeuNav,
          {
            dir: mode.value === 'rtl' ? 'rtl' : 'ltr',
            items: data,
            collapsed: mode.value === 'rtl' ? true : mode.value === 'locked' ? false : undefined,
            collapsible: mode.value !== 'fixed',
            onCollapsedChange: (v) => events.push(v),
          },
          {
            brandIcon: () => h('b', { 'neu-nav-brand-icon': '' }, 'N'),
            brand: () => h('span', { 'neu-nav-brand': '' }, 'Neural'),
            footer: () => h('i', { 'neu-nav-footer': '' }, 'Footer'),
          },
        ),
      ];
    },
  }).use(router);
}
if (typeof window !== 'undefined') fixture().mount('main');
