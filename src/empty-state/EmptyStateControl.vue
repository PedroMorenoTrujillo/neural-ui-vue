<script setup lang="ts">
import { computed } from 'vue';
const props = withDefaults(
  defineProps<{
    icon?: string | null;
    iconSize?: string;
    title?: string;
    description?: string;
    actionLabel?: string;
    size?: 'sm' | 'md' | 'lg';
    tone?: 'neutral' | 'info' | 'warning' | 'danger' | 'success';
    density?: 'compact' | 'normal' | 'relaxed';
  }>(),
  {
    icon: 'inbox',
    iconSize: '3rem',
    title: 'Nothing to see here',
    size: 'md',
    tone: 'neutral',
    density: 'normal',
  },
);
import IconOutlet from '../internal/IconOutlet.vue';
import { neuSemanticIconText as text } from '../internal/neu-icon-fallbacks';
import ButtonControl from '../button/ButtonControl.vue';
const emit = defineEmits<{ action: [] }>();
const symbol = computed(() => (props.icon === 'inbox' ? 'empty-inbox' : props.icon));
</script>
<template>
  <neu-empty-state
    class="neu-empty-state"
    :class="[
      'neu-empty-state--' + size,
      'neu-empty-state--' + tone,
      'neu-empty-state--density-' + density,
    ]"
    ><div class="neu-empty-state__inner"
      ><span v-if="symbol" class="neu-empty-state__icon"
        ><IconOutlet
          :icon="symbol"
          :fallback-path="icon === 'inbox' ? 'M4 4h16v16H4z M4 13h5l1 3h4l1-3h5' : null"
          :fallback-text="text(symbol)"
          :size="iconSize"
          aria-hidden="true" /></span
      ><p class="neu-empty-state__title">{{ title }}</p
      ><p v-if="description" class="neu-empty-state__desc">{{ description }}</p
      ><ButtonControl
        v-if="actionLabel"
        v-bind="{ '^tone': 'brand', '^variant': 'solid', '^size': 'md' }"
        @click="emit('action')"
        >{{ ' ' + actionLabel + ' ' }}</ButtonControl
      ></div
    ></neu-empty-state
  >
</template>
<style lang="scss" src="./neu-empty-state.component.scss"></style>
