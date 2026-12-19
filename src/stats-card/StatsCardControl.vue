<script setup lang="ts">
import { computed } from 'vue';
const props = withDefaults(
  defineProps<{
    icon?: string | null;
    title?: string;
    value?: string;
    change?: string;
    trend?: 'up' | 'down' | 'neutral';
    label?: string;
  }>(),
  { trend: 'neutral' },
);
import IconOutlet from '../internal/IconOutlet.vue';
import {
  neuStructuralIconPath as path,
  neuSemanticIconText as text,
} from '../internal/neu-icon-fallbacks';
const trendKey = computed(
  () => ({ up: 'trend-up', down: 'trend-down', neutral: 'neutral-trend' })[props.trend],
);
</script>
<template>
  <neu-stats-card class="neu-stats-card"
    ><div class="neu-stats-card__inner"
      ><div class="neu-stats-card__header"
        ><span v-if="icon" class="neu-stats-card__icon"
          ><IconOutlet
            :icon="icon"
            :fallback-path="path(icon)"
            :fallback-text="text(icon)"
            size="1.125rem"
            v-bind="{ '^size': '1.125rem' }"
            aria-hidden="true" /></span
        ><span class="neu-stats-card__title">{{ title }}</span></div
      ><div class="neu-stats-card__value">{{ value }}</div
      ><div class="neu-stats-card__footer"
        ><span v-if="change" class="neu-stats-card__change" :class="'neu-stats-card__change--' + trend"
          ><IconOutlet
            :icon="trendKey"
            :fallback-path="path(trendKey)"
            :fallback-text="text(trendKey)"
            size="0.875rem"
            v-bind="{ '^size': '0.875rem' }"
            aria-hidden="true"
          />{{ ' ' + change + ' ' }}</span
        ><span v-if="label" class="neu-stats-card__label">{{ label }}</span
        ><slot /></div></div
  ></neu-stats-card>
</template>
<style lang="scss" src="./neu-stats-card.component.scss"></style>
