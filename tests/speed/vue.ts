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
      const opened = ref(false);
      const listeners = {
        onOpenChange: (s) => {
          events.push(s);
          if (mode.value === 'controlled') opened.value = s;
        },
        onTriggerClick: () => events.push('click'),
        onItemActivate: (e) => events.push(e.item.key),
        onOpened: (e) => events.push('opened-' + e.reason),
        onClosed: (e) => events.push('closed-' + e.reason),
      };
      return () => [
        h('div', { style: 'padding:280px 0 0 320px' }, [
          mode.value === 'templates'
            ? h(
                n.NeuSpeedDial,
                { ...listeners, key: 1, items: data },
                {
                  trigger: ({ open }) => h('b', open ? 'X' : '+'),
                  item: ({ item, index }) => h('b', index + '-' + item.label),
                },
              )
            : h(n.NeuSpeedDial, {
                ...listeners,
                key: 2,
                items: mode.value === 'empty' ? [] : data,
                open: ['controlled', 'reject'].includes(mode.value) ? opened.value : null,
                type:
                  { circle: 'circle', semi: 'semi-circle', quarter: 'quarter-circle' }[mode.value] ??
                  'linear',
                direction: mode.value === 'quarter' ? 'up-right' : 'up',
                mask: mode.value === 'mask',
                disabled: mode.value === 'disabled',
              }),
        ]),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
