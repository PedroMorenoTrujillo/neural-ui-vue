<script setup lang="ts">
import { computed } from 'vue';
import IconOutlet from '../internal/IconOutlet.vue';
import type { NeuButtonSize, NeuButtonTone, NeuButtonVariant, NeuButtonIconPosition } from './types';
const props = withDefaults(
  defineProps<{
    type?: 'button' | 'submit' | 'reset';
    tone?: NeuButtonTone;
    variant?: NeuButtonVariant;
    size?: NeuButtonSize;
    disabled?: boolean;
    loading?: boolean;
    fullWidth?: boolean;
    icon?: string | null;
    iconPosition?: NeuButtonIconPosition;
    iconOnly?: boolean;
    ariaLabel?: string;
  }>(),
  { type: 'button', tone: 'brand', variant: 'solid', size: 'md', iconPosition: 'start' },
);
const emit = defineEmits<{ neuClick: [event: MouseEvent] }>();
const isDisabled = computed(() => props.disabled || props.loading);
const hasIcon = computed(() => !!props.icon);
const iconSize = computed(() => ({ sm: '14px', md: '16px', lg: '18px' })[props.size]);
const hostClasses = computed(() => ({
  'neu-button': true,
  ['neu-button--' + props.tone]: true,
  ['neu-button--' + props.variant]: true,
  ['neu-button--' + props.size]: true,
  'neu-button--loading': props.loading,
  'neu-button--disabled': isDisabled.value,
  'neu-button--full-width': props.fullWidth,
  'neu-button--icon-only': props.iconOnly,
}));
defineExpose({ isDisabled, hasIcon, iconSize, hostClasses });
</script>
<template>
  <button
    neu-button=""
    :type="type"
    :class="hostClasses"
    :disabled="isDisabled"
    :title="$attrs.title as string | undefined"
    :aria-disabled="isDisabled"
    :aria-busy="loading"
    :aria-label="ariaLabel || undefined"
    @click="!isDisabled && emit('neuClick', $event)"
  >
    <span v-if="loading" class="neu-button__spinner" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none">
        <circle
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          stroke-width="3"
          stroke-linecap="round"
          stroke-dasharray="31.416"
          stroke-dashoffset="10"
        />
      </svg>
    </span>
    <IconOutlet
      v-if="icon && iconPosition === 'start'"
      :icon="icon"
      :fallback-path="icon === 'add' ? 'M12 4v16M4 12h16' : null"
      :size="iconSize"
      aria-hidden="true"
    />
    <slot />
    <IconOutlet
      v-if="icon && iconPosition === 'end'"
      :icon="icon"
      :fallback-path="icon === 'add' ? 'M12 4v16M4 12h16' : null"
      :size="iconSize"
      aria-hidden="true"
    />
  </button>
</template>
<style lang="scss" src="./neu-button.component.scss"></style>
