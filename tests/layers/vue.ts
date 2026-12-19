import { h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';

export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const mode = ref('');
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });
      const side = ref(false),
        sheet = ref(false),
        removed = ref(false),
        sb = ref();
      return () => [
        h('button', { id: 'start', onClick: () => (side.value = true) }, 'Sidebar'),
        h('button', { id: 'sheet', onClick: () => (sheet.value = true) }, 'Sheet'),
        h(
          n.NeuSidebar,
          {
            ref: sb,
            open: side.value,
            persistent: mode.value === 'persistent',
            hideHeader: mode.value === 'hidden',
            side: mode.value === 'right' ? 'right' : 'left',
            onCollapsedChange: (e) => events.push(e),
            onOpened: () => events.push('side-open'),
            onClosed: () => events.push('side-close'),
            onCloseRequested: (e) => {
              events.push(e.reason);
              side.value = false;
            },
          },
          {
            header: () => h('b', { 'neu-sidebar-header': '' }, 'Menu'),
            default: () => [
              h('button', { id: 'nested', onClick: () => (sheet.value = true) }, 'Nested'),
              h('button', { id: 'collapse', onClick: () => sb.value.toggleCollapsed() }, 'Toggle'),
            ],
            footer: () => h('a', { 'neu-sidebar-footer': '', href: '#end' }, 'End'),
          },
        ),
        h(
          n.NeuBottomSheet,
          {
            open: sheet.value,
            disableClose: mode.value === 'locked',
            title: mode.value === 'full' ? '' : 'Sheet',
            size: mode.value === 'full' ? 'full' : 'md',
            initialFocus:
              mode.value === 'custom' ? '#special' : mode.value === 'full' ? 'container' : 'first',
            onOpened: () => events.push('sheet-open'),
            onClosed: () => events.push('sheet-close'),
            onCloseRequested: (e) => {
              events.push(e.reason);
              sheet.value = false;
            },
          },
          () => [
            h('button', { disabled: true }, 'Hidden'),
            removed.value
              ? null
              : h('button', { id: 'special', onClick: () => (removed.value = true) }, 'Remove'),
            h('input', { 'aria-label': 'Name' }),
          ],
        ),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
