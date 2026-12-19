<script setup lang="ts">
const props = withDefaults(defineProps<{ label?: string; orientation?: 'vertical' | 'horizontal' }>(), {
  orientation: 'horizontal',
});
</script>
<template>
  <neu-divider
    ><div
      class="neu-divider"
      :class="{ 'neu-divider--vertical': orientation === 'vertical', 'neu-divider--has-label': !!label }"
      role="separator"
      :aria-orientation="orientation"
      ><span v-if="label" class="neu-divider__label">{{ label }}</span></div
    ></neu-divider
  >
</template>
<style src="./divider.css"></style>
