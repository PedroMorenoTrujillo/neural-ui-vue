<script setup lang="ts">
import { computed } from 'vue';
const props = withDefaults(
  defineProps<{
    items?: readonly NeuMeterItem[];
    total?: number;
    height?: number;
    rounded?: boolean;
    showLegend?: boolean;
    ariaLabel?: string;
  }>(),
  { total: 0, height: 12, rounded: true, showLegend: true, ariaLabel: 'Meter' },
);
import type { NeuMeterItem } from './types';
const format = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const valid = (n: number) => (Number.isFinite(n) ? Math.max(0, n) : 0);
const used = computed(() =>
  Math.min(
    valid(props.total) || Infinity,
    (props.items ?? []).reduce((sum, item) => sum + valid(item.value), 0),
  ),
);
const capacity = computed(() => valid(props.total) || used.value || 1);
const segments = computed(() => {
  let remaining = capacity.value;
  return (props.items ?? []).map((item) => {
    const value = Math.min(remaining, valid(item.value));
    remaining -= value;
    return { ...item, value, pct: (value / capacity.value) * 100 };
  });
});
</script>
<template>
  <neu-meter-group class="neu-meter-group" :class="{ 'neu-meter-group--rounded': rounded }"
    ><div
      class="neu-meter-group__bar"
      role="meter"
      :style="{ height: height + 'px' }"
      aria-valuemin="0"
      :aria-valuemax="capacity"
      :aria-valuenow="used"
      :aria-label="ariaLabel"
      ><div
        v-for="(item, i) in segments"
        :key="i"
        class="neu-meter-group__segment"
        :style="{ width: item.pct + '%', background: item.color }"
        :title="item.label + ': ' + item.value"
        :data-index="i % 5" /></div
    ><ul v-if="showLegend" class="neu-meter-group__legend" :aria-label="ariaLabel"
      ><li v-for="(item, i) in segments" :key="i" class="neu-meter-group__legend-item"
        ><span
          class="neu-meter-group__legend-dot"
          :style="{ background: item.color }"
          :data-index="i % 5"
        /><span class="neu-meter-group__legend-label">{{ item.label }}</span
        ><span class="neu-meter-group__legend-value">{{ format.format(item.pct) }}%</span></li
      ></ul
    ></neu-meter-group
  >
</template>
<style lang="scss" src="./neu-meter-group.component.scss"></style>
