<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    tone?: 'neutral' | 'success' | 'info' | 'warning' | 'danger';
    variant?: 'soft' | 'solid';
    value?: string | number | null;
    icon?: string | null;
    rounded?: boolean;
    ariaLabel?: string;
  }>(),
  { tone: 'neutral', variant: 'soft' },
);
import IconOutlet from '../internal/IconOutlet.vue';
</script>
<template>
  <neu-tag
    class="neu-tag"
    :class="['neu-tag--' + tone, 'neu-tag--' + variant, { 'neu-tag--rounded': rounded }]"
    :role="ariaLabel ? 'img' : undefined"
    :aria-label="ariaLabel || undefined"
    ><template v-if="value != null"
      ><slot name="icon"
        ><IconOutlet
          v-if="icon"
          class="neu-tag__icon"
          :icon="icon"
          size="1em"
          v-bind="{ '^size': '1em' }"
          aria-hidden="true" /></slot
      ><span class="neu-tag__label">{{ value }}</span></template
    ><slot v-else
  /></neu-tag>
</template>
<style lang="scss" src="./neu-tag.component.scss"></style>
