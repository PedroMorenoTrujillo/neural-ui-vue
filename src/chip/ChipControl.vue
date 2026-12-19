<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    tone?: 'neutral' | 'brand' | 'success' | 'info' | 'warning' | 'danger';
    size?: 'sm' | 'md';
    selected?: boolean;
    removable?: boolean;
    disabled?: boolean;
    removeAriaLabel?: string;
  }>(),
  { tone: 'neutral', size: 'md', removeAriaLabel: 'Remove' },
);
const emit = defineEmits<{ selectedChange: [boolean]; removed: [] }>();
function toggle() {
  if (!props.disabled && !props.removable) emit('selectedChange', !props.selected);
}
function space(event: KeyboardEvent) {
  if (!props.removable) event.preventDefault();
  toggle();
}
</script>
<template>
  <neu-chip
    class="neu-chip"
    :class="[
      'neu-chip--' + tone,
      'neu-chip--' + size,
      {
        'neu-chip--selected': selected,
        'neu-chip--removable': removable,
        'neu-chip--disabled': disabled,
      },
    ]"
    :role="removable ? 'group' : 'button'"
    :aria-pressed="removable ? undefined : selected"
    :aria-disabled="disabled || undefined"
    :tabindex="removable ? undefined : disabled ? -1 : 0"
    @click="toggle"
    @keydown.space="space"
    @keydown.enter="toggle"
    ><slot /><button
      v-if="removable"
      class="neu-chip__remove"
      type="button"
      :disabled="disabled"
      @click.stop="!disabled && emit('removed')"
      :aria-label="removeAriaLabel"
      ><svg
        width="10"
        height="10"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" /></svg></button
  ></neu-chip>
</template>
<style lang="scss" src="./neu-chip.component.scss"></style>
