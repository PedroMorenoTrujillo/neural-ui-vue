import { Fragment, h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';
import { data, enabledRows } from './cases.ts';
export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const mode = ref('');
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });
      const items = shallowRef<typeof data>(enabledRows.slice(0, 4)),
        source = shallowRef<typeof data>(enabledRows.slice(0, 4)),
        target = shallowRef<typeof data>(enabledRows.slice(4)),
        push = (e) => events.push(e),
        drop = ({ originalEvent, ...e }) => push({ ...e, event: originalEvent.type });
      if (typeof window !== "undefined") Object.assign(window, {disabledRows: () => {items.value=data.slice(0,4);source.value=data.slice(0,4);target.value=data.slice(4);}});
      return () =>
        mode.value === 'plain'
          ? h(Fragment, { key: 'plain' }, [
              h(n.NeuOrderList, { items: items.value }),
              h(n.NeuPickList, { key: 'plain', source: source.value, target: target.value }),
            ])
          : [
              mode.value.startsWith('pick')
                ? h(
                    n.NeuPickList,
                    {
                      source: source.value,
                      target: target.value,
                      dragDrop: mode.value === 'pick-drag',
                      filter: true,
                      moveAllScope: mode.value === 'pick-all' ? 'all' : 'filtered',
                      onItemsChange: (e) => {
                        events.push(e);
                        source.value = e.source;
                        target.value = e.target;
                      },
                      onSourceChange: push,
                      onTargetChange: push,
                      onSourceSelectionChange: push,
                      onTargetSelectionChange: push,
                      onSourceFilterChange: push,
                      onTargetFilterChange: push,
                      onItemDrop: drop,
                    },
                    {
                      item: ({ $implicit, location, selected }) =>
                        h('b', location + ' ' + $implicit.label + ' ' + selected),
                    },
                  )
                : h(
                    n.NeuOrderList,
                    {
                      items: items.value,
                      filter: true,
                      selectionKeys: mode.value === 'fixed' ? ['c'] : undefined,
                      dragDrop: mode.value === 'drag',
                      onOrderChange: (e) => {
                        items.value = e;
                        push(e);
                      },
                      onSelectionChange: push,
                      onFilterChange: push,
                      onItemDrop: drop,
                    },
                    {
                      item: ({ $implicit, index, selected }) =>
                        h('b', index + ' ' + $implicit.label + ' ' + selected),
                    },
                  ),
            ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
