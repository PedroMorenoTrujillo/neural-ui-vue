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
      const tags = ref(),
        items = shallowRef([]);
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
        mode.value === 'group'
          ? h(
              n.NeuInputTags,
              {
                groups: data.groups,
                optionLabel: 'name',
                optionValue: 'id',
                optionDisabled: 'off',
                completeOnFocus: true,
                typeahead: true,
                delay: 0,
                label: 'City',
                'onUpdate:value': (v) => events.push(v),
              },
              {
                header: () => h('b', 'Header'),
                footer: () => h('b', 'Footer'),
                group: ({ group }) => h('b', group.label),
                option: ({ option, index, value }) => h('i', index + ' ' + option.name + ' ' + value),
                item: ({ option, index, value, onRemove }) =>
                  h(
                    'button',
                    { class: 'remove', onClick: (e) => onRemove(e, index) },
                    value + ' ' + option.name,
                  ),
              },
            )
          : h('form', {}, [
              h(
                n.NeuInputTags,
                {
                  ref: tags,
                  label: 'Tags',
                  hint: 'Pick or write',
                  name: 'tags',
                  required: true,
                  typeahead: true,
                  options: data.options,
                  delay: 10,
                  maxItems: 3,
                  autoOptionFocus: mode.value === 'auto',
                  commitOnBlur: true,
                  value: items.value,
                  'onUpdate:value': (v) => {
                    items.value = v;
                    events.push(v);
                  },
                  disabled: mode.value === 'disabled',
                  readonly: mode.value === 'read',
                  invalid: mode.value === 'error',
                  loading: mode.value === 'load',
                  onSuggestionsRequest: (e) => log('suggestionsRequest', e),
                  onOptionActivated: (e) => log('optionActivated', e),
                  onPasteResult: (e) => log('pasteResult', e),
                  onItemRemoved: (e) => log('itemRemoved', e),
                  onItemReordered: (e) => log('itemReordered', e),
                  onCleared: (e) => log('cleared', e),
                  onOpened: (e) => log('opened', e),
                  onClosed: (e) => log('closed', e),
                  onFocusEntered: (e) => log('focusEntered', e),
                  onFocusLeft: (e) => log('focusLeft', e),
                  onTouch: (e) => log('touch', e),
                },
                { removeIcon: () => h('i', 'remove') },
              ),
              ...['Clear', 'Reset', 'Reorder', 'Retry'].map((l) =>
                h(
                  'button',
                  {
                    type: 'button',
                    onClick: () => {
                      if (l === 'Reorder') tags.value.reorder(0, 1);
                      else if (l === 'Retry') tags.value.retrySuggestions();
                      else tags.value[l.toLowerCase()]();
                    },
                  },
                  l,
                ),
              ),
            ]),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
