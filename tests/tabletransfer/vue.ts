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
      const grid = ref();
      if (typeof window !== 'undefined')
        window.output = (format, scope) => data.output(grid.value, format, scope);
      return () => [
        h(n.NeuTable, {
          ref: grid,
          rowKey: data.key,
          columns: data.columns,
          data: mode.value === 'refresh' ? data.copy : data.rows,
          dataMode: mode.value === 'remote' ? 'remote' : 'client',
          query: data.query,
          editingOptions: data.editing,
          paginationOptions: data.pages,
          selection: data.selection,
          onPasteResult: (r) => events.push(r),
          onExportRequest: (r) => events.push(r),
          onFeatureError: (r) => events.push(r),
        }),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
