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
      const view = ref('list'),
        service = n.useNeuToast();
      const send = (kind: string) => {
        switch (kind) {
          case 'stack':
            service.setPosition('bottom-left');
            events.push(
              service.success('Ok', { duration: 0, title: 'Done' }),
              service.warning('Check', { duration: 0 }),
              service.error('Failed', {
                action: {
                  label: 'Retry',
                  onAction: () => {
                    events.push('action');
                  },
                },
              }),
            );
            break;
          case 'timer': {
            const id = service.info('Timer', { duration: 350 });
            service.pause(id);
            events.push(id);
            break;
          }
          case 'resume':
            service.resume(events.at(-1));
            break;
          case 'clear':
            service.clear();
            break;
        }
      };
      if (typeof window !== 'undefined') Object.assign(window, { notify: send });
      return () => [
        h(
          n.NeuDataView,
          {
            items: data.items,
            mode: view.value,
            sortOptions: data.sort,
            searchFields: data.fields,
            pageSize: 2,
            loading: mode.value === 'loading',
            total: mode.value === 'remote' ? 33 : undefined,
            currentPage: mode.value === 'remote' ? 3 : undefined,
            onModeChange: (e) => {
              view.value = e;
              events.push(e);
            },
            onSortChange: (e) => events.push(e),
            onPageChange: (e) => events.push(e),
            onSearchChange: (e) => events.push(e),
          },
          {
            header: () => h('b', 'Items'),
            item: ({ item, index }) => h('i', index + ' ' + item.name),
            footer: () => h('b', 'End'),
          },
        ),
        h('button', { id: 'show', type: 'button', onClick: () => send('stack') }, 'Show'),
        h(n.NeuToastContainer),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
