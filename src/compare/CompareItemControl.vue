<script setup lang="ts">
import { computed, inject } from 'vue';
const props = withDefaults(defineProps<{ position?: 'before' | 'after' }>(), { position: 'before' });
import { compareKey } from './context';
const compare = inject(compareKey)!;
const percent = computed(() => compare.valuePercent.value + '%');
</script>
<template>
  <neu-compare-item
    class="neu-compare__item"
    :style="{ '--neu-compare-percent': percent }"
    :data-position="position"
    ><slot
  /></neu-compare-item>
</template>
