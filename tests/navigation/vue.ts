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
        h(n.NeuBreadcrumb, {
          items: mode.value === 'empty' ? [] : data.crumbs,
          separator: mode.value ? '»' : '/',
        }),
        mode.value === 'slot'
          ? h(
              n.NeuDock,
              { key: 1, items: data.items },
              {
                item: ({ item, index, active }) => h('strong', index + '-' + item.label + '-' + active),
              },
            )
          : h(n.NeuDock, {
              key: 2,
              items: mode.value === 'empty' ? [] : data.items,
              position: mode.value === 'right' ? 'right' : 'bottom',
              direction: mode.value === 'rtl' ? 'rtl' : 'ltr',
              onItemClick: (i) => events.push(i.key),
              onItemFocus: () => events.push('focus'),
              onItemBlur: () => events.push('blur'),
            }),
      ];
    },
  }).use(router);
}
if (typeof window !== 'undefined') fixture().mount('main');
