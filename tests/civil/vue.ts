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
      const value = shallowRef('2024-02-14'),
        picker = ref();
      return () => [
        h('form', { onSubmit: (e) => e.preventDefault() }, [
          h(n.NeuDateInput, {
            ref: picker,
            label: 'Date',
            hint: 'Select a date',
            name: 'day',
            required: true,
            mode: data.modes[mode.value] || 'date',
            presentation: data.inline.includes(mode.value) ? 'inline' : 'overlay',
            readonly: mode.value === 'read',
            disabled: mode.value === 'disabled',
            value: value.value,
            presets: data.presets,
            disabledDates: data.disabled,
            showWeekNumbers: mode.value === 'inline',
            showMonthYearPicker: mode.value === 'inline',
            step: 15,
            errorMessage: 'Invalid',
            'onUpdate:value': (v) => {
              events.push(v);
              value.value = v;
            },
            onOpened: () => events.push('open'),
            onClosed: () => events.push('close'),
            onCleared: () => events.push('clear'),
            onViewChange: (v) => events.push(v),
            onTouch: () => events.push('touch'),
          }),
          h('button', { type: 'button', onClick: () => picker.value.reset() }, 'Reset'),
        ]),
      ];
    },
  }).provide(n.NEURAL_NOW, () => new Date(2024, 1, 14, 12));
}
if (typeof window !== 'undefined') fixture().mount('main');
