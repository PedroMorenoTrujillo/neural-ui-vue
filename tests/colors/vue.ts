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
        value = ref(data);
      return () => [
        h(n.NeuColorPicker, {
          ref: picker,
          mode: mode.value === 'channels' ? 'rgb' : 'hex',
          value: value.value,
          showChannels: mode.value === 'channels',
          showAlpha: mode.value === 'channels',
          invalid: mode.value === 'invalid',
          disabled: mode.value === 'disabled',
          readonly: mode.value === 'read',
          'onUpdate:value': (v) => {
            events.push(['value', v]);
            value.value = v;
          },
          onOpened: () => events.push('open'),
          onClosed: () => events.push('close'),
          onValueCommitted: (v) => events.push(['commit', v]),
          onTouch: () => events.push('touch'),
        }),
        h('button', { onClick: () => picker.value.reset() }, 'Reset'),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
