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
      const sign = ref([]),
        panes = ref(data.panes),
        pad = ref(),
        term = ref();
      if (typeof window !== 'undefined')
        Object.assign(window, {
          fixture: {
            png: () => pad.value.toPng(),
            append: () => term.value.appendOutput('Fail', 'error'),
          },
        });
      return () => [
        h(
          n.NeuSignaturePad,
          {
            ref: pad,
            value: sign.value,
            'onUpdate:value': (e) => {
              sign.value = e;
              events.push(e);
            },
            onTouch: () => events.push('touch'),
            disabled: mode.value === 'off',
            readonly: mode.value === 'read',
          },
          { action: () => h('span', { neusignatureaction: '' }, 'Sign') },
        ),
        h(
          n.NeuSplitter,
          {
            style: 'height:80px',
            panes: panes.value,
            orientation: mode.value === 'vertical' ? 'vertical' : 'horizontal',
            onSizesChange: (e) => {
              events.push(e);
              panes.value = e.map((size) => ({ size, min: 10 }));
            },
            onResizeStart: (e) => events.push(['start', e]),
            onResize: (e) => events.push(['drag', e]),
          },
          () => [h('neu-splitter-pane', 'A'), h('neu-splitter-pane', 'B')],
        ),
        h(n.NeuTerminal, {
          ref: term,
          welcomeMessage: 'Ready',
          prompt: '>',
          disabled: mode.value === 'off',
          readonly: mode.value === 'read',
          output: mode.value === 'clear' ? [] : data.lines,
          response: mode.value === 'reply' ? 'Done' : '',
          onCommandSubmit: (e) => events.push(e),
        }),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
