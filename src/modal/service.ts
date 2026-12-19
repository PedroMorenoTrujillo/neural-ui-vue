import {
  getCurrentInstance,
  h,
  provide,
  render,
  defineComponent,
  type Component,
  type AppContext,
} from 'vue';
import { nextNeuId } from '../internal/id';
import { useScrollBlock } from '../internal/scroll-block';
import { DIALOG_REF, type NeuDialogRef } from './ref';
import type { NeuDialogLayout, NeuDialogSize } from './types';
import type { NeuConfirmDialogData } from '../confirm-dialog/types';
import ConfirmDialog from '../confirm-dialog/ConfirmDialogControl.vue';

export interface NeuDialogData<T = unknown> {
  title?: string;
  data?: T;
}
interface Options<T> extends NeuDialogData<T> {
  size?: NeuDialogSize;
  layout?: NeuDialogLayout;
  responsive?: boolean;
  disableClose?: boolean;
  restoreFocus?: boolean;
}
function service(context: AppContext) {
  const { app } = context;
  const opened: NeuDialogRef[] = [];
  const hidden = new Map<Element, string | null>();
  const scroll = useScrollBlock();
  let root: HTMLElement | undefined;
  app.onUnmount(() => {
    for (const entry of [...opened].reverse()) entry.close();
  });
  function show<T, R>(
    component: Component,
    data: T,
    options: Options<unknown>,
    confirm = false,
  ): NeuDialogRef<T, R> {
    if (typeof document === 'undefined') throw new Error('Opening a dialog requires a browser');
    const origin = document.activeElement;
    let resolve!: (value: R | undefined) => void;
    const closed = new Promise<R | undefined>((done) => (resolve = done));
    const id = nextNeuId(app, 'cdk-dialog-');
    const panelId = nextNeuId(app, 'cdk-overlay-');
    const prefix = confirm ? 'neu-confirm-dialog' : 'neu-dialog';
    if (!root) {
      root = document.createElement('div');
      root.className = 'cdk-overlay-container';
      document.body.appendChild(root);
      for (const sibling of Array.from(document.body.children)) {
        if (sibling === root || sibling.matches('script,style,[aria-live]')) continue;
        hidden.set(sibling, sibling.getAttribute('aria-hidden'));
        sibling.setAttribute('aria-hidden', 'true');
      }
      scroll.enable();
    }
    const box = document.createElement('div');
    box.className = 'cdk-overlay-popover cdk-global-overlay-wrapper';
    box.popover = 'manual';
    box.dir = 'ltr';
    box.style.justifyContent = 'center';
    box.style.alignItems = 'center';
    root.appendChild(box);
    const panelClass = prefix + '-panel';
    const classes = confirm
      ? []
      : [
          panelClass + '--' + (options.size ?? 'md'),
          panelClass + '--layout-' + (options.layout ?? 'auto'),
          { 'neu-dialog-panel--responsive': options.responsive !== false },
        ];
    const focus = (last = false) => {
      const dialog = document.getElementById(id);
      if (!dialog) return;
      const controls = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button,a[href],input,select,textarea,[tabindex],[contenteditable]',
        ),
      ).filter(
        (e) =>
          e.tabIndex >= 0 &&
          !e.matches(':disabled') &&
          !e.closest('[inert]') &&
          e.getClientRects().length &&
          getComputedStyle(e).visibility !== 'hidden',
      );
      (controls.at(last ? -1 : 0) ?? dialog).focus({ preventScroll: true });
    };
    const escape = (event: KeyboardEvent) => {
      if (
        !options.disableClose &&
        event.key === 'Escape' &&
        !event.defaultPrevented &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey &&
        !event.metaKey &&
        opened.at(-1) === ref
      ) {
        event.preventDefault();
        ref.close();
      }
    };
    const ref: NeuDialogRef<T, R> = {
      data,
      closed,
      close(value) {
        const index = opened.indexOf(ref);
        if (index < 0) return;
        const top = index === opened.length - 1;
        opened.splice(index, 1);
        document.removeEventListener('keydown', escape);
        render(null, box);
        box.remove();
        if (!opened.length) {
          root?.remove();
          root = undefined;
          for (const [el, previous] of hidden)
            if (previous === null) el.removeAttribute('aria-hidden');
            else el.setAttribute('aria-hidden', previous);
          hidden.clear();
          scroll.disable();
        }
        if (top && options.restoreFocus !== false && origin instanceof HTMLElement && origin.isConnected)
          origin.focus({ preventScroll: true });
        resolve(value);
      },
    };
    opened.push(ref);
    const anchor = (last: boolean) =>
      h('div', {
        tabindex: 0,
        class: 'cdk-visually-hidden cdk-focus-trap-anchor',
        'aria-hidden': 'true',
        onFocus: () => focus(last),
      });
    const wrapper = defineComponent({
      setup() {
        provide(DIALOG_REF, ref);
        return () => [
          h('div', {
            class: ['cdk-overlay-backdrop', prefix + '-backdrop', 'cdk-overlay-backdrop-showing'],
            onClick: () => {
              if (!options.disableClose) ref.close();
            },
          }),
          h(
            'div',
            {
              id: panelId,
              class: ['cdk-overlay-pane', panelClass, ...classes],
              style: { position: 'static', maxWidth: confirm ? undefined : 'none' },
            },
            [
              anchor(true),
              h(
                'cdk-dialog-container',
                {
                  id,
                  tabindex: -1,
                  class: 'cdk-dialog-container',
                  role: 'dialog',
                  'aria-modal': 'false',
                },
                [h(component)],
              ),
              anchor(false),
            ],
          ),
        ];
      },
    });
    const node = h(wrapper);
    node.appContext = context;
    try {
      render(node, box);
      box.showPopover?.();
      document.addEventListener('keydown', escape);
      queueMicrotask(() => {
        if (opened.at(-1) === ref) focus();
      });
    } catch (error) {
      ref.close();
      throw error;
    }
    return ref;
  }
  return {
    open<T = unknown, R = unknown>(component: Component, options: Options<T> = {}) {
      return show<NeuDialogData<T>, R>(component, { title: options.title, data: options.data }, options);
    },
    async confirm(data: NeuConfirmDialogData) {
      return (await show<NeuConfirmDialogData, boolean>(ConfirmDialog, data, {}, true).closed) ?? false;
    },
  };
}
const services = new WeakMap<AppContext, ReturnType<typeof service>>();
export function useNeuDialog() {
  const context = getCurrentInstance()!.appContext;
  if (!services.has(context)) services.set(context, service(context));
  return services.get(context)!;
}
export function useNeuConfirmDialog() {
  return { confirm: useNeuDialog().confirm };
}
