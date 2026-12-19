import { withDirectives, h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';

export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const mode = ref('');
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });

      return () => [
        withDirectives(h('span', { style: 'display:inline-block;margin:180px 250px' }, 'Texto'), [
          [
            n.vNeuTooltip,
            {
              text:
                mode.value === 'empty'
                  ? ''
                  : mode.value === 'edge'
                    ? 'Copiar el enlace a esta página'
                    : 'Ayuda',
              position: mode.value === 'edge' ? 'top' : mode.value || 'top',
              disabled: mode.value === 'disabled',
            },
          ],
        ]),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
