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
      const val = ref('A');
      if (typeof window !== 'undefined') Object.assign(window, { change: (v) => (val.value = v) });
      const editor = ref();
      return () =>
        mode.value === 'auto'
          ? [
              h(n.NeuInlineEditor, {
                key: 'auto',
                ref: editor,
                startInEdit: true,
                value: '',
                onEditStart: (v) => events.push(['auto', v]),
              }),
              h('button', { onClick: () => editor.value.reset() }, 'Reset'),
            ]
          : [
              h(n.NeuInlineEditor, {
                value: val.value,
                type: data.types[mode.value] || 'text',
                options: data.options,
                saveOnBlur: mode.value === 'blur',
                readonly: mode.value === 'readonly',
                disabled: mode.value === 'disabled',
                hidden: mode.value === 'hidden',
                'onUpdate:value': (v) => {
                  events.push(v);
                  val.value = v;
                },
                onEditStart: (v) => events.push(['start', v]),
                onEditCancel: (v) => events.push(['cancel', v]),
                onValueCommitted: (v) => events.push(v),
                onTouch: () => events.push('touch'),
              }),
              h('button', { id: 'out' }, 'Outside'),
            ];
    },
  }).provide(n.NEURAL_NOW, () => new Date(2024, 1, 14, 12));
}
if (typeof window !== 'undefined') fixture().mount('main');
