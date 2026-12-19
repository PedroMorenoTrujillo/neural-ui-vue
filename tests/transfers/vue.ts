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
      const record = (t) => (e) => data(events, t, e);
      const bind = (tag, attrs, children, directive, value) =>
        withDirectives(h(tag, attrs, children), [[directive, value]]);
      return () => [
        bind(
          'section',
          { neuDragDropGroup: '', style: 'display:flex' },
          [
            bind(
              'div',
              {
                style: {
                  width: '160px',
                  height: '120px',
                  display: mode.value === 'horizontal' ? 'flex' : undefined,
                },
              },
              [
                bind(
                  'div',
                  null,
                  [
                    bind('span', { neuDragHandle: '' }, 'Move', n.vNeuDragHandle, {
                      disabled: mode.value === 'locked',
                    }),
                  ],
                  n.vNeuDraggable,
                  {
                    data: 'one',
                    scope: ['x', 'y'],
                    effect: 'copy',
                    pointerEnabled: mode.value !== 'keyboard',
                    ariaLabel: 'Move',
                    dragStart: record('start'),
                    dragMove: record('move'),
                    dragEnd: record('end'),
                  },
                ),
                bind('div', null, 'Other', n.vNeuDraggable, {
                  data: 'two',
                  role: 'presentation',
                  disabled: mode.value === 'disabled',
                }),
              ],
              n.vNeuDropZone,
              {
                data: 'left',
                orientation: mode.value === 'horizontal' ? 'horizontal' : 'vertical',
                sortingDisabled: mode.value === 'unsorted',
                scope: 'x',
                role: 'group',
                ariaLabel: 'Source',
                dragLeave: record('leave'),
                drop: record('source'),
              },
            ),
            bind('div', { style: 'width:160px;height:120px' }, 'Destination', n.vNeuDropZone, {
              data: 'right',
              scope: mode.value === 'wrong' ? 'other' : 'y',
              accept: mode.value === 'reject' ? () => false : null,
              ariaLabel: 'Destination',
              dragEnter: record('enter'),
              drop: record('target'),
            }),
          ],
          n.vNeuDragDropGroup,
          { disabled: mode.value === 'off' },
        ),
        bind('div', null, 'Free', n.vNeuDraggable, {
          data: 'free',
          ariaLabel: 'Free',
          dragStart: record('free-start'),
          dragMove: record('free-move'),
          dragEnd: record('free-end'),
        }),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
