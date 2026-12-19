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
      const value = ref(data.html),
        editor = ref();
      return () => [
        h(n.NeuRichTextEditor, {
          ref: editor,
          label: mode.value === 'empty' ? '' : 'Message',
          hint: 'Check',
          value: mode.value === 'empty' ? '' : value.value,
          showPreview: true,
          variables: data.variables,
          size: mode.value === 'small' ? 'sm' : mode.value === 'large' ? 'lg' : 'md',
          readonly: mode.value === 'locked',
          disabled: mode.value === 'disabled',
          hidden: mode.value === 'hidden',
          errorMessage: mode.value === 'error' ? 'Required' : '',
          maxPastedImageBytes: 120,
          'onUpdate:value': (v) => {
            events.push(['value', v]);
            value.value = v;
          },
          onValueCommitted: (v) => events.push(['commit', v]),
          onImageRejected: (e) => events.push(['rejected', e.reason, e.maxBytes]),
          onTouch: () => events.push(['touch']),
        }),
        h('button', 'Outside'),
        h('button', { onClick: () => editor.value.reset() }, 'Reset'),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
