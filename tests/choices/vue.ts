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
      function log(label, event) {
        const { originalEvent, ...other } = event ?? {};
        events.push([
          label,
          event instanceof Event
            ? event.type
            : originalEvent
              ? { ...other, type: originalEvent.type }
              : (event ?? null),
        ]);
      }
      return () => [
        mode.value.startsWith('slot')
          ? h(
              n.NeuListbox,
              {
                groups: mode.value === 'slot' ? data.groups : [],
                groupConfig: data.config,
                filterConfig: data.filter,
                checkmark: true,
                lazy: mode.value === 'slot-load',
                loading: mode.value === 'slot-load',
                totalItems: 4,
                searchable: true,
                virtualScroll: mode.value === 'slot-load',
                'onUpdate:value': (v) => events.push(v),
              },
              {
                header: () => h('i', 'Start'),
                footer: () => h('i', 'End'),
                empty: () => h('b', 'Empty'),
                emptyFilter: () => h('b', 'Missing'),
                group: ({ label }) => h('b', label),
                item: ({ option, index, active }) => h('b', index + ' ' + option.label + ' ' + active),
                indicator: ({ selected }) => h('i', String(selected)),
                filter: ({ filter, reset }) => [
                  h('button', { onClick: () => filter('zz') }, 'Query'),
                  h('button', { onClick: () => reset() }, 'Reset'),
                ],
                loader: ({ logicalIndex }) => h('i', 'Loading ' + logicalIndex),
              },
            )
          : h('form', {}, [
              h(n.NeuListbox, {
                options: mode.value === 'virtual' ? data.large : data.small,
                label: 'People',
                name: 'users',
                mode: mode.value === 'single' ? 'single' : 'multiple',
                searchable: true,
                checkbox: mode.value !== 'single',
                invalid: mode.value === 'readonly',
                disabled: mode.value === 'disabled',
                readonly: mode.value === 'readonly',
                striped: true,
                virtualScroll: ['virtual', 'lazy'].includes(mode.value),
                virtualScrollViewportItems: 4,
                virtualScrollBuffer: 1,
                lazy: mode.value === 'lazy',
                totalItems: 100,
                scrollHeight: '200px',
                dragdrop: mode.value === 'drag',
                'onUpdate:value': (v) => events.push(v),
                onFocusEntered: (e) => log('focusEntered', e),
                onFocusLeft: (e) => log('focusLeft', e),
                onTouch: (e) => log('touch', e),
                onOptionActivated: (e) => log('optionActivated', e),
                onDataRequest: (e) => log('dataRequest', e),
                onFilterChange: (e) => log('filterChange', e),
                onRangeChange: (e) => log('rangeChange', e),
                onDrop: (e) => log('drop', e),
              }),
            ]),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
