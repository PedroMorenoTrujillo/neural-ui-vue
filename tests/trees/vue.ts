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
      const value = shallowRef(null),
        multi = shallowRef([]),
        expanded = shallowRef([]),
        picker = ref();
      return () => [
        h(
          n.NeuTreeSelect,
          {
            ref: picker,
            label: 'Category',
            clearable: true,
            nodes: mode.value === 'virtual' ? data.many : data.nodes,
            mode: mode.value === 'multi' ? 'multiple' : 'single',
            selectionStrategy: 'propagated',
            expandedKeys: expanded.value,
            value: mode.value === 'multi' ? multi.value : value.value,
            disabled: mode.value === 'off',
            readonly: mode.value === 'read',
            searchable: mode.value !== 'virtual',
            virtualizationOptions: mode.value === 'virtual' ? data.config : data.normal,
            'onUpdate:value': (v) => {
              events.push(['selected', v]);
              (mode.value === 'multi' ? multi : value).value = v;
            },
            onExpandedKeysChange: (v) => {
              events.push(['expanded', v]);
              expanded.value = v;
            },
            onNodeExpanded: (v) => events.push(['expand', v.value]),
            onNodeCollapsed: (v) => events.push(['collapse', v.value]),
            onRangeChange: (v) => events.push(['range', v]),
            onChildrenRequest: (v) => events.push(['request', v]),
            onFilter: (e) => events.push(['filter', e.query]),
            onOpened: () => events.push('open'),
            onClosed: () => events.push('close'),
            onTouch: () => events.push('touch'),
            onCleared: () => events.push('clear'),
          },
          mode.value === 'custom'
            ? {
                node: ({ $implicit, level }) => h('i', level + '/' + $implicit.label),
                header: () => h('b', 'Header'),
                footer: () => h('b', 'Footer'),
                selected: ({ $implicit }) => h('strong', $implicit.label),
                empty: () => h('p', 'Empty'),
              }
            : undefined,
        ),
        h('button', { onClick: () => picker.value.reset() }, 'Reset'),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
