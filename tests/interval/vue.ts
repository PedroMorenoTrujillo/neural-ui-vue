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
      const range = ref(),
        rangeValue = shallowRef(data);
      return () => [
        h(n.NeuDateTimeRangeInput, {
          ref: range,
          value: rangeValue.value,
          earliest: '2024-02-01T10:00',
          latest: '2024-02-29T23:59',
          step: 15,
          required: true,
          pending: mode.value === 'small',
          readonly: mode.value === 'readonly',
          disabled: mode.value === 'disabled',
          invalid: mode.value === 'error',
          errorMessage: mode.value === 'error' ? 'Unavailable' : '',
          locale: mode.value === 'spanish' ? 'es-ES' : 'en-US',
          'onUpdate:value': (r) => {
            events.push(r);
            rangeValue.value = r;
          },
          onTouch: () => events.push('touch'),
        }),
        h('button', { onClick: () => range.value.focus() }, 'Focus'),
        h('button', { onClick: () => range.value.reset() }, 'Reset'),
      ];
    },
  }).provide(n.NEURAL_NOW, () => new Date(2024, 1, 14, 12));
}
if (typeof window !== 'undefined') fixture().mount('main');
