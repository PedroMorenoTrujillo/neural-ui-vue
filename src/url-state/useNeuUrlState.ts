import {
  computed,
  getCurrentInstance,
  onMounted,
  onUnmounted,
  shallowRef,
  type App,
  type ComputedRef,
} from 'vue';
import type { Router } from 'vue-router';

export type NeuUrlParams = Readonly<Record<string, string | readonly string[]>>;
type Patch = Record<string, string | null>;

export interface NeuUrlState {
  readonly params: ComputedRef<NeuUrlParams>;
  getParam(key: string): ComputedRef<string | null>;
  setParam(key: string, value: string | null, replaceUrl?: boolean): void;
  patchParams(changes: Patch, replaceUrl?: boolean): void;
  clearParams(replaceUrl?: boolean): void;
}

function readSearch() {
  const values = new URLSearchParams(window.location.search);
  return Object.fromEntries(
    [...new Set(values.keys())].map((key) => {
      const all = values.getAll(key);
      return [key, all.length === 1 ? all[0] : all];
    }),
  );
}

function createState(app: App) {
  const router = app.config.globalProperties.$router as Router | undefined;
  const browser = shallowRef<NeuUrlParams>({});
  let subscribers = 0;
  const refresh = () => {
    browser.value = readSearch();
  };
  const pending = shallowRef<Patch>({});
  const clearing = shallowRef(false);
  let replace = true;
  let revision = 0;
  let queued = false;

  const params = computed<NeuUrlParams>(() => {
    const base = clearing.value
      ? {}
      : router
        ? Object.fromEntries(
            Object.entries(router.currentRoute.value.query).map(([key, value]) => [
              key,
              Array.isArray(value) ? value.map((v) => v ?? '') : (value ?? ''),
            ]),
          )
        : browser.value;
    const merged = { ...base, ...pending.value };
    for (const [key, value] of Object.entries(pending.value)) if (value === null) delete merged[key];
    return merged as NeuUrlParams;
  });

  function navigate() {
    const id = ++revision;
    queued = false;
    function settle() {
      if (id !== revision) return;
      pending.value = {};
      clearing.value = false;
      replace = true;
    }
    function fail(error: unknown) {
      settle();
      if (app.config.errorHandler) app.config.errorHandler(error, null, 'useNeuUrlState');
      else throw error;
    }
    try {
      if (router) {
        const { query, hash, path } = router.currentRoute.value;
        const next = { ...(clearing.value ? {} : query), ...pending.value };
        for (const [key, value] of Object.entries(pending.value)) if (value === null) delete next[key];
        const target = { path, query: next, hash };
        void (replace ? router.replace(target) : router.push(target)).then(settle, fail);
        return;
      }
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        if (clearing.value) url.search = '';
        for (const [key, value] of Object.entries(pending.value)) {
          if (value === null) url.searchParams.delete(key);
          else url.searchParams.set(key, value);
        }
        if (url.href !== window.location.href) {
          const history = window.history;
          if (replace) history.replaceState(history.state, '', url);
          else history.pushState(history.state, '', url);
        }
        refresh();
      }
      settle();
    } catch (error) {
      fail(error);
    }
  }

  const state: NeuUrlState = {
    params,
    getParam(key) {
      return computed(() => {
        if (!Object.hasOwn(params.value, key)) return null;
        const value = params.value[key];
        return typeof value === 'string' ? value : (value[0] ?? null);
      });
    },
    setParam(key, value, replaceUrl = true) {
      ++revision;
      pending.value = { ...pending.value, [key]: value };
      replace &&= replaceUrl;
      if (queued) return;
      queued = true;
      queueMicrotask(() => {
        if (queued) navigate();
      });
    },
    patchParams(changes, replaceUrl = true) {
      pending.value = { ...pending.value, ...changes };
      replace &&= replaceUrl;
      navigate();
    },
    clearParams(replaceUrl = true) {
      pending.value = {};
      clearing.value = true;
      replace = replaceUrl;
      navigate();
    },
  };
  return {
    state,
    subscribe() {
      if (router) return;
      onMounted(() => {
        if (++subscribers === 1) {
          refresh();
          window.addEventListener('popstate', refresh);
        }
      });
      onUnmounted(() => {
        if (--subscribers === 0) window.removeEventListener('popstate', refresh);
      });
    },
  };
}

const states = new WeakMap<App, ReturnType<typeof createState>>();

/** Reactive query state shared by components of this app, with or without Vue Router. */
export function useNeuUrlState(): NeuUrlState {
  const instance = getCurrentInstance();
  if (!instance) throw new Error('Call useNeuUrlState() during setup.');
  const app = instance.appContext.app;
  let shared = states.get(app);
  if (!shared) {
    shared = createState(app);
    states.set(app, shared);
  }
  shared.subscribe();
  return shared.state;
}
