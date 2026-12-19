import type { ObjectDirective } from 'vue';
export interface NeuAnimateOnScrollOptions {
  enabled?: boolean;
  enterClass?: string;
  leaveClass?: string;
  root?: HTMLElement | null;
  rootMargin?: string;
  threshold?: number;
  once?: boolean;
}
type Binding = NeuAnimateOnScrollOptions | boolean | undefined;
const resolve = (v: Binding) => (typeof v === 'object' ? { ...v } : { enabled: v });
class Animation {
  private observer?: IntersectionObserver;
  private reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  private state?: 'enter' | 'leave';
  private reducedMotion = false;
  private events = new AbortController();
  constructor(
    private host: HTMLElement,
    private config: NeuAnimateOnScrollOptions,
  ) {
    this.reducedMotionQuery?.addEventListener('change', () => this.configure(), {
      signal: this.events.signal,
    });
    this.configure();
  }
  update(value: NeuAnimateOnScrollOptions) {
    if (
      (Object.keys({ ...this.config, ...value }) as (keyof NeuAnimateOnScrollOptions)[]).every(
        (k) => this.config[k] === value[k],
      )
    )
      return;
    this.config = value;
    this.configure();
  }
  private configure(): void {
    this.observer?.disconnect();
    this.observer = undefined;
    this.clearAnimationClasses();
    this.state = undefined;
    this.reducedMotion = this.reducedMotionQuery?.matches ?? false;

    if (!(this.config.enabled !== false) || this.reducedMotion) return;
    if (typeof IntersectionObserver === 'undefined') {
      this.enter();
      return;
    }

    this.observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) this.enter();
        else if (!this.config.once) this.leave();
      },
      {
        root: this.config.root ?? null,
        rootMargin: this.config.rootMargin,
        threshold: this.config.threshold ?? 0.5,
      },
    );
    this.observer.observe(this.host);
  }

  private enter(): void {
    if (this.state === 'enter') return;
    this.apply(this.config.enterClass, this.config.leaveClass);
    this.state = 'enter';
    if (this.config.once) this.observer?.disconnect();
  }

  private leave(): void {
    if (this.state === 'leave') return;
    this.apply(this.config.leaveClass, this.config.enterClass);
    this.state = 'leave';
  }

  private apply(add: string | undefined, remove: string | undefined): void {
    this.removeClasses(remove);
    if (!add) return;
    this.host.classList.add(...this.classNames(add));
    const clear = () => this.removeClasses(add);
    this.host.addEventListener('animationend', clear, { once: true, signal: this.events.signal });
  }

  private clearAnimationClasses(): void {
    this.removeClasses(this.config.enterClass);
    this.removeClasses(this.config.leaveClass);
  }

  private removeClasses(value: string | undefined): void {
    const names = this.classNames(value);
    if (names.length) this.host.classList.remove(...names);
  }

  private classNames(value: string | undefined): string[] {
    return value?.trim().split(/\s+/).filter(Boolean) ?? [];
  }

  dispose(): void {
    this.events.abort();
    this.observer?.disconnect();
    this.observer = undefined;
    this.clearAnimationClasses();
  }
}
const effects = new WeakMap<HTMLElement, Animation>();
export const vNeuAnimateOnScroll: ObjectDirective<HTMLElement, Binding> = {
  mounted(el, b) {
    effects.set(el, new Animation(el, resolve(b.value)));
  },
  updated(el, b) {
    effects.get(el)?.update(resolve(b.value));
  },
  beforeUnmount(el) {
    effects.get(el)?.dispose();
    effects.delete(el);
  },
};
