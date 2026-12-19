import { Fragment, h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';
import { data } from './cases.ts';
export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const mode = ref('');
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });
      const svc = n.useNeuConfirmPopup();
      const ask = () =>
        svc.confirm({ message: 'Remove?', title: 'Confirm' }).then((v) => events.push(v));
      if (typeof window !== 'undefined') Object.assign(window, { ask });
      return () => [
        h('button', { id: 'ask', onClick: ask }, 'Ask'),
        h(Fragment, null, [
          !['transfer', 'unmount'].includes(mode.value)
            ? h(n.NeuConfirmPopup, {
                key: 'first',
                open: mode.value === 'controlled',
                title: 'Alert',
                message: 'Question',
                onAccepted: () => events.push('ok'),
                onRejected: () => events.push('no'),
              })
            : null,
        ]),
        h(Fragment, null, [mode.value === 'unmount' ? null : h(n.NeuConfirmPopup, { key: 'second' })]),
        mode.value === 'slot'
          ? h(
              n.NeuSplitButton,
              { key: 'custom', actions: data, label: 'More' },
              { item: ({ item }) => h('b', item.label) },
            )
          : h(n.NeuSplitButton, {
              key: 'normal',
              actions: data,
              label: 'Save',
              loading: mode.value === 'busy',
              disabled: mode.value === 'disabled',
              onPrimaryClick: () => events.push('primary'),
              onActionClick: (i) => events.push(i.id),
              onOpened: () => events.push('open'),
              onClosed: () => events.push('close'),
            }),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
