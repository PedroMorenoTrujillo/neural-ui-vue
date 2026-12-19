import { withDirectives, h, createSSRApp, ref, shallowRef } from 'vue';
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
        withDirectives(h('button', { style: 'margin:100px 200px' }, 'Details'), [
          [
            n.vNeuPopover,
            {
              text: 'Content',
              position: ['top', 'left', 'right'].includes(mode.value) ? mode.value : 'bottom',
              trigger: ['focus', 'hover'].includes(mode.value) ? mode.value : 'click',
              disabled: mode.value === 'off',
              context: { name: 'Ada' },
              template: mode.value === 'template' ? ({ name }) => h('b', name) : undefined,
              popoverOpened: () => events.push('open'),
              popoverClosed: () => events.push('close'),
            },
          ],
        ]),
        withDirectives(h('div', 'Actions'), [
          [
            n.vNeuContextMenu,
            {
              items: data,
              disabled: mode.value === 'off',
              menuOpened: () => events.push('show'),
              menuClosed: () => events.push('hide'),
              menuItemClick: (t) => events.push(t.key),
              item: mode.value === 'template' ? ({ $implicit: t }) => h('b', t.label) : undefined,
            },
          ],
        ]),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
