import { h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';
import { tabs } from './cases.ts';
export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const active = ref(1),
        closed = ref(false),
        mode = ref('');
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });
      const panels = (a, b) => [
        h(n.NeuTabPanel, { tabId: 1 }, () => a),
        h(n.NeuTabPanel, { tabId: '1' }, () => b),
      ];
      return () => [
        h(
          n.NeuPanel,
          {
            header: 'Panel',
            collapsible: true,
            initialCollapsed: true,
            expandLabel: 'Abrir',
            collapseLabel: 'Cerrar',
            onCollapsedChange: (e) => events.push(e),
          },
          () => 'Cuerpo',
        ),
        h(
          n.NeuFieldset,
          {
            legend: 'Grupo',
            collapsible: true,
            disabled: mode.value === 'off',
            collapsed: closed.value,
            onCollapsedChange: (e) => {
              closed.value = e;
              events.push(e);
            },
          },
          () => h('input', { 'aria-label': 'Campo' }),
        ),
        h(
          n.NeuTabs,
          {
            tabs,
            ariaLabel: 'Paneles',
            flush: mode.value === 'off',
            activeId: active.value,
            onActiveIdChange: (e) => {
              active.value = e;
              events.push(e);
            },
            dir: mode.value === 'rtl' ? 'rtl' : 'ltr',
          },
          () => panels('Uno', 'Dos'),
        ),
        h(
          n.NeuTabs,
          { tabs, initialActiveId: '1', onActiveIdChange: (e) => events.push(e) },
          {
            label: ({ tab, active }) => h('b', (active ? '*' : '') + tab.label),
            default: () => panels('A', 'B'),
          },
        ),
        h(
          n.NeuScrollArea,
          {
            ariaLabel: 'Texto',
            maxHeight: '70px',
            maxWidth: '320px',
            enhanced: mode.value !== 'off',
            mask: mode.value !== 'off',
            variant: 'always',
            step: 20,
            onScrollPositionChange: (e) => events.push(e),
          },
          () => h('div', { style: 'width:700px;height:300px' }, 'Inicio'),
        ),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
