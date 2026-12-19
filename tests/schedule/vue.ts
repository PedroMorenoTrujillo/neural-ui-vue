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
      const date = ref('2024-03-31'),
        view = ref('week');
      return () => [
        mode.value === 'custom'
          ? h(
              n.NeuScheduler,
              {
                key: 'slots',
                date: date.value,
                events: data.items,
                view: view.value,
                timeZone: 'Europe/Madrid',
              },
              {
                item: ({ $implicit: i }) => h('button', { onClick: i.edit }, i.event.title + ' custom'),
              },
            )
          : h(n.NeuScheduler, {
              date: date.value,
              events: data.items,
              series: data.series,
              view: view.value,
              readonly: mode.value === 'locked',
              timeZone: mode.value === 'invalid' ? 'unknown' : 'Europe/Madrid',
              onViewChange: (v) => {
                view.value = v;
                events.push(v);
              },
              onDateChange: (d) => {
                date.value = d;
                events.push(d);
              },
              onEventChange: (e) => events.push(e),
              onSeriesChange: (s) => events.push(s),
            }),
      ];
    },
  }).provide(n.NEURAL_NOW, () => new Date(2024, 1, 14, 12));
}
if (typeof window !== 'undefined')
  fixture()
    .provide(n.NEURAL_INITIAL_FORMATS, JSON.parse(document.querySelector('main').dataset.formats))
    .mount('main');
