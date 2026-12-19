import type { ComponentPublicInstance, ObjectDirective, Slot } from 'vue';
import { overlayContext } from '../internal/directive-overlay';
import ContextOverlay from './ContextOverlay.vue';
import type { NeuContextMenuItem, NeuContextMenuItemContext } from './types';
export type * from './types';
export interface NeuContextMenuOptions {
  items: NeuContextMenuItem[];
  disabled?: boolean;
  item?: Slot<NeuContextMenuItemContext>;
  menuOpened?: () => void;
  menuClosed?: () => void;
  menuItemClick?: (item: NeuContextMenuItem) => void;
}
type Binding = NeuContextMenuOptions | NeuContextMenuItem[];
const resolve = (b: Binding) => (Array.isArray(b) ? { items: b } : b);
const menus = new WeakMap<HTMLElement, ReturnType<typeof createMenu>>();
function createMenu(
  host: HTMLElement,
  instance: ComponentPublicInstance,
  config: NeuContextMenuOptions,
) {
  const context = overlayContext(instance);
  const events = new AbortController();
  const signal = events.signal;
  let detach: (() => void) | undefined;
  function close() {
    const dispose = detach;
    detach = undefined;
    dispose?.();
  }
  function dismiss(reason: 'outside-pointer' | 'escape', originalEvent: Event | null) {
    if (detach && context.allow({ source: 'context-menu', reason, originalEvent })) close();
  }
  function openAt(x: number, y: number, origin: HTMLElement | null = host, onClose?: () => void) {
    if (config.disabled) return;
    close();
    const release = context.mount(
      ContextOverlay,
      {
        x,
        y,
        items: config.items,
        onSelect: (item: NeuContextMenuItem) => {
          config.menuItemClick?.(item);
          close();
        },
        onEscape: () => dismiss('escape', null),
        onOutside: (e: MouseEvent) => dismiss('outside-pointer', e),
      },
      config.item,
    );
    detach = () => {
      release();
      config.menuClosed?.();
      onClose?.();
      const target = origin ?? host;
      if (target.isConnected) target.focus({ preventScroll: true });
    };
    config.menuOpened?.();
  }
  host.addEventListener(
    'contextmenu',
    (e) => {
      e.preventDefault();
      openAt(e.clientX, e.clientY);
    },
    { signal },
  );
  host.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
        e.preventDefault();
        const rect = host.getBoundingClientRect();
        openAt(rect.left + 8, rect.top + 8);
      }
    },
    { signal },
  );
  return {
    openAt,
    close,
    update(value: NeuContextMenuOptions) {
      config = value;
    },
    dispose() {
      events.abort();
      close();
    },
  };
}
export const contextMenuFor = (host: HTMLElement) => menus.get(host);
export const vNeuContextMenu: ObjectDirective<HTMLElement, Binding> = {
  getSSRProps: () => ({ tabindex: 0, 'aria-haspopup': 'menu' }),
  beforeMount(el) {
    el.tabIndex = 0;
    el.setAttribute('aria-haspopup', 'menu');
  },
  mounted(el, b) {
    menus.set(el, createMenu(el, b.instance as ComponentPublicInstance, resolve(b.value)));
  },
  updated(el, b) {
    menus.get(el)?.update(resolve(b.value));
  },
  beforeUnmount(el) {
    menus.get(el)?.dispose();
    menus.delete(el);
  },
};
