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
      const edit = shallowRef({ kind: 'none' });
      return () => [
        h(
          n.NeuTable,
          {
            rowOptions: data.rowOptions,
            data: mode.value === 'empty' ? [] : data.rows,
            metadata: data.metadata(mode.value),
            columns: data.columns,
            rowKey: data.key,
            editingOptions: data.editing,
            editState: edit.value,
            onEditStateChange: (e) => {
              events.push(e);
              edit.value = e.next;
            },
            onEditCancel: (e) => events.push(e),
            onEditCommit: (e) => events.push(e),
          },
          {
            'header-zone': ({ column: c, sort }) => h('b', c.header + ' ' + sort.length),
            'cell-city': ({ $implicit: r, key, index, disabled }) =>
              h('i', [key, index, r.city, disabled].join(' ')),
            'footer-city': ({ column: c }) => h('span', c.header),
            summary: () => h('em', 'Total'),
            empty: () => h('b', 'None'),
            loading: ({ loading }) => h('b', 'Wait ' + loading),
            error: ({ error, retry }) => h('button', { onClick: () => retry() }, error),
            ...(mode.value === 'custom'
              ? {
                  'editor-city': ({ valueSignal: s, setValue, commit, cancel }) => [
                    h('button', { class: 'update', onClick: () => setValue('Leon') }, s.value),
                    h('button', { class: 'ok', onClick: () => commit() }, 'Done'),
                    h('button', { class: 'abort', onClick: () => cancel() }, 'Abort'),
                  ],
                }
              : {}),
          },
        ),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
