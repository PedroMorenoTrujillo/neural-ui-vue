import type { ObjectDirective } from 'vue';
export interface NeuRippleOptions {
  enabled?: boolean;
  disabled?: boolean;
  duration?: number;
}
type Binding = NeuRippleOptions | boolean | undefined;
const resolve = (v: Binding) => (typeof v === 'object' ? { ...v } : { enabled: v });
class Ripple {
  private events = new AbortController();
  private motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  private activeRipples = new Map<HTMLSpanElement, ReturnType<typeof setTimeout>>();
  constructor(
    private host: HTMLElement,
    private config: NeuRippleOptions,
  ) {
    const signal = this.events.signal;
    host.addEventListener('pointerdown', (e) => this.onPointerDown(e), { signal });
    host.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Enter' || e.key === ' ') this.onKeyboardActivation();
      },
      { signal },
    );
  }
  configure(config: NeuRippleOptions) {
    this.config = config;
    if (config.enabled === false || config.disabled) this.clearRipples();
  }
  dispose() {
    this.events.abort();
    this.clearRipples();
  }
  onPointerDown(event: PointerEvent): void {
    if (!this.canRipple()) return;
    const bounds = this.host.getBoundingClientRect();
    this.create(event.clientX - bounds.left, event.clientY - bounds.top, bounds);
  }

  onKeyboardActivation(): void {
    if (!this.canRipple()) return;
    const bounds = this.host.getBoundingClientRect();
    this.create(bounds.width / 2, bounds.height / 2, bounds);
  }

  private canRipple(): boolean {
    return (
      this.config.enabled !== false &&
      !this.config.disabled &&
      !this.motion?.matches &&
      !this.isHostDisabled()
    );
  }

  private isHostDisabled(): boolean {
    return this.host instanceof HTMLButtonElement || this.host instanceof HTMLInputElement
      ? this.host.disabled
      : this.host.getAttribute('aria-disabled') === 'true';
  }

  private create(x: number, y: number, bounds: DOMRect): void {
    const diameter =
      Math.max(
        Math.hypot(x, y),
        Math.hypot(bounds.width - x, y),
        Math.hypot(x, bounds.height - y),
        Math.hypot(bounds.width - x, bounds.height - y),
      ) * 2;
    const ripple = this.host.ownerDocument.createElement('span');
    ripple.className = 'neu-ripple__ink';
    ripple.setAttribute('aria-hidden', 'true');
    ripple.style.width = `${diameter}px`;
    ripple.style.height = `${diameter}px`;
    ripple.style.left = `${x - diameter / 2}px`;
    ripple.style.top = `${y - diameter / 2}px`;
    ripple.style.animationDuration = `${Math.max(1, this.config.duration ?? 450)}ms`;
    this.host.append(ripple);
    const remove = () => {
      ripple.remove();
      const timeout = this.activeRipples.get(ripple);
      if (timeout) clearTimeout(timeout);
      this.activeRipples.delete(ripple);
    };
    ripple.addEventListener('animationend', remove, { once: true });
    const timeout = setTimeout(remove, Math.max(1, this.config.duration ?? 450) + 100);
    this.activeRipples.set(ripple, timeout);
  }

  private clearRipples(): void {
    for (const [ripple, timeout] of this.activeRipples) {
      clearTimeout(timeout);
      ripple.remove();
    }
    this.activeRipples.clear();
  }
}
const effects = new WeakMap<HTMLElement, Ripple>();
export const vNeuRipple: ObjectDirective<HTMLElement, Binding> = {
  getSSRProps: () => ({ class: 'neu-ripple' }),
  created(el, b, vnode) {
    if (vnode.props?.class) vnode.props = { ...vnode.props, class: vnode.props.class + ' neu-ripple' };
  },
  beforeMount(el) {
    el.classList.add('neu-ripple');
  },
  mounted(el, b) {
    effects.set(el, new Ripple(el, resolve(b.value)));
  },
  updated(el, b) {
    el.classList.add('neu-ripple');
    effects.get(el)?.configure(resolve(b.value));
  },
  beforeUnmount(el) {
    effects.get(el)?.dispose();
    effects.delete(el);
  },
};
