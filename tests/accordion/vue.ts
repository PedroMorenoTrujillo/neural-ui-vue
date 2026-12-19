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
        mode.value === 'slots' || mode.value === 'accepted'
          ? h(
              n.NeuAccordion,
              {
                key: 1,
                items: data,
                expandedKeys: mode.value === 'accepted' ? [0] : [-0],
                onExpandedKeysChange: (k) => events.push(k),
              },
              {
                header: ({ item, expanded }) => h('strong', item.title + '-' + expanded),
                body: ({ item, expanded }) => h('i', item.title + '-' + expanded),
              },
            )
          : h(n.NeuAccordion, {
              key: 2,
              items:
                mode.value === 'update'
                  ? data.map((item) => ({ ...item, content: '<small>Changed</small>' }))
                  : data,
              multiple: mode.value === 'multiple',
              bordered: !mode.value,
              initialExpandedKeys: ['a/b'],
              onExpandedKeysChange: (k) => events.push(k),
              onPanelToggle: (e) => events.push(e),
            }),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
