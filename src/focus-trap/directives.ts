import type { ObjectDirective } from 'vue';
const TABBABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  'iframe',
  'object',
  'embed',
  'audio[controls]',
  'video[controls]',
  'summary',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]',
].join(',');
class Trap {
  private readonly document: Document;
  private lastFocusedInside: HTMLElement | null = null;
  private removeDocumentKeydownListener: (() => void) | null = null;
  private events = new AbortController();
  constructor(
    private host: HTMLElement,
    public enabled: boolean,
  ) {
    this.document = host.ownerDocument;
    host.addEventListener('keydown', (e) => this.onKeydown(e), { signal: this.events.signal });
    host.addEventListener('focusin', (e) => this.onFocusin(e), { signal: this.events.signal });
  }
  dispose() {
    this.events.abort();
    this.removeDocumentKeydownListener?.();
    this.lastFocusedInside = null;
  }
  focusFirst(options?: FocusOptions): boolean {
    return this.focusBoundary('first', options);
  }

  /** Moves focus to the last currently eligible descendant. */
  focusLast(options?: FocusOptions): boolean {
    return this.focusBoundary('last', options);
  }

  /** @internal */
  protected onFocusin(event: FocusEvent): void {
    if (!(event.target instanceof HTMLElement) || !this.host.contains(event.target)) return;

    this.lastFocusedInside = event.target;
    this.ensureRemovedFocusRecovery();
  }

  /** @internal */
  protected onKeydown(event: KeyboardEvent): void {
    if (
      !this.enabled ||
      event.defaultPrevented ||
      event.key !== 'Tab' ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    ) {
      return;
    }

    const tabbable = this.tabbableElements();
    if (tabbable.length === 0) {
      event.preventDefault();
      this.host.focus({ preventScroll: true });
      return;
    }

    const activeElement = this.document.activeElement;
    const activeIndex = tabbable.indexOf(activeElement as HTMLElement);
    // Native sequential focus can omit programmatically focusable controls
    // (for example buttons in WebKit on macOS), so DOM endpoints alone do not
    // contain Tab. Own the complete step using the same live eligible order.
    const nextIndex = event.shiftKey
      ? activeIndex <= 0
        ? tabbable.length - 1
        : activeIndex - 1
      : activeIndex < 0 || activeIndex === tabbable.length - 1
        ? 0
        : activeIndex + 1;

    event.preventDefault();
    tabbable[nextIndex]?.focus({ preventScroll: true });
  }

  private ensureRemovedFocusRecovery(): void {
    if (this.removeDocumentKeydownListener) return;

    const listener = (event: KeyboardEvent) => {
      if (
        this.lastFocusedInside?.isConnected === false &&
        !this.host.contains(this.document.activeElement)
      ) {
        this.onKeydown(event);
      }
    };

    this.document.addEventListener('keydown', listener, true);
    this.removeDocumentKeydownListener = () => {
      this.document.removeEventListener('keydown', listener, true);
      this.removeDocumentKeydownListener = null;
    };
  }

  private focusBoundary(boundary: 'first' | 'last', options?: FocusOptions): boolean {
    if (!this.enabled) return false;

    const tabbable = this.tabbableElements();
    const target = boundary === 'first' ? tabbable[0] : tabbable.at(-1);
    target?.focus(options);
    return !!target;
  }

  private tabbableElements(): HTMLElement[] {
    return Array.from(this.host.querySelectorAll<HTMLElement>(TABBABLE_SELECTOR))
      .map((element, domIndex) => ({ element, domIndex, tabIndex: element.tabIndex }))
      .filter(({ element, tabIndex }) => tabIndex >= 0 && this.isEligible(element))
      .sort((left, right) => {
        const leftPositive = left.tabIndex > 0;
        const rightPositive = right.tabIndex > 0;

        if (leftPositive && rightPositive && left.tabIndex !== right.tabIndex) {
          return left.tabIndex - right.tabIndex;
        }
        if (leftPositive !== rightPositive) return leftPositive ? -1 : 1;
        return left.domIndex - right.domIndex;
      })
      .map(({ element }) => element);
  }

