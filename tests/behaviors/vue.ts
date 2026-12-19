import { withDirectives, h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';

export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const mode = ref('');
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });
      const pattern = /^[abc]*$/gy;
      if (typeof window !== 'undefined')
        window.validate = () =>
          events.push(
            n
              .keyFilterFor(document.querySelector('input'))
              .validate({ value: document.querySelector('input').value }),
          );
      return () => [
        withDirectives(h('input', { 'aria-label': 'Code' }), [
          [
            n.vNeuKeyFilter,
            {
              pattern: mode.value === 'hex' ? 'hex' : mode.value === 'custom' ? pattern : 'int',
              validateOnly: mode.value === 'validate',
            },
          ],
        ]),
        withDirectives(h('button', 'Copy'), [
          [n.vNeuCopyText, { text: mode.value, result: (r) => events.push(r) }],
        ]),
        withDirectives(h('button', 'Action'), [
          [n.vNeuRipple, { duration: 400, disabled: mode.value === 'disabled' }],
        ]),
        withDirectives(h('section', [h('button', 'Test')]), [
          [n.vNeuBlockUI, mode.value === 'disabled'],
        ]),
        withDirectives(h('div', 'Watch'), [
          [
            n.vNeuAnimateOnScroll,
            {
              enabled: mode.value !== 'disabled',
              once: mode.value === 'once',
              enterClass: 'seen here',
              leaveClass: 'gone',
            },
          ],
        ]),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
