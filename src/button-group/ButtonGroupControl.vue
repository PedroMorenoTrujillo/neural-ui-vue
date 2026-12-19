<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    orientation?: 'horizontal' | 'vertical';
    fluid?: boolean;
    ariaLabel?: string;
    ariaLabelledBy?: string;
  }>(),
  { orientation: 'horizontal' },
);
</script>
<template>
  <neu-button-group class="neu-button-group-host"
    ><div
      class="neu-button-group"
      :class="['neu-button-group--' + orientation, { 'neu-button-group--fluid': fluid }]"
      role="group"
      :aria-label="ariaLabel || undefined"
      :aria-labelledby="ariaLabelledBy || undefined"
      ><slot /></div
  ></neu-button-group>
</template>
<style lang="scss" src="./neu-button-group.component.scss"></style>