  private isEligible(element: HTMLElement): boolean {
    if (
      element.hasAttribute('disabled') ||
      element.getAttribute('aria-disabled') === 'true' ||
      this.isDisabledByFieldset(element)
    ) {
      return false;
    }

    for (let current: HTMLElement | null = element; current; current = current.parentElement) {
      if (
        current.hidden ||
        current.hasAttribute('inert') ||
        current.getAttribute('aria-hidden') === 'true'
      ) {
        return false;
      }

      const style = this.document.defaultView?.getComputedStyle(current);
      if (
        style?.display === 'none' ||
        style?.visibility === 'hidden' ||
        style?.visibility === 'collapse'
      ) {
        return false;
      }

      if (current.tagName === 'DETAILS' && !current.hasAttribute('open')) {
        const summary = Array.from(current.children).find((child) => child.tagName === 'SUMMARY');
        if (!summary?.contains(element)) return false;
      }

      if (current === this.host) break;
    }

    return true;
  }

  private isDisabledByFieldset(element: HTMLElement): boolean {
    for (let current = element.parentElement; current; current = current.parentElement) {
      if (current.tagName === 'FIELDSET' && current.hasAttribute('disabled')) {
        const firstLegend = Array.from(current.children).find((child) => child.tagName === 'LEGEND');
        if (!firstLegend?.contains(element)) return true;
      }
    }
    return false;
  }
}

const traps = new WeakMap<HTMLElement, Trap>();
export const focusTrapFor = (el: HTMLElement) => traps.get(el);
export const vNeuFocusTrap: ObjectDirective<HTMLElement, boolean | undefined> = {
  mounted(el, { value }) {
    traps.set(el, new Trap(el, value !== false));
  },
  updated(el, { value }) {
    const trap = traps.get(el);
    if (trap) trap.enabled = value !== false;
  },
  beforeUnmount(el) {
    traps.get(el)?.dispose();
    traps.delete(el);
  },
};
export type NeuModalInitialFocus = 'first' | 'container' | string;
type ModalOptions = {
  initial?: NeuModalInitialFocus;
  enabled?: boolean;
  restore?: boolean;
  escape?: (e: KeyboardEvent) => void;
};
class ModalFocus {
  private events = new AbortController();
  private origin: HTMLElement | null;
  constructor(
    private host: HTMLElement,
    public config: ModalOptions,
  ) {
    const active = host.ownerDocument.activeElement;
    this.origin = active instanceof HTMLElement ? active : null;
    host.addEventListener(
      'keydown',
      (e) => {
        if (e.key !== 'Escape' || e.defaultPrevented || this.config.enabled === false) return;
        e.preventDefault();
        e.stopPropagation();
        this.config.escape?.(e);
      },
      { signal: this.events.signal },
    );
    queueMicrotask(() => {
      if (!this.events.signal.aborted && this.config.enabled !== false) this.focusInitial();
    });
  }
  dispose() {
    this.events.abort();
    if (this.config.restore !== false && this.origin?.isConnected)
      this.origin.focus({ preventScroll: true });
  }
  focusInitial(): boolean {
    const initial = this.config.initial ?? 'first';
    if (initial === 'container') {
      this.host.focus({ preventScroll: true });
      return true;
    }
    if (initial !== 'first') {
      const target = this.host.querySelector<HTMLElement>(initial);
      if (target && this.isFocusable(target)) {
        target.focus({ preventScroll: true });
        return true;
      }
    }
    if (focusTrapFor(this.host)?.focusFirst({ preventScroll: true })) return true;
    this.host.focus({ preventScroll: true });
    return true;
  }

  private isFocusable(element: HTMLElement): boolean {
    return (
      element.isConnected &&
      !element.hasAttribute('disabled') &&
      element.getAttribute('aria-disabled') !== 'true' &&
      element.tabIndex >= 0
    );
  }
}

export function useModalFocus(el: HTMLElement, options: ModalOptions) {
  const trap = new Trap(el, true);
  traps.set(el, trap);
  const modal = new ModalFocus(el, options);
  return () => {
    modal.dispose();
    trap.dispose();
    traps.delete(el);
  };
}
const modals = new WeakMap<HTMLElement, ModalFocus>();
export const vNeuModalFocus: ObjectDirective<HTMLElement, ModalOptions> = {
  getSSRProps: () => ({ tabindex: -1 }),
  beforeMount(el) {
    el.tabIndex = -1;
  },
  mounted(el, { value }) {
    modals.set(el, new ModalFocus(el, value));
  },
  updated(el, { value }) {
    const current = modals.get(el);
    if (current) current.config = value;
  },
  beforeUnmount(el) {
    modals.get(el)?.dispose();
    modals.delete(el);
  },
};
