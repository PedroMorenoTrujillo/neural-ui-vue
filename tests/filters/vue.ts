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
      const value = shallowRef(null);
      return () => [
        h(
          n.NeuFilterBuilder,
          {
            fields: mode.value === 'none' ? [] : data,
            readonly: mode.value === 'locked',
            commit: mode.value === 'immediate' ? 'immediate' : 'explicit',
            value: value.value,
            'onUpdate:value': (e) => {
              events.push(e);
              value.value = e;
            },
          },
          mode.value === 'custom'
            ? { editor: ({ setValue }) => h('button', { onClick: () => setValue('picked') }, 'Custom') }
            : undefined,
        ),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
