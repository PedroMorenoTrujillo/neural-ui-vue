import { shallowRef, getCurrentInstance, type App } from 'vue';
export interface NeuConfirmPopupOptions {
  title?: string;
  message: string;
  acceptLabel?: string;
  rejectLabel?: string;
}

export class NeuConfirmPopupService {
  readonly state = shallowRef<NeuConfirmPopupOptions | null>(null);
  private resolver: ((value: boolean) => void) | null = null;

  confirm(options: NeuConfirmPopupOptions): Promise<boolean> {
    // A newer confirmation supersedes the previous one. Resolve the previous
    // promise instead of leaving a caller suspended forever.
    this.resolvePending(false);
    this.state.value = options;
    return new Promise((resolve) => {
      this.resolver = resolve;
    });
  }

  close(value: boolean): void {
    this.state.value = null;
    this.resolvePending(value);
  }

  private resolvePending(value: boolean): void {
    const resolve = this.resolver;
    this.resolver = null;
    resolve?.(value);
  }
}

/** Routes one service-owned confirmation to one mounted host per injector. */
class ConfirmPopupHostRegistry {
  private nextId = 0;
  private readonly hosts: number[] = [];
  private readonly owner = shallowRef<number | null>(null);
  readonly active = this.owner;

  register(): number {
    const id = ++this.nextId;
    this.hosts.push(id);
    if (this.owner.value === null) this.owner.value = id;
    return id;
  }

  unregister(id: number): boolean {
    const index = this.hosts.indexOf(id);
    if (index !== -1) this.hosts.splice(index, 1);
    if (this.owner.value === id) this.owner.value = this.hosts[0] ?? null;
    return this.hosts.length === 0;
  }
}

const services = new WeakMap<
  App,
  { service: NeuConfirmPopupService; registry: ConfirmPopupHostRegistry }
>();
export function popupContext() {
  const app = getCurrentInstance()!.appContext.app;
  if (!services.has(app))
    services.set(app, {
      service: new NeuConfirmPopupService(),
      registry: new ConfirmPopupHostRegistry(),
    });
  return services.get(app)!;
}
export function useNeuConfirmPopup() {
  return popupContext().service;
}
