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
      const control = ref(),
        value = ref([1]),
        single = () => mode.value === 'single' || mode.value === 'custom';
      const log = (k, v) => events.push([k, v]),
        save = (v) => {
          value.value = v;
          log('value', v);
        },
        reset = () => control.value.reset();
      return () => [
        h('form', [
          h(
            n.NeuSelect,
            {
              ref: control,
              name: 'cities',
              label: 'Ciudad',
              mode: single() ? 'single' : 'multiple',
              value: value.value,
              options:
                mode.value === 'empty' || mode.value === 'lazy' || mode.value === 'groups'
                  ? data.empty
                  : mode.value === 'virtual'
                    ? data.rows
                    : data.items,
              groups: mode.value === 'groups' ? data.groups : data.empty,
              groupConfig: data.groupConfig,
              selectionOptions: mode.value === 'limit' ? data.limit : data.choice,
              loading: mode.value === 'loading' || mode.value === 'lazy',
              virtualScroll: mode.value === 'virtual' || mode.value === 'lazy',
              virtualScrollVisibleItems: 3,
              virtualScrollBuffer: 1,
              lazy: mode.value === 'lazy',
              totalItems: 50,
              clearable: true,
              searchable: mode.value !== 'virtual',
              autofocusFilter: mode.value === 'groups',
              floatingLabel: mode.value === 'single',
              required: true,
              disabled: mode.value === 'disabled',
              readonly: mode.value === 'read',
              invalid: mode.value === 'error',
              errorMessage: mode.value === 'error' ? 'Invalid' : '',
              hint: 'Test',
              filterValue: mode.value === 'controlled' ? 'al' : null,
              open: mode.value === 'controlled' ? true : undefined,
              'onUpdate:value': (e) => save(e),
              onOpenChange: (e) => log('open', e),
              onOpened: (e) => log('opened', true),
              onClosed: (e) => log('closed', true),
              onFilterChange: (e) => log('search', e),
              onDataRequest: (e) => log('request', e),
              onOptionActivated: (e) => log('activate', [e.value, e.source]),
              onFocusEntered: (e) => log('focus', true),
              onFocusLeft: (e) => log('blur', true),
              onTouch: (e) => log('touch', true),
              onCleared: (e) => log('clear', e.source),
            },
            {
              ...(mode.value === 'custom' || mode.value === 'groups'
                ? {
                    item: ({ option, index, selected }) =>
                      h('b', index + ' ' + option.label + ' ' + selected),
                  }
                : {}),
              ...(mode.value === 'custom' || mode.value === 'groups'
                ? { selected: ({ options }) => h('i', options.length) }
                : {}),
              ...(mode.value === 'custom' || mode.value === 'groups'
                ? { group: ({ label }) => h('b', label) }
                : {}),
              ...(true ? { loader: ({ $implicit }) => h('i', $implicit) } : {}),
              ...(mode.value === 'custom'
                ? {
                    filter: ({ filter }) =>
                      h('button', { type: 'button', onClick: () => filter('al') }, 'Filter'),
                  }
                : {}),
              ...(mode.value === 'custom' || mode.value === 'groups'
                ? { dropdownIcon: ({ active }) => h('i', String(active)) }
                : {}),
              ...(mode.value === 'custom' || mode.value === 'groups'
                ? { clearIcon: () => h('i', 'ClearIcon') }
                : {}),
              ...(mode.value === 'custom' || mode.value === 'groups'
                ? { filterIcon: () => h('i', 'FilterIcon') }
                : {}),
              ...(true ? { loadingIcon: () => h('i', 'LoadingIcon') } : {}),
              ...(mode.value === 'custom' || mode.value === 'groups'
                ? { header: () => h('i', 'Header') }
                : {}),
              ...(mode.value === 'custom' || mode.value === 'groups'
                ? { footer: () => h('i', 'Footer') }
                : {}),
              ...(true ? { empty: () => h('i', 'Empty') } : {}),
              ...(mode.value === 'custom' || mode.value === 'groups'
                ? { emptyFilter: () => h('i', 'EmptyFilter') }
                : {}),
            },
          ),
          h('button', { type: 'button', onClick: reset }, 'Reset'),
        ]),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
