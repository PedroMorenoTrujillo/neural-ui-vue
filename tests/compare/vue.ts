import { h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';

export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const mode = ref(''),
        value = ref(),
        filters = ref([
          { key: 'a', label: 'A' },
          { key: 'b', label: 'B' },
        ]),
        filterBar = ref();
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });
      function change(e, end) {
        events.push([end, e.value, e.originalEvent.type]);
        if (!end) value.value = e.value;
      }
      function filter(next) {
        events.push(next);
        filters.value = filters.value.map((r) => ({ ...r, active: next.some((f) => r.key === f.key) }));
      }
      return () => [
        h(
          n.NeuCompare,
          {
            style: 'width:400px;height:180px',
            dir: mode.value === 'rtl' ? 'rtl' : 'ltr',
            value: value.value,
            defaultValue: 40,
            step: 5,
            min: 10,
            max: 90,
            orientation: mode.value === 'vertical' ? 'vertical' : 'horizontal',
            slideOnHover: mode.value === 'hover',
            disabled: mode.value === 'disabled',
            onValueChange: (e) => change(e, false),
            onValueChangeEnd: (e) => change(e, true),
          },
          () => [
            h(n.NeuCompareItem, null, () => h('div', { style: 'background:navy' }, 'A')),
            h(n.NeuCompareItem, { position: 'after' }, () =>
              h('div', { style: 'background:orange' }, 'B'),
            ),
            h(n.NeuCompareIndicator),
            h(n.NeuCompareHandle, { ariaLabel: 'Comparar' }, () => h('i', '+')),
          ],
        ),
        h(n.NeuFilterBar, {
          ref: filterBar,
          filters: filters.value,
          multi: mode.value !== 'single',
          clearable: mode.value !== 'single',
          ariaLabel: 'Filtrar',
          clearLabel: 'Borrar',
          onFilterChange: filter,
        }),
        h('button', { type: 'button', onClick: () => filterBar.value.setActive(['b']) }, 'Elegir'),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
