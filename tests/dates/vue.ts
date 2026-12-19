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
      const date = ref('2024-02-29');
      return () => [
        ['slot', 'custom-week'].includes(mode.value)
          ? h(
              n.NeuCalendar,
              {
                key: 'slots',
                events: data.events,
                selectedDate: date.value,
                view: mode.value === 'slot' ? 'month' : 'week',
                onEventClick: (e) => events.push(e),
              },
              { event: ({ $implicit, view }) => h('b', view + '-' + $implicit.title) },
            )
          : h(n.NeuCalendar, {
              view: mode.value === 'week' ? 'week' : 'month',
              events: data.events,
              selectedDate: mode.value === 'invalid' ? 'bad' : date.value,
              maxVisibleEvents: 2,
              firstDayOfWeek: mode.value === 'sun' ? 0 : 1,
              locale: mode.value === 'sun' ? 'es-ES' : 'en-US',
              labels: mode.value === 'sun' ? data.labels : {},
              showHeader: mode.value !== 'hidden',
              onSelectedDateChange: (d) => {
                events.push(d);
                if (mode.value !== 'blocked') date.value = d;
              },
              onEventClick: (e) => events.push(e),
            }),
      ];
    },
  }).use((app) => {
    if (typeof window === 'undefined')
      app
        .provide(n.NEURAL_NOW, () => new Date(2024, 1, 29, 12))
        .provide(n.NEURAL_TIME_ZONE, 'Europe/Madrid');
    else app.provide(n.NEURAL_INITIAL_TIME, JSON.parse(document.querySelector('main').dataset.clock));
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
