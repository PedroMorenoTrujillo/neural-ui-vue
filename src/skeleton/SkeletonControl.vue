<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    variant?: 'text' | 'circle' | 'rect';
    width?: string;
    height?: string;
    borderRadius?: string;
  }>(),
  { variant: 'rect', width: '100%', height: '16px', borderRadius: '' },
);
</script>
<template>
  <neu-skeleton
    class="neu-skeleton"
    :class="'neu-skeleton--' + variant"
    aria-hidden="true"
    :style="{ width, height, borderRadius }"
  />
</template>
<style lang="scss" src="./neu-skeleton.component.scss"></style>
