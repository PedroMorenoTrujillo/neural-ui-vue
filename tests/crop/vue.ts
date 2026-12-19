import { h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';

export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const mode = ref('');
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });
      const file = shallowRef(null);
      if (typeof window !== 'undefined') Object.assign(window, { setFile: (f) => (file.value = f) });
      return () => [
        h(n.NeuImageCropper, {
          file: file.value,
          locale: mode.value === 'es' ? 'es' : 'en',
          aspectRatio: mode.value === 'wide' ? 2 : 1,
          onCropped: (b) => events.push(b),
          onCancelRequested: () => events.push('cancel'),
        }),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
