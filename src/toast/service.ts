import {
  shallowRef,
  ref,
  getCurrentInstance,
  inject,
  provide,
  onScopeDispose,
  type InjectionKey,
  type App,
} from 'vue';
import type { NeuToastOptions, NeuToastItem, NeuToastPosition } from './neu-toast.types';
type ToastTimer = { remaining: number; startedAt: number; handle?: ReturnType<typeof setTimeout> };
const services = new WeakMap<App, NeuToastService>();
const localToast: InjectionKey<NeuToastService> = Symbol('NeuToastService');
function createService(app: App) {
  return new NeuToastService((error) => {
    const handle = app.config.errorHandler;
    if (handle) handle(error, null, 'NeuToast action');
    else console.error(error);
  });
}
/** A local scope provides an independent toast queue to descendant containers. */
export function useNeuToast(options?: { scope: 'local' }) {
  const instance = getCurrentInstance();
  if (!instance) throw new Error('useNeuToast requires a Vue setup context');
  const app = instance.appContext.app;
  if (options?.scope === 'local') {
    const local = createService(app);
    provide(localToast, local);
    onScopeDispose(() => local.clear());
    return local;
  }
  const inherited = inject(localToast, null);
  if (inherited) return inherited;
  let service = services.get(app);
  if (!service) {
    service = createService(app);
    services.set(app, service);
    const current = service;
    app.onUnmount(() => {
      current.clear();
      services.delete(app);
    });
  }
  return service;
}
export class NeuToastService {
  private nextId = 0;
  private readonly timers = new Map<string, ToastTimer>();
  private readonly isBrowser = typeof document !== 'undefined';
  readonly toasts = shallowRef<NeuToastItem[]>([]);
  readonly position = ref<NeuToastPosition>('top-right');
  constructor(private readonly handleError: (error: unknown) => void = console.error) {}
  setPosition(position: NeuToastPosition): void {
    this.position.value = position;
  }

  show(options: NeuToastOptions): string {
    const id = 'neu-toast-' + this.nextId++;
    const duration = options.duration ?? (options.action ? 0 : 4000);

    const item: NeuToastItem = {
      id,
      message: options.message,
      title: options.title ?? '',
      tone: options.tone ?? 'info',
      duration,
      ...(options.action ? { action: options.action } : {}),
    };

    this.toasts.value = [...this.toasts.value, item];

    if (this.isBrowser && duration > 0) {
      this.timers.set(id, { remaining: duration, startedAt: 0 });
      this.resume(id);
    }

    return id;
  }

  success(message: string, opts?: Partial<NeuToastOptions>): string {
    return this.show({ ...opts, message, tone: 'success' });
  }

  error(message: string, opts?: Partial<NeuToastOptions>): string {
    return this.show({ ...opts, message, tone: 'danger' });
  }

  info(message: string, opts?: Partial<NeuToastOptions>): string {
    return this.show({ ...opts, message, tone: 'info' });
  }

  warning(message: string, opts?: Partial<NeuToastOptions>): string {
    return this.show({ ...opts, message, tone: 'warning' });
  }

  dismiss(id: string): void {
    clearTimeout(this.timers.get(id)?.handle);
    this.timers.delete(id);
    this.toasts.value = this.toasts.value.filter((t) => t.id !== id);
  }

  clear(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer.handle);
    }
    this.timers.clear();
    this.toasts.value = [];
  }

  pause(id: string): void {
    const timer = this.timers.get(id);
    if (timer?.handle === undefined) return;
    clearTimeout(timer.handle);
    timer.handle = undefined;
    timer.remaining = Math.max(0, timer.remaining - (Date.now() - timer.startedAt));
  }

  resume(id: string): void {
    const timer = this.timers.get(id);
    if (!timer || timer.handle !== undefined) return;
    timer.startedAt = Date.now();
    timer.handle = setTimeout(() => this.dismiss(id), timer.remaining);
  }

  activateAction(id: string): void {
    const action = this.toasts.value.find((toast) => toast.id === id)?.action;
    if (!action) return;
    this.dismiss(id);
    try {
      void Promise.resolve(action.onAction()).catch((error: unknown) => this.handleError(error));
    } catch (error) {
      this.handleError(error);
    }
  }
}
