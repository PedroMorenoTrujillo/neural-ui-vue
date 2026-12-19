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
      const picker = ref(),
        value = shallowRef(null);
      return () => [
        h(
          n.NeuAutocomplete,
          {
            ref: picker,
            label: 'City',
            name: 'city',
            dropdown: true,
            delay: mode.value === 'delay' ? 80 : 0,
            options: mode.value === 'virtual' ? data.many : data.options,
            suggestions: ['remote', 'lazy'].includes(mode.value)
              ? data.empty
              : ['response', 'lazyResponse'].includes(mode.value)
                ? data.options
                : null,
            groups: mode.value === 'group' ? data.groups : data.empty,
            virtualScroll: mode.value === 'virtual' || mode.value.startsWith('lazy'),
            lazy: mode.value.startsWith('lazy'),
            totalItems: mode.value.startsWith('lazy') ? 100 : 0,
            value: value.value,
            mode: mode.value === 'free' ? 'free-text' : 'strict',
            readonly: mode.value === 'read',
            disabled: mode.value === 'disabled',
            loading: ['loading', 'lazyResponse'].includes(mode.value),
            floatingLabel: mode.value === 'plain',
            errorMessage: mode.value === 'error' ? 'Invalid' : '',
            'onUpdate:value': (v) => {
              events.push(['value', v]);
              value.value = v;
            },
            onQueryChange: (q) => events.push(['query', q]),
            onOptionActivated: (e) => events.push(['selected', e.value, e.source]),
            onCleared: (e) => events.push(['clear', e.reason]),
            onDropdownClick: (e) => events.push(['dropdown', e.query]),
            onTouch: () => events.push('touch'),
            onOpened: () => events.push('open'),
            onClosed: () => events.push('close'),
            onSuggestionsRequest: (e) => events.push(['request', e]),
            onFocusEntered: () => events.push('focus'),
            onFocusLeft: () => events.push('blur'),
          },
          ['group', 'loading', 'lazy', 'lazyResponse'].includes(mode.value)
            ? {
                item: ({ $implicit, logicalIndex }) => h('b', logicalIndex + '/' + $implicit.label),
                group: ({ label }) => h('strong', label),
                loader: ({ $implicit }) => h('em', String($implicit)),
                header: () => h('b', 'Header'),
                footer: () => h('b', 'Footer'),
                empty: () => h('i', 'Empty'),
                clearIcon: () => h('i', 'X'),
                loadingIcon: () => h('i', '...'),
                dropdownIcon: () => h('i', '+'),
              }
            : undefined,
        ),
        h('button', 'Outside'),
        h('button', { onClick: () => picker.value.reset() }, 'Reset'),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
