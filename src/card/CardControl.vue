<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    padding?: 'none' | 'sm' | 'md' | 'lg';
    hoverable?: boolean;
    bordered?: boolean;
    flat?: boolean;
  }>(),
  { padding: 'md' },
);
</script>
<template>
  <neu-card
    class="neu-card"
    :class="{ 'neu-card--hoverable': hoverable, 'neu-card--bordered': bordered, 'neu-card--flat': flat }"
    ><div class="neu-card__inner"
      ><div class="neu-card__header"><slot name="header" /></div
      ><div class="neu-card__body" :class="'neu-card__body--' + padding"><slot /></div
      ><div class="neu-card__footer"><slot name="footer" /></div></div
  ></neu-card>
</template>
<style lang="scss" src="./neu-card.component.scss"></style>
