import { createSSRApp, h, ref, shallowRef } from 'vue';
import { NeuSelect, NeuTable } from '../dist/neural.js';
import * as cases from './cases.ts';

export function fixture() {
  return createSSRApp({
    setup() {
      const value = ref([1]);
      const select = ref();
      const selection = shallowRef(cases.selection);
      const editing = ref(false);
      const options = shallowRef(cases.editing);
      const rows = shallowRef(cases.rows);
      const editState = shallowRef({ kind: 'none' });
      const dataMode = ref('client');
      const query = shallowRef(cases.query);
      const events: unknown[] = [];
      if (typeof window !== 'undefined')
        Object.assign(window, {
          events,
          edit: (enabled = true, activation = 'click') => {
            options.value = { ...cases.editing, activation };
            editing.value = enabled;
            rows.value = cases.rows;
          },
          remote: () => {
            dataMode.value = 'remote';
            query.value = cases.query;
          },
          page: (page: number) => (query.value = { ...query.value, page }),
          search: (search: string) =>
            (query.value = {
              ...query.value,
              filters: { kind: 'condition', field: 'city', rule: 'contains', value: search },
            }),
        });
      return () => [
        h(
          'form',
          h(NeuSelect, {
            ref: select,
            mode: 'multiple',
            name: 'city',
            label: 'Ciudad',
            options: cases.options,
            value: value.value,
            'onUpdate:value': (next) => (value.value = next),
            onOptionActivated: (e) => events.push([e.value, e.source]),
          }),
        ),
        h('button', { type: 'button', onClick: () => select.value.reset() }, 'Reset'),
        h(NeuTable, {
          dataMode: dataMode.value,
          onDataRequest: (e) => events.push(e),
          data: rows.value,
          rowKey: cases.rowKey,
          columns: editing.value ? cases.editableColumns : cases.columns,
          editingOptions: editing.value ? options.value : undefined,
          editState: editState.value,
          onEditStateChange: (e) => {
            events.push(e);
            editState.value = e.next;
          },
          onEditCommit: (e) => {
            events.push(e);
            rows.value = cases.apply(rows.value, e);
          },
          onEditCancel: (e) => events.push(e),
          filterOptions: cases.filterOptions,
          query: query.value,
          onQueryChange: (q) => {
            events.push(q);
            query.value = q;
          },
          selectionOptions: cases.selectionOptions,
          selection: selection.value,
          onSelectionChange: (e) => {
            events.push(e);
            selection.value = e.next;
          },
        }),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
