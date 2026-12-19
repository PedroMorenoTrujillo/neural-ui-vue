<script setup lang="ts">
import { computed, ref, watch } from 'vue';
const props = withDefaults(
  defineProps<{
    target?: 'window' | 'parent';
    threshold?: number;
    behavior?: 'auto' | 'smooth';
    icon?: string;
    buttonAriaLabel?: string;
  }>(),
  {
    target: 'window',
    threshold: 400,
    behavior: 'smooth',
    icon: 'chevron-up',
    buttonAriaLabel: 'Scroll to top',
  },
);
import IconOutlet from '../internal/IconOutlet.vue';
import { neuStructuralIconPath } from '../internal/neu-icon-fallbacks';
const host = ref<HTMLElement>();
const iconKey = computed(() => (props.icon === 'chevron-up' ? 'disclosure-up' : props.icon));
const visible = ref(false);
const targetNode = () => (props.target === 'window' ? window : host.value?.parentElement);
watch(
  [host, () => props.target, () => props.threshold],
  ([el], _, cleanup) => {
    if (!el) return;
    const target = targetNode();
    if (!target) {
      visible.value = false;
      return;
    }
    const listener = () => {
      visible.value =
        (target === window
          ? window.scrollY || document.documentElement.scrollTop || 0
          : (target as HTMLElement).scrollTop) > Math.max(0, props.threshold);
    };
    target.addEventListener('scroll', listener, { passive: true });
    listener();
    cleanup(() => target.removeEventListener('scroll', listener));
  },
  { flush: 'post' },
);
function scrollToTop() {
  if (!host.value) return;
  const target = targetNode();
  if (!target) return;
  if (host.value.contains(document.activeElement)) {
    const focusTarget =
      target === window
        ? (document.querySelector<HTMLElement>('main,[role="main"]') ?? document.body)
        : (target as HTMLElement);
    const has = focusTarget.hasAttribute('tabindex');
    if (!has) focusTarget.setAttribute('tabindex', '-1');
    focusTarget.focus({ preventScroll: true });
    if (!has) focusTarget.removeAttribute('tabindex');
  }
  target.scrollTo({
    top: 0,
    behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : props.behavior,
  });
}
defineExpose({ scrollToTop, visible });
</script>
<template>
  <neu-scroll-top
    ref="host"
    class="neu-scroll-top-host"
    :class="{ 'neu-scroll-top-host--parent': target === 'parent' }"
    ><button
      v-if="visible"
      class="neu-scroll-top"
      type="button"
      :aria-label="buttonAriaLabel"
      @click="scrollToTop"
      ><slot name="icon"
        ><IconOutlet
          :icon="iconKey"
          :fallback-path="neuStructuralIconPath(iconKey)"
          size="1.125rem"
          v-bind="{ '^size': '1.125rem' }"
          aria-hidden="true" /></slot></button
  ></neu-scroll-top>
</template>
<style lang="scss" src="./neu-scroll-top.component.scss"></style>
