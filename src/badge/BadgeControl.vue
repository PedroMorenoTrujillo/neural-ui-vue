<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    tone?: 'neutral' | 'success' | 'info' | 'warning' | 'danger';
    variant?: 'soft' | 'outline';
    size?: 'sm' | 'md';
    dot?: boolean;
    pill?: boolean;
  }>(),
  { tone: 'neutral', variant: 'soft', size: 'md', pill: true },
);
</script>
<template>
  <neu-badge
    class="neu-badge"
    :class="[
      'neu-badge--' + tone,
      'neu-badge--' + variant,
      'neu-badge--' + size,
      { 'neu-badge--dot': dot, 'neu-badge--pill': pill },
    ]"
    ><span v-if="dot" class="neu-badge__dot" aria-hidden="true" /><slot
  /></neu-badge>
</template>
<style lang="scss" src="./neu-badge.component.scss"></style>
