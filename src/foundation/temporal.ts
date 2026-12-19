import {
  getCurrentInstance,
  inject,
  onMounted,
  ref,
  useSSRContext,
  type App,
  type InjectionKey,
} from 'vue';
export type NeuNow = () => Date;
export interface NeuInitialTime {
  epoch: number;
  localDate: string;
  timeZone: string;
}
export const NEURAL_NOW: InjectionKey<NeuNow> = Symbol('NEURAL_NOW');
export const NEURAL_TIME_ZONE: InjectionKey<string | undefined> = Symbol('NEURAL_TIME_ZONE');
export const NEURAL_INITIAL_TIME: InjectionKey<NeuInitialTime> = Symbol('NEURAL_INITIAL_TIME');
const times = new WeakMap<App, NeuInitialTime>();
export function useInitialTime() {
  const app = getCurrentInstance()!.appContext.app;
  const now = inject(NEURAL_NOW, () => new Date());
  const zone = inject(NEURAL_TIME_ZONE, undefined);
  let initial = times.get(app) ?? inject(NEURAL_INITIAL_TIME, null);
  if (!initial) {
    const sample = now();
    initial = {
      epoch: sample.getTime(),
      localDate: [
        sample.getFullYear(),
        String(sample.getMonth() + 1).padStart(2, '0'),
        String(sample.getDate()).padStart(2, '0'),
      ].join('-'),
      timeZone: zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
  }
  times.set(app, initial);
  if (typeof window === 'undefined') {
    const ctx = useSSRContext<{ neuInitialTime?: NeuInitialTime }>();
    if (ctx) ctx.neuInitialTime = initial;
  }
  const { epoch, localDate, timeZone } = initial;
  const [year, month, day] = localDate.split('-').map(Number);
  const hydrated = ref(false);
  onMounted(() => {
    hydrated.value = true;
  });
  return {
    today: () => new Date(year, month - 1, day),
    now: () => new Date(epoch),
    currentNow: () => (hydrated.value ? now() : new Date(epoch)),
    timeZone: () => zone ?? timeZone,
  };
}
