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
      const expanded = shallowRef([]),
        check = shallowRef(data.check),
        value = shallowRef(data.base);
      return () => [
        h(
          n.NeuTree,
          {
            nodes: mode.value === 'virtual' ? data.rows : mode.value === 'empty' ? [] : data.nodes,
            hierarchy: data[mode.value]?.roots ? data[mode.value] : data.normal,
            searchable: true,
            expandedKeys: expanded.value,
            selection: mode.value === 'check' ? check.value : value.value,
            virtualization: mode.value === 'virtual' ? data.config : null,
            reorderable: mode.value === 'reorder',
            onExpandedKeysChange: (e) => {
              events.push(['expanded', e]);
              expanded.value = e.keys;
            },
            onSelectionChange: (e) => {
              events.push(['selection', e]);
              if (mode.value === 'check') {
                if (e.key !== '2') check.value = e.selection;
              } else value.value = e.selection;
            },
            onChildrenRequest: (e) => events.push(['request', e]),
            onNodeAction: (e) => events.push(['action', e]),
            onNodeMove: (e) => events.push(['move', e]),
          },
          mode.value === 'custom'
            ? { node: ({ $implicit, level }) => h('i', level + '/' + $implicit) }
            : undefined,
        ),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
