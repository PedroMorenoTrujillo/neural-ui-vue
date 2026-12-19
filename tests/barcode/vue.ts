import { h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';

export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const mode = ref('');
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });

      return () => [
        mode.value !== 'off'
          ? h(n.NeuBarcodeScanner, {
              allowImage: mode.value !== 'camera',
              onScanError: (e) => events.push(e),
              onScanned: (e) => events.push(e),
            })
          : null,
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
