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
      const active = ref(0);
      return () => [
        h(
          n.NeuStepper,
          {
            steps: data,
            linear: mode.value === 'linear',
            activeStep: active.value,
            onStepChange: (i) => {
              events.push(i);
              active.value = i;
            },
          },
          () => h('strong', 'Paso ' + (active.value + 1)),
        ),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
