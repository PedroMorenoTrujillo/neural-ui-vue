<script setup lang="ts">
import { computed, inject } from 'vue';
import { compareKey } from './context';
const compare = inject(compareKey)!;
const percent = computed(() => compare.valuePercent.value + '%');
</script>
<template>
  <neu-compare-indicator class="neu-compare__indicator" :style="{ '--neu-compare-percent': percent }"
    ><slot
  /></neu-compare-indicator>
</template>
