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
      const amount = ref(1234.5);
      return () => [
        h('form', [
          h(n.NeuNumberInput, {
            name: 'amount',
            label: 'Total',
            value: amount.value,
            'onUpdate:value': (e) => {
              amount.value = e;
              events.push(e);
            },
            onInputDetail: (e) => events.push(e),
            onTouch: () => events.push('touch'),
            layout:
              mode.value === 'lines' ? 'horizontal' : mode.value === 'tall' ? 'vertical' : 'stacked',
            floatingLabel: true,
            min: -5,
            max: 5000,
            step: 0.25,
            formatOptions: mode.value === 'lines' ? data.currency : data.decimal,
            readonly: mode.value === 'read',
            disabled: mode.value === 'off',
            required: true,
            invalid: mode.value === 'error',
            pending: mode.value === 'error',
          }),
          h('button', { type: 'button', onClick: () => (amount.value = null) }, 'Reset'),
        ]),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
