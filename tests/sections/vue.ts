import { withDirectives, h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';
import { data } from './cases.ts';
export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const mode = ref('');
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });
      const active = ref(null),
        root = ref(null),
        change = (v) => {
          active.value = v;
        };
      return () => [
        withDirectives(h('nav', {}, active.value ?? ''), [
          [
            n.vNeuSectionNav,
            {
              ids: data,
              sectionScrollRoot: root.value,
              sectionOffset: mode.value === 'offset' ? 45 : 0,
              onChange: change,
            },
          ],
        ]),
        h(
          'div',
          { ref: root, style: 'height:100px;overflow:auto' },
          ['a', 'b', 'c'].map((id, i) =>
            h('section', { id, style: 'height:' + [120, 100, 20][i] + 'px' }, id.toUpperCase()),
          ),
        ),
        h('div', { id: 'outside' }, 'Outside'),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
