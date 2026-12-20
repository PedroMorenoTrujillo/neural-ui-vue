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
      const list = ref(),
        key = (x) => x,
        selection = ref([]);
      if (typeof window !== 'undefined') Object.assign(window, { jump: (t) => list.value.scrollTo(t) });
      return () => [
        h(n.NeuToggleButtonGroup, {
          options: mode.value === 'long-labels'
            ? ['Día', 'Semana', 'Mes', 'No disponible'].map((label, value) => ({label, value, disabled:value===3}))
            : data.options,
          value: selection.value,
          mode: 'multiple',
          disabled: mode.value === 'off',
          readonly: mode.value === 'lock',
          'onUpdate:value': (e) => {
            selection.value = e;
            events.push(e);
          },
          onOptionActivated: (e) => events.push([e.source, e.value, e.originalEvent.type]),
          onTouch: () => events.push('touch'),
        }),
        h(
          n.NeuToggleButtonGroup,
          { options: data.options, size: 'sm', 'onUpdate:value': (e) => events.push(e) },
          { item: ({ option, selected }) => h('b', option.label + ' ' + selected) },
        ),
        h(
          n.NeuCarousel,
          {
            items: mode.value === 'empty' ? [] : data.items,
            circular: mode.value === 'loop',
            autoplayInterval: mode.value === 'auto' ? 120000 : 0,
            orientation: mode.value === 'vertical' ? 'vertical' : 'horizontal',
            verticalViewPortHeight: '70px',
            responsiveOptions: data.points,
            numVisible: 3,
            page: mode.value === 'fixed' ? 1 : null,
            onPageChange: (e) => events.push(e),
          },
          {
            header: () => h('b', 'Slides'),
            footer: () => h('b', 'End'),
            item: ({ item, index }) => h('i', index + ' ' + item),
          },
        ),
        h(
          n.NeuVirtualList,
          {
            ref: list,
            items: mode.value === 'empty' ? [] : data.rows,
            itemKey: key,
            visibleRows: 4,
            itemSize: 24,
            variableHeight: mode.value === 'variable',
            onRangeChange: (e) => events.push(e),
          },
          {
            item: ({ item, index }) =>
              h(
                'div',
                { style: { height: (mode.value === 'variable' && index % 2 ? 40 : 24) + 'px' } },
                index + ' ' + item,
              ),
          },
        ),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
