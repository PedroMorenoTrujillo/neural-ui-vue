import { getCurrentInstance, type App } from 'vue';

export const CHECKBOX_ID = Symbol('neu-checkbox-id');
const counters = new WeakMap<App, Map<string, number>>();

export function useNeuId(prefix: string) {
  return nextNeuId(getCurrentInstance()!.appContext.app, prefix);
}
export function nextNeuId(app: App, prefix: string) {
  let ids = counters.get(app);
  if (!ids) {
    ids = new Map();
    counters.set(app, ids);
  }
  const next = ids.get(prefix) ?? 0;
  ids.set(prefix, next + 1);
  return prefix + next;
}
