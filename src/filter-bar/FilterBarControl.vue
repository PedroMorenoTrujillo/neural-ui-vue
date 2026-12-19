<script setup lang="ts">
import { computed } from 'vue';
const props = withDefaults(
  defineProps<{
    filters?: readonly NeuFilterChip[];
    clearable?: boolean;
    clearLabel?: string;
    multi?: boolean;
    ariaLabel?: string;
  }>(),
  { clearable: true, clearLabel: 'Clear all', multi: true, ariaLabel: 'Filters' },
);
import type { NeuFilterChip } from './types';
const emit = defineEmits<{ filterChange: [NeuFilterChip[]] }>();
const active = computed(() => props.filters?.some((c) => c.active));
function toggle(chip: NeuFilterChip) {
  if (!props.filters?.some((c) => c.key === chip.key)) return;
  const next = props.filters.map((c) =>
    props.multi
      ? c.key === chip.key
        ? { ...c, active: !c.active }
        : c
      : { ...c, active: c.key === chip.key ? !c.active : false },
  );
  emit(
    'filterChange',
    next.filter((c) => c.active),
  );
}
function clearAll() {
  if (active.value) emit('filterChange', []);
}
function setActive(keys: readonly string[]) {
  const wanted = new Set(keys);
  emit(
    'filterChange',
    (props.filters ?? []).filter((c) => wanted.has(c.key)).map((c) => ({ ...c, active: true })),
  );
}
defineExpose({ toggle, clearAll, setActive });
</script>
<template>
  <neu-filter-bar
    class="neu-filter-bar"
    :class="{ 'neu-filter-bar--multi': multi }"
    role="group"
    :aria-label="ariaLabel"
    ><div class="neu-filter-bar__chips"
      ><button
        v-for="chip in filters"
        :key="chip.key"
        type="button"
        class="neu-filter-bar__chip"
        :class="{ 'neu-filter-bar__chip--active': chip.active }"
        :aria-pressed="chip.active ?? false"
        @click="toggle(chip)"
        >{{ ' ' + chip.label + ' ' }}</button
      ></div
    ><button
      v-if="clearable && active"
      type="button"
      class="neu-filter-bar__clear"
      :aria-label="clearLabel"
      @click="clearAll"
      >{{ ' ' + clearLabel + ' ' }}</button
    ></neu-filter-bar
  >
</template>
<style lang="scss" src="./neu-filter-bar.component.scss"></style>
