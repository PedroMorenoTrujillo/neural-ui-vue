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
      const conf = n.useNeuConfirmDialog(),
        dialog = n.useNeuDialog();
      const Custom = {
        setup() {
          const ref = n.useNeuDialogRef();
          return () =>
            h('test-dialog', [
              h('h2', ref.data.title),
              h('button', { id: 'done', onClick: () => ref.close('ok') }, ref.data.data),
            ]);
        },
      };
      function launch() {
        const ref = dialog.open(Custom, {
          title: 'Example',
          data: 'Hello',
          size: 'lg',
          layout: 'viewport',
          disableClose: mode.value === 'locked',
        });
        ref.closed.then((r) => events.push(r));
      }
      return () => [
        h(
          'button',
          {
            id: 'confirm',
            onClick: () =>
              conf.confirm(mode.value === 'simple' ? data.basic : data.full).then((r) => events.push(r)),
          },
          'Confirm',
        ),
        h('button', { id: 'dialog', onClick: launch }, 'Open'),
        mode.value === 'host' ? h(n.NeuDialog) : null,
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
