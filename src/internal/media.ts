import { ref, onMounted, watchEffect, toValue, type MaybeRefOrGetter } from 'vue';
export function useMedia(query: MaybeRefOrGetter<string>) {
  const matches = ref(false);
  onMounted(() =>
    watchEffect((cleanup) => {
      const media = window.matchMedia(toValue(query));
      const sync = () => (matches.value = media.matches);
      sync();
      media.addEventListener('change', sync);
      cleanup(() => media.removeEventListener('change', sync));
    }),
  );
  return matches;
}
