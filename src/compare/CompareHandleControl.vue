<script setup lang="ts">
import { vLiveValue } from '../internal/native-state';
import { computed, inject } from 'vue';
const props = withDefaults(defineProps<{ ariaLabel?: string; ariaLabelledBy?: string }>(), {
  ariaLabel: 'Compare position',
});
import { compareKey } from './context';
const compare = inject(compareKey)!;
const percent = computed(() => compare.valuePercent.value + '%');
</script>
<template>
  <neu-compare-handle class="neu-compare__handle" :style="{ '--neu-compare-percent': percent }"
    ><input
      class="neu-compare__input"
      type="range"
      :min="compare.props.min"
      :max="compare.props.max"
      :step="compare.props.step"
      v-live-value="compare.currentValue.value"
      :disabled="compare.props.disabled"
      :aria-label="ariaLabel || undefined"
      :aria-labelledby="ariaLabelledBy || undefined"
      :aria-orientation="compare.props.orientation"
      @keydown="compare.onHandleKeyDown"
      @input="compare.onInputChange" /><slot
  /></neu-compare-handle>
</template>
