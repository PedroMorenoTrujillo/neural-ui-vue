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

      return () => [
        h(n.NeuPdfViewer, {
          source: mode.value === 'blob' ? data.blob : mode.value === 'broken' ? data.broken : data.bytes,
          workerSrc:
            mode.value === 'blocked' || !mode.value
              ? 'https://example.invalid/worker.mjs'
              : '/worker.mjs',
          filename: 'fixture.pdf',
          onPageChange: (i) => events.push(i),
          onLoadError: (e) => events.push(e),
        }),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
