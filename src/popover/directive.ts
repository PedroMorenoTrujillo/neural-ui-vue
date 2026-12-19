import type { ComponentPublicInstance, ObjectDirective, Slot } from 'vue';
import { overlayContext } from '../internal/directive-overlay';
import PopoverOverlay from './PopoverOverlay.vue';
export type NeuPopoverPosition = 'top' | 'bottom' | 'left' | 'right';
export type NeuPopoverTrigger = 'click' | 'hover' | 'focus';
export interface NeuPopoverOptions {
  text?: string;
  position?: NeuPopoverPosition;
  trigger?: NeuPopoverTrigger;
  disabled?: boolean;
  context?: unknown;
  template?: Slot;
  popoverOpened?: () => void;
  popoverClosed?: () => void;
}
type Binding = NeuPopoverOptions | string;
const resolve = (b: Binding): NeuPopoverOptions => (typeof b === 'string' ? { text: b } : b);
const popovers = new WeakMap<HTMLElement, ReturnType<typeof createPopover>>();
function attributes(options: NeuPopoverOptions, id?: string) {
  const dialog = (options.trigger ?? 'click') === 'click';
  return {
    'aria-haspopup': dialog ? 'dialog' : undefined,
    'aria-expanded': dialog ? String(!!id) : undefined,
    'aria-controls': dialog ? id : undefined,
    'aria-describedby': dialog ? undefined : id,
  };
}
function setAttributes(el: HTMLElement, options: NeuPopoverOptions, id?: string) {
  for (const [name, value] of Object.entries(attributes(options, id)))
    if (value) el.setAttribute(name, value);
    else el.removeAttribute(name);
}
function createPopover(
  origin: HTMLElement,
  instance: ComponentPublicInstance,
  options: NeuPopoverOptions,
) {
  const context = overlayContext(instance);
  const id = context.id('neu-popover-');
  const events = new AbortController();
  const signal = events.signal;
  let detach: (() => void) | undefined;
  const trigger = () => options.trigger ?? 'click';
  function close() {
    if (!detach) return;
    const dispose = detach;
    detach = undefined;
    dispose();
    setAttributes(origin, options);
    options.popoverClosed?.();
  }
  function dismiss(reason: 'outside-pointer' | 'focus-loss' | 'escape', originalEvent: Event) {
    if (context.allow({ source: 'popover', reason, originalEvent })) close();
  }
  function escape(e: KeyboardEvent) {
    if (e.key === 'Escape' && detach) {
      e.preventDefault();
      e.stopPropagation();
      dismiss('escape', e);
    }
  }
  function open() {
    if (options.disabled || detach) return;
    detach = context.mount(
      PopoverOverlay,
      {
        id,
        origin,
        dialog: trigger() === 'click',
        position: options.position ?? 'bottom',
        text: options.text ?? '',
        context: options.context ?? {},
        onOutside: (e: MouseEvent) => dismiss('outside-pointer', e),
        onKeydown: escape,
      },
      options.template,
    );
    setAttributes(origin, options, id);
    options.popoverOpened?.();
  }
  function toggle() {
    if (detach) close();
    else open();
  }
  origin.addEventListener(
    'click',
    () => {
      if (trigger() === 'click') toggle();
    },
    { signal },
  );
  origin.addEventListener(
    'mouseenter',
    () => {
      if (trigger() === 'hover') open();
    },
    { signal },
  );
  origin.addEventListener(
    'mouseleave',
    (e) => {
      if (trigger() === 'hover') dismiss('outside-pointer', e);
    },
    { signal },
  );
  origin.addEventListener(
    'focus',
    () => {
      if (trigger() === 'focus') open();
    },
    { signal },
  );
  origin.addEventListener(
    'blur',
    (e) => {
      if (trigger() === 'focus') dismiss('focus-loss', e);
    },
    { signal },
  );
  origin.addEventListener('keydown', escape, { signal });
  return {
    open,
    close,
    toggle,
    update(value: NeuPopoverOptions) {
      options = value;
      setAttributes(origin, options, detach ? id : undefined);
    },
    dispose() {
      events.abort();
      detach?.();
      detach = undefined;
    },
  };
}
export const popoverFor = (host: HTMLElement) => popovers.get(host);
export const vNeuPopover: ObjectDirective<HTMLElement, Binding> = {
  getSSRProps: (b) => attributes(resolve(b.value)),
  beforeMount(el, b) {
    setAttributes(el, resolve(b.value));
  },
  mounted(el, b) {
    popovers.set(el, createPopover(el, b.instance as ComponentPublicInstance, resolve(b.value)));
  },
  updated(el, b) {
    popovers.get(el)?.update(resolve(b.value));
  },
  beforeUnmount(el) {
    popovers.get(el)?.dispose();
    popovers.delete(el);
  },
};
