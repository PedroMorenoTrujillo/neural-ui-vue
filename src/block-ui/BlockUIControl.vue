<script setup lang="ts">
import { ref, watch } from 'vue';
const props = withDefaults(
  defineProps<{ blocked?: boolean; message?: string; variant?: 'default' | 'light' | 'dark' }>(),
  { variant: 'default' },
);
const host = ref<HTMLElement>();
watch(
  [host, () => props.blocked],
  ([el, blocked], _, cleanup) => {
    if (!blocked || !el?.parentElement) return;
    const marker = 'data-neu-block-ui-inert';
    const siblings = new Map<HTMLElement, boolean>();
    for (const sibling of el.parentElement.children) {
      if (!(sibling instanceof HTMLElement) || sibling === el) continue;
      siblings.set(sibling, !sibling.hasAttribute(marker) && sibling.hasAttribute('inert'));
      sibling.setAttribute('inert', '');
      sibling.setAttribute(marker, '');
    }
    cleanup(() => {
      for (const [element, wasInert] of siblings) {
        if (!wasInert) element.removeAttribute('inert');
        element.removeAttribute(marker);
      }
    });
  },
  { flush: 'post' },
);
</script>
<template>
  <neu-block-ui
    ref="host"
    class="neu-block-ui"
    :class="'neu-block-ui--' + variant"
    :aria-busy="blocked"
    :aria-hidden="!blocked"
    ><div v-if="blocked" class="neu-block-ui__overlay" role="status" aria-live="polite"
      ><div class="neu-block-ui__content"
        ><span class="neu-block-ui__spinner" aria-hidden="true" /><span
          v-if="message"
          class="neu-block-ui__message"
          >{{ message }}</span
        ></div
      ></div
    ></neu-block-ui
  >
</template>
<style lang="scss" src="./neu-block-ui.component.scss"></style>
