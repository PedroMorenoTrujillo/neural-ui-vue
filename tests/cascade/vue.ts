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
      const picker = ref(),
        value = shallowRef(null);
      return () => [
        h(
          n.NeuCascadeSelect,
          {
            ref: picker,
            options: mode.value === 'empty' ? [] : data,
            value: value.value,
            label: 'Category',
            clearable: true,
            disabled: mode.value === 'disabled',
            readonly: mode.value === 'locked',
            hidden: mode.value === 'hidden',
            style: { marginTop: mode.value === 'below' ? '350px' : '0px' },
            onOpened: () => events.push('open'),
            onClosed: () => events.push('close'),
            'onUpdate:value': (v) => {
              value.value = v;
              events.push(['selected', v]);
            },
            onGroupChange: (g) => events.push(['group', g]),
            onOptionActivated: (e) => events.push(['activate', e.source, e.value]),
            onTouch: () => events.push('touch'),
          },
          ['custom', 'empty'].includes(mode.value)
            ? {
                header: () => h('b', 'Header'),
                item: ({ $implicit, depth, hasChildren }) =>
                  h('b', $implicit.label + '/' + depth + '/' + hasChildren),
                selected: ({ $implicit }) => h('i', $implicit?.label || 'Pick'),
                footer: () => h('b', 'Footer'),
                empty: () => h('i', 'Nothing'),
              }
            : undefined,
        ),
        h('button', { onClick: () => picker.value.reset() }, 'Reset'),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
