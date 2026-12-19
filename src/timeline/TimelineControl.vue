<script setup lang="ts">
import { computed } from 'vue';
const props = withDefaults(
  defineProps<{
    items?: readonly NeuTimelineItem[];
    align?: 'left' | 'right' | 'alternate';
    density?: 'compact' | 'normal' | 'relaxed';
    reverse?: boolean;
    ariaLabel?: string;
  }>(),
  { align: 'left', density: 'normal' },
);
import type { NeuTimelineItem } from './types';
const list = computed(() => (props.reverse ? [...(props.items ?? [])].reverse() : (props.items ?? [])));
</script>
<template>
  <neu-timeline
    ><ol
      class="neu-timeline"
      :class="{
        'neu-timeline--right': align === 'right',
        'neu-timeline--alternate': align === 'alternate',
        'neu-timeline--density-compact': density === 'compact',
        'neu-timeline--density-relaxed': density === 'relaxed',
      }"
      :aria-label="ariaLabel || undefined"
      ><li
        v-for="(item, i) in list"
        :key="item.id ?? i"
        class="neu-timeline__item"
        :class="{ 'neu-timeline__item--last': i === list.length - 1 }"
        ><div class="neu-timeline__axis"
          ><div class="neu-timeline__dot" :class="'neu-timeline__dot--' + (item.tone ?? 'neutral')"
            ><slot name="marker" :item="item"
              ><svg
                v-if="item.icon"
                class="neu-timeline__dot-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                aria-hidden="true"
              >
                <path :d="item.icon" /></svg></slot></div
          ><div v-if="i !== list.length - 1" class="neu-timeline__line" /></div
        ><div class="neu-timeline__content"
          ><slot name="item" :item="item" :index="i"
            ><div class="neu-timeline__header"
              ><span class="neu-timeline__title">{{ item.title }}</span
              ><span v-if="item.time" class="neu-timeline__time">{{ item.time }}</span></div
            ><p v-if="item.description" class="neu-timeline__desc">{{ item.description }}</p></slot
          ></div
        ></li
      ></ol
    ></neu-timeline
  >
</template>
<style lang="scss" src="./neu-timeline.component.scss"></style>
