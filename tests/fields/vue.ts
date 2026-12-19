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
      const level = shallowRef(10);
      const note = shallowRef('');
      const phone = shallowRef(null);
      if (typeof window !== 'undefined')
        Object.assign(window, { range: () => (level.value = [20, 75]) });
      return () => [
        h('form', [
          h(n.NeuSlider, {
            label: 'Nivel',
            name: 'level',
            unit: '%',
            step: 5,
            showTicks: true,
            minStepsBetweenThumbs: 2,
            orientation: mode.value === 'vertical' ? 'vertical' : 'horizontal',
            disabled: mode.value === 'off',
            readonly: mode.value === 'read',
            invalid: mode.value === 'err',
            value: level.value,
            'onUpdate:value': (e) => {
              level.value = e;
              events.push(e);
            },
            onTouch: (e) => events.push(['touch', e]),
          }),
          h(n.NeuMention, {
            label: 'Nota',
            suggestions: data.people,
            disabled: mode.value === 'off',
            readonly: mode.value === 'read',
            invalid: mode.value === 'err',
            value: note.value,
            'onUpdate:value': (e) => {
              note.value = e;
              events.push(e);
            },
            onTouch: (e) => events.push(['touch', e]),
            onQueryChange: (e) => events.push(['queryChange', e]),
            onSuggestionSelected: (e) => events.push(['suggestionSelected', e]),
          }),
          h(n.NeuPhoneInput, {
            name: 'phone',
            defaultRegion: 'ES',
            required: true,
            errorMessage: 'Incorrecto',
            hidden: mode.value === 'hidden',
            disabled: mode.value === 'off',
            readonly: mode.value === 'read',
            invalid: mode.value === 'err',
            value: phone.value,
            'onUpdate:value': (e) => {
              phone.value = e;
              events.push(e);
            },
            onTouch: (e) => events.push(['touch', e]),
          }),
        ]),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
