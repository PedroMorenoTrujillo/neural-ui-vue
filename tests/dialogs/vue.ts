import { h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';

export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const mode = ref('');
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });
      const first = ref(),
        show = ref(false),
        nested = ref(false);
      return () => [
        h('button', { id: 'dialog-open', onClick: () => (show.value = true) }, 'Dialog'),
        h(
          n.NeuDialog,
          {
            ref: first,
            open: show.value,
            title: 'Document',
            size: mode.value === 'small' ? 'sm' : 'md',
            draggable: true,
            resizable: true,
            maximizable: true,
            maximized: mode.value === 'owned' ? false : undefined,
            disableClose: mode.value === 'locked',
            layout: mode.value === 'viewport' ? 'viewport' : 'auto',
            onMaximizedChange: (b) => events.push(b),
            onOpened: () => events.push('open'),
            onClosed: () => events.push('closed'),
            onCloseRequested: (e) => {
              events.push(e.reason);
              show.value = false;
            },
          },
          {
            default: () => [
              h('input', { 'aria-label': 'Draft' }),
              h('button', { id: 'open-nested', onClick: () => (nested.value = true) }, 'Nested'),
            ],
            footer: () =>
              h('footer', { 'neu-dialog-footer': '' }, [
                h('button', { id: 'apply', onClick: () => first.value.close() }, 'Done'),
              ]),
          },
        ),
        h(
          n.NeuDialog,
          {
            open: nested.value,
            title: 'Child',
            onCloseRequested: (e) => {
              events.push('nested-' + e.reason);
              nested.value = false;
            },
          },
          () => h('p', 'Body'),
        ),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
