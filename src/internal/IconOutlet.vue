<script setup lang="ts">
import { computed, inject } from 'vue';
import { NEU_ICON_RESOLVER } from '../foundation/icons';
const props = withDefaults(
  defineProps<{
    icon: string;
    size?: string | number;
    strokeWidth?: number;
    label?: string | null;
    fallbackPath?: string | null;
    fallbackText?: string | null;
  }>(),
  { size: '1em', strokeWidth: 2, label: null },
);
const resolve = inject(NEU_ICON_RESOLVER, null);
const rendered = computed(() =>
  resolve?.({ key: props.icon, size: props.size, strokeWidth: props.strokeWidth, label: props.label }),
);
const visible = computed(() => !!(rendered.value || props.fallbackPath || props.fallbackText));
const side = computed(() => (typeof props.size === 'number' ? props.size + 'px' : props.size));
</script>
<template>
  <neu-icon-outlet
    :style="{ width: side, height: side, display: visible ? undefined : 'none' }"
    :role="visible && label ? 'img' : undefined"
    :aria-label="visible ? label : undefined"
  >
    <component v-if="rendered" :is="rendered.component" v-bind="rendered.inputs" />
    <svg v-else-if="fallbackPath" viewBox="0 0 24 24" aria-hidden="true" :stroke-width="strokeWidth">
      <path :d="fallbackPath" />
    </svg>
    <span v-else-if="fallbackText" aria-hidden="true">{{ fallbackText }}</span>
  </neu-icon-outlet>
</template>
<style scoped src="./icon-outlet.css"></style>
