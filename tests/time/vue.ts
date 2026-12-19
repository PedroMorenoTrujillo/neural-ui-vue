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
      const item = ref(null),
        slot = ref(null);
      return () => [
        h(n.NeuTimeline, {
          items: data.items,
          reverse: !!mode.value,
          align: mode.value || 'left',
          density: mode.value ? 'compact' : 'normal',
          ariaLabel: 'Activity',
        }),
        h(
          n.NeuTimeline,
          { items: data.items },
          {
            item: ({ item, index }) => h('b', index + ' ' + item.title),
            marker: ({ item }) => h('i', item.id),
          },
        ),
        h(n.NeuTimelineGrid, {
          ...{ rows: data.rows, columns: data.columns },
          stickyLabels: !mode.value,
          density: mode.value ? 'relaxed' : 'normal',
          selectedItemId: item.value,
          selectedSlot: slot.value,
          onItemClick: (e) => {
            item.value = e.id;
            events.push(e);
          },
          onSlotClick: (e) => {
            slot.value = e;
            events.push(e);
          },
        }),
        h('div', { id: 'box', style: 'overflow:auto;height:60px;position:relative' }, [
          h('div', { style: 'height:300px' }, 'Scroll'),
          h(
            n.NeuScrollTop,
            { target: 'parent', threshold: 20, behavior: 'auto' },
            mode.value ? { icon: () => h('b', 'Up') } : {},
          ),
        ]),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
