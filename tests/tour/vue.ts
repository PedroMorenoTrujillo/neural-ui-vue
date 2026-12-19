import { h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';
import { data, extended } from './cases.ts';
export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const mode = ref('');
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });
      const index = ref(0);
      return () => [
        h(
          'button',
          {
            id: 'first',
            onClick: () => {
              index.value = 0;
              mode.value = 'open';
            },
          },
          'Start',
        ),
        h('button', { id: 'second', style: 'position:fixed;left:120px;bottom:40px' }, 'End'),
        ['late', 'hidden'].includes(mode.value)
          ? h('button', { id: 'third', hidden: mode.value === 'hidden' }, 'Late')
          : null,
        h(n.NeuTour, {
          steps: mode.value === 'open' ? data : extended,
          open: !!mode.value && mode.value !== 'closed',
          index: mode.value === 'open' ? index.value : 2,
          onIndexChange: (i) => {
            index.value = i;
            events.push(i);
          },
          onDismissed: () => {
            mode.value = 'closed';
            events.push('skip');
          },
          onCompleted: () => {
            mode.value = 'closed';
            events.push('done');
          },
          onTargetMissing: (v) => events.push(v),
        }),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
