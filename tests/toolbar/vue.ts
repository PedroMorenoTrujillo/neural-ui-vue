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
        h(
          n.NeuToolbar,
          {
            actions: mode.value === 'empty' ? [] : data,
            size: mode.value === 'small' ? 'sm' : 'md',
            bordered: !!mode.value,
            shadow: mode.value === 'shadow',
            wrap: mode.value === 'wrap' ? 'wrap' : 'nowrap',
            density: mode.value === 'compact' ? 'compact' : 'normal',
            onActionSelected: (i) => events.push(i.id),
          },
          {
            start: () => h('b', { 'neu-toolbar-start': '' }, 'A'),
            center: () => h('em', { 'neu-toolbar-center': '' }, 'C'),
            end: () => h('i', { 'neu-toolbar-end': '' }, 'E'),
            secondary: () =>
              mode.value === 'wrap' ? h('small', { 'neu-toolbar-secondary': '' }, 'Extra') : null,
            default: () => h('span', 'Z'),
          },
        ),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
