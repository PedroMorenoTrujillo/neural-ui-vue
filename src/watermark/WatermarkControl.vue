<script setup lang="ts">
import { computed } from 'vue';
const props = withDefaults(
  defineProps<{ text: string; rotation?: number; opacity?: number; spacing?: number }>(),
  { rotation: -24, opacity: 0.16, spacing: 240 },
);
import { useNeuId } from '../internal/id';
const pattern = useNeuId('neu-watermark-');
const tile = computed(() => (Number.isFinite(props.spacing) ? Math.max(64, props.spacing) : 240));
const angle = computed(() => (Number.isFinite(props.rotation) ? props.rotation % 360 : 0));
const alpha = computed(() =>
  Number.isFinite(props.opacity) ? Math.max(0, Math.min(1, props.opacity)) : 0.16,
);
</script>
<template>
  <neu-watermark
    ><slot /><svg
      v-if="text"
      aria-hidden="true"
      focusable="false"
      width="100%"
      height="100%"
      :style="{ opacity: alpha }"
    >
      <defs>
        <pattern :id="pattern" patternUnits="userSpaceOnUse" :width="tile" :height="tile / 2">
          <text
            text-anchor="middle"
            dominant-baseline="central"
            :x="tile / 2"
            :y="tile / 4"
            :transform="'rotate(' + angle + ' ' + tile / 2 + ' ' + tile / 4 + ')'"
            fill="currentColor"
          >
            {{ ' ' + text + ' ' }}
          </text>
        </pattern>
      </defs>
      <rect width="100%" height="100%" :fill="'url(#' + pattern + ')'" /></svg
  ></neu-watermark>
</template>
<style scoped src="./watermark.css"></style>
