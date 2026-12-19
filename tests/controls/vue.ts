import { createSSRApp, h, ref, shallowRef } from 'vue';
import { NeuButton, NeuInput, provideNeuIconResolver } from '../../dist/neural.js';
import * as cases from './cases.ts';
const Icon = { props: ['size'], setup: (props) => () => h('test-icon', h('b', props.size)) };
export function fixture() {
  return createSSRApp({
    setup() {
      provideNeuIconResolver((ctx) =>
        ctx.key === 'provided' ? { component: Icon, inputs: { size: ctx.size } } : null,
      );
      const state = shallowRef(cases.initial);
      const value = ref('');
      const field = ref();
      const events: unknown[] = [];
      if (typeof window !== 'undefined')
        Object.assign(window, {
          events,
          state: (name: string) => (state.value = cases[name]),
          write: (s: string) => (value.value = s),
        });
      return () =>
        h(
          'form',
          {
            onSubmit: (e) => {
              e.preventDefault();
              events.push('submit');
            },
          },
          [
            h(
              NeuInput,
              {
                ref: field,
                ...state.value.input,
                value: value.value,
                'onUpdate:value': (s) => {
                  events.push(s);
                  value.value = s;
                },
                onTouch: () => events.push('touch'),
              },
              {
                start: () => h('i', { 'neu-input-start': '' }, '+'),
                end: () => h('i', { 'neu-input-end': '' }, '€'),
              },
            ),
            h(NeuButton, { ...state.value.button, onNeuClick: (e) => events.push(e.type) }, () =>
              state.value.button.iconOnly ? [] : 'Guardar',
            ),
            h(NeuButton, { type: 'submit' }, () => 'Enviar'),
            h('button', { type: 'button', onClick: () => field.value.focus() }, 'Focus'),
            h('button', { type: 'button', onClick: () => field.value.reset() }, 'Reset'),
          ],
        );
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
