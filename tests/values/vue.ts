import { h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';

export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const mode = ref(''),
        state = ref({ pass: '', otp: '', mask: '', rating: null, dial: 2 });
      const fields = {};
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });
      return () => {
        const m = mode.value;
        const common = (k) => ({
          ref: (el) => (fields[k] = el),
          name: k,
          disabled: m === 'off',
          hidden: m === 'hide',
          invalid: m === 'err',
          pending: m === 'err',
          required: m === 'err',
          readonly: m === 'read',
          value: state.value[k],
          'onUpdate:value': (v) => {
            state.value[k] = v;
            events.push([k, v]);
          },
          onTouch: () => events.push('touch'),
        });
        return h('form', [
          h(n.NeuPassword, {
            ...common('pass'),
            label: 'Clave',
            showStrength: true,
            floatingLabel: m === 'alt',
            minLength: 3,
            maxLength: 40,
            placeholder: 'Texto',
          }),
          h(n.NeuInputOTP, {
            ...common('otp'),
            length: 4,
            type: m === 'alt' ? 'alphanumeric' : 'numeric',
            onCompleted: (e) => events.push(['done', e]),
          }),
          h(n.NeuInputMask, {
            ...common('mask'),
            mask: '99-AAA',
            label: 'Referencia',
            hint: 'Código',
            errorMessage: m === 'err' ? 'Error' : '',
          }),
          h(n.NeuRating, { ...common('rating'), stars: 4, step: m === 'alt' ? 1 : 0.5 }),
          h(n.NeuKnob, {
            ...common('dial'),
            min: -5,
            max: 10,
            step: 0.5,
            label: 'Nivel',
            valueText: (v) => v + ' u',
            showValue: m !== 'alt',
          }),
          h(
            'button',
            {
              type: 'button',
              onClick: () => {
                for (const [k, el] of Object.entries(fields)) k === 'otp' ? el.clear() : el.reset();
              },
            },
            'Reset',
          ),
        ]);
      };
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
