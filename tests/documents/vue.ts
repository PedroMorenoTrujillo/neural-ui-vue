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
      const views = ref([]),
        json = ref(data.doc),
        validate = (x) => (x['a/b~'] ? null : 'Missing key');
      return () => [
        h(n.NeuSavedViews, {
          value: data.view,
          views: views.value,
          'onUpdate:views': (e) => {
            views.value = e;
            events.push(e);
          },
          shareable: true,
          disabled: mode.value === 'off',
          onShared: (e) => events.push(['share', e]),
          onApplied: (e) => events.push(['apply', e]),
        }),
        h(n.NeuJsonEditor, {
          value: json.value,
          'onUpdate:value': (e) => {
            json.value = e;
            events.push(e);
          },
          rows: 3,
          readonly: mode.value === 'off',
          validate,
          onCommitted: (e) => events.push(['commit', e]),
        }),
        h(n.NeuCodeBlock, {
          code: json.value,
          language: 'json',
          wrap: mode.value === 'off',
          density: mode.value ? 'compact' : 'normal',
          lang: mode.value ? 'Text' : '',
          copyLabel: mode.value ? 'Save' : undefined,
        }),
      ];
    },
  }).provide(n.NEURAL_LOCALE, 'es');
}
if (typeof window !== 'undefined') fixture().mount('main');
