<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    tone?: 'neutral' | 'brand' | 'success' | 'info' | 'warning' | 'danger';
    color?: string;
    strokeWidth?: string;
    size?: string;
    animationDuration?: string;
    label?: string;
    ariaLabel?: string;
  }>(),
  { tone: 'brand', strokeWidth: '4', size: '40px', animationDuration: '1s', ariaLabel: 'Loading...' },
);
</script>
<template>
  <neu-spinner class="neu-spinner-host" role="status" aria-live="polite"
    ><svg
      class="neu-spinner"
      :class="'neu-spinner--' + tone"
      :style="{ width: size, height: size, animationDuration }"
      viewBox="25 25 50 50"
      aria-hidden="true"
    >
      <circle
        class="neu-spinner__track"
        cx="50"
        cy="50"
        r="20"
        fill="none"
        :stroke-width="strokeWidth"
      />
      <circle
        class="neu-spinner__arc"
        cx="50"
        cy="50"
        r="20"
        fill="none"
        :stroke-width="strokeWidth"
        :style="{ stroke: color || undefined }"
      /></svg
    ><span v-if="label" class="neu-spinner__label">{{ label }}</span
    ><span v-else class="neu-spinner__sr-only">{{ ariaLabel }}</span></neu-spinner
  >
</template>
<style lang="scss" src="./neu-spinner.component.scss"></style>
