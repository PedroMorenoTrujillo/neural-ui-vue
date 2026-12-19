import {
  shallowRef,
  computed,
  getCurrentInstance,
  inject,
  provide,
  onScopeDispose,
  type InjectionKey,
  type App,
} from 'vue';
import type { NeuIconKey } from '../foundation/icons';
export type NeuNotificationTone = 'neutral' | 'success' | 'info' | 'warning' | 'danger';

export interface NeuNotification {
  id: string;
  tone: NeuNotificationTone;
  title?: string;
  message: string;
  /** Auto-dismiss duration in ms (0 = persistent) */
  duration?: number;
  /** Optional consumer-registered neural icon name. */
  icon?: NeuIconKey;
  timestamp: Date;
  read: boolean;
}

export interface NeuNotificationOptions extends Omit<
  NeuNotification,
  'id' | 'timestamp' | 'read'
> {}

export class NeuNotificationService {
  private counter = 0;
  readonly notifications = shallowRef<NeuNotification[]>([]);

  /** Número de notificaciones sin leer / Number of unread notifications */
  readonly unreadCount = computed(() => this.notifications.value.filter((n) => !n.read).length);

  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();

  /** Agrega una notificación / Adds a notification */
  push(opts: Partial<NeuNotificationOptions> & Pick<NeuNotificationOptions, 'message'>): string {
    const id = 'neu-notif-' + this.counter++;
    const n: NeuNotification = {
      id,
      tone: opts.tone ?? 'info',
      title: opts.title,
      message: opts.message,
      icon: opts.icon,
      duration: opts.duration ?? 5000,
      timestamp: new Date(),
      read: false,
    };
    this.notifications.value = [n, ...this.notifications.value];

    if (typeof window !== 'undefined' && n.duration && n.duration > 0) {
      const timer = setTimeout(() => this.remove(id), n.duration);
      this.timers.set(id, timer);
    }
    return id;
  }

  /** Elimina una notificación / Removes a notification */
  remove(id: string): void {
    this.clearTimer(id);
    this.notifications.value = this.notifications.value.filter((n) => n.id !== id);
  }

  /** Marca todas como leídas / Marks all as read */
  markAllRead(): void {
    this.notifications.value = this.notifications.value.map((n) => ({ ...n, read: true }));
  }

  /** Elimina todas / Clears all */
  clearAll(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    this.notifications.value = [];
  }

  private clearTimer(id: string): void {
    const timer = this.timers.get(id);
    if (!timer) return;
    clearTimeout(timer);
    this.timers.delete(id);
  }
}
const services = new WeakMap<App, NeuNotificationService>();
const localNotifications: InjectionKey<NeuNotificationService> = Symbol('NeuNotificationService');
/** A local scope provides an independent inbox to descendant notification centers. */
export function useNeuNotifications(options?: { scope: 'local' }) {
  const instance = getCurrentInstance();
  if (!instance) throw new Error('useNeuNotifications requires a Vue setup context');
  if (options?.scope === 'local') {
    const local = new NeuNotificationService();
    provide(localNotifications, local);
    onScopeDispose(() => local.clearAll());
    return local;
  }
  const inherited = inject(localNotifications, null);
  if (inherited) return inherited;
  const app = instance.appContext.app;
  let service = services.get(app);
  if (!service) {
    service = new NeuNotificationService();
    services.set(app, service);
    const owned = service;
    app.onUnmount(() => owned.clearAll());
  }
  return service;
}
