import { h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';

export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const mode = ref('');
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });
      const service = n.useNeuNotifications();
      if (typeof window !== 'undefined') Object.assign(window, { notices: service });
      return () => [h('div', { style: 'text-align:right' }, [h(n.NeuNotificationCenter)])];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
