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
      const query = shallowRef(data.query);
      const editState = shallowRef({ kind: 'none' });
      const expandedKeys = shallowRef([]);
      const selection = shallowRef({ kind: 'keys', keys: [] });
      const tree = ref();
      if (typeof window !== 'undefined') window.tree = () => tree.value;
      if (typeof window !== 'undefined') window.page = () => (query.value = { ...query.value, page: 1 });
      return () => [
        h(n.NeuTreeTable, {
          ref: tree,
          ...data.resolve(mode.value),
          query: query.value,
          editState: editState.value,
          expandedKeys: expandedKeys.value,
          selection: selection.value,
          onQueryChange: (e) => {
            events.push(e);
            query.value = e;
          },
          onExpandedKeysChange: (e) => {
            events.push(e);
            expandedKeys.value = e.next;
          },
          onSelectionChange: (e) => {
            events.push(e);
            selection.value = e.next;
          },
          onRowAction: (e) => events.push(e),
          onEditStateChange: (e) => {
            events.push(e);
            editState.value = e.next;
          },
          onEditCommit: (e) => events.push(e),
          onEditCancel: (e) => events.push(e),
          onDataRequest: (e) => events.push(e),
          onRangeChange: (e) => events.push(e),
          onFeatureError: (e) => events.push(e.code),
          onExportRequest: (e) => events.push(e),
        }),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
