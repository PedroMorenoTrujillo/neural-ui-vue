import { inject, onMounted, ref, useSSRContext, type InjectionKey } from 'vue';
export type NeuInitialFormats = Record<string, string>;
export const NEURAL_INITIAL_FORMATS: InjectionKey<NeuInitialFormats> = Symbol('NEURAL_INITIAL_FORMATS');

// ICU versions may differ between the server and browser. Keep the rendered
// strings through hydration, then use the browser's locale data on updates.
export function useInitialFormats() {
  const context =
    typeof window === 'undefined'
      ? useSSRContext<{ neuInitialFormats?: NeuInitialFormats }>()
      : undefined;
  const initial = inject(NEURAL_INITIAL_FORMATS, null);
  const hydrating = ref(!!initial);
  onMounted(() => {
    hydrating.value = false;
  });
  return (key: readonly (string | number)[], format: () => string) => {
    if (!context && !hydrating.value) return format();
    const token = JSON.stringify(key);
    if (context) {
      const values = (context.neuInitialFormats ??= {});
      return (values[token] ??= format());
    }
    return initial?.[token] ?? format();
  };
}
