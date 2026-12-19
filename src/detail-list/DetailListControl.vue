<script setup lang="ts">
import { computed } from 'vue';
const props = withDefaults(defineProps<{ columns?: number; ariaLabel?: string }>(), { columns: 2 });
const count = computed(() =>
  Number.isFinite(props.columns) ? Math.min(4, Math.max(1, Math.round(props.columns))) : 2,
);
</script>
<template>
  <neu-detail-list
    ><dl :aria-label="ariaLabel || undefined" :style="{ '--neu-detail-columns': count }"><slot /></dl
  ></neu-detail-list>
</template>
<style scoped src="./detail-list.css"></style>
