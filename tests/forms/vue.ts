import { createSSRApp, h, ref } from 'vue';
import { NeuCheckbox, NeuSwitch, NeuRadioGroup, NeuRadio, NeuTextarea } from '../../dist/neural.js';
export function fixture() {
  return createSSRApp({
    setup() {
      const mode = ref(''),
        events: unknown[] = [],
        a = ref(false),
        b = ref(false),
        c = ref('one'),
        d = ref('');
      if (typeof window !== 'undefined')
        Object.assign(window, { events, state: (s) => (mode.value = s), write: (v) => (d.value = v) });
      const update = (r) => (v) => {
        r.value = v;
        events.push(v);
      };
      return () => {
        const m = mode.value;
        const common = {
          disabled: m === 'off',
          hidden: m === 'hidden',
          readonly: m === 'read',
          required: m === 'err',
          pending: m === 'err',
          invalid: m === 'err',
          onTouch: () => events.push('touch'),
        };
        return h('form', [
          h(NeuCheckbox, {
            ...common,
            label: 'Uno',
            name: 'a',
            ariaLabel: 'Marca',
            tabIndex: m === 'mix' ? -1 : 0,
            indeterminate: m === 'mix',
            checked: a.value,
            'onUpdate:checked': update(a),
          }),
          h(NeuSwitch, {
            ...common,
            label: 'Dos',
            name: 'b',
            checked: b.value,
            'onUpdate:checked': update(b),
          }),
          h(
            NeuRadioGroup,
            {
              ...common,
              direction: m === 'mix' ? 'row' : 'column',
              name: 'choice',
              ariaLabel: 'Opción',
              value: c.value,
              'onUpdate:value': update(c),
            },
            () =>
              ['one', 'two', 'three'].map((value, i) =>
                h(NeuRadio, { value, label: 'ABC'[i], disabled: i === 1 }),
              ),
          ),
          h(NeuTextarea, {
            ...common,
            label: 'Nota',
            hint: 'Descripción',
            ariaDescribedBy: 'more more',
            name: 'note',
            autoResize: m === 'mix',
            rows: 2,
            minLength: 1,
            maxLength: 80,
            pattern: [/a+/],
            size: m === 'mix' ? 'sm' : 'md',
            errorMessage: m === 'err' ? 'Error' : '',
            value: d.value,
            'onUpdate:value': update(d),
          }),
          h('p', { id: 'more' }, 'Texto'),
        ]);
      };
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
