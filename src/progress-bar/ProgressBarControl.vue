<script setup lang="ts">
import { computed, inject } from 'vue';
const props = withDefaults(
  defineProps<{
    tone?: 'neutral' | 'brand' | 'success' | 'info' | 'warning' | 'danger';
    size?: 'sm' | 'md' | 'lg';
    value?: number;
    label?: string;
    showValue?: boolean;
    indeterminate?: boolean;
  }>(),
  { tone: 'brand', size: 'md', value: 0 },
);
import { NEURAL_LOCALE } from '../foundation/locale';
const spanish = inject(NEURAL_LOCALE, 'en').toLowerCase().startsWith('es');
const pct = computed(() => (Number.isFinite(props.value) ? Math.min(100, Math.max(0, props.value)) : 0));
</script>
<template>
  <neu-progress-bar
    ><div class="neu-progress" :class="['neu-progress--' + tone, 'neu-progress--' + size]"
      ><div v-if="label || (showValue && !indeterminate)" class="neu-progress__header"
        ><span v-if="label" class="neu-progress__label">{{ label }}</span
        ><span v-else /><span v-if="showValue && !indeterminate" class="neu-progress__value"
          >{{ pct }}%</span
        ></div
      ><div
        class="neu-progress__track"
        role="progressbar"
        :aria-valuenow="indeterminate ? undefined : pct"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-label="label || (spanish ? 'Progreso' : 'Progress')"
        :aria-valuetext="indeterminate ? (spanish ? 'Cargando…' : 'Loading…') : pct + '%'"
        ><div
          class="neu-progress__fill"
          :class="{ 'neu-progress__fill--indeterminate': indeterminate }"
          :style="{ width: indeterminate ? undefined : pct + '%' }" /></div></div
  ></neu-progress-bar>
</template>
<style lang="scss" src="./neu-progress-bar.component.scss"></style>
