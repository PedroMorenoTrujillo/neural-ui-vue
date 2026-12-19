<script setup lang="ts" generic="T, V = unknown">
import { computed, ref } from 'vue';
const props = withDefaults(
  defineProps<{
    options?: readonly T[];
    optionLabel?: NeuOptionLabelAccessor<T> | null;
    optionValue?: NeuOptionValueAccessor<T, V>;
    optionDisabled?: NeuOptionDisabledAccessor<T> | null;
    compareWith?: NeuOptionCompareWith<V>;
    mode?: 'multiple' | 'single';
    deselectable?: boolean;
    size?: 'sm' | 'md' | 'lg';
    disabled?: boolean;
    readonly?: boolean;
    hidden?: boolean;
    invalid?: boolean;
    pending?: boolean;
    touched?: boolean;
    dirty?: boolean;
    required?: boolean;
    errors?: readonly unknown[];
  }>(),
  { compareWith: Object.is, mode: 'single', deselectable: true, size: 'md' },
);
import IconOutlet from '../internal/IconOutlet.vue';
import {
  resolveNeuOptionDisabled,
  resolveNeuOptionLabel,
  resolveNeuOptionValue,
  type NeuOptionLabelAccessor,
  type NeuOptionValueAccessor,
  type NeuOptionDisabledAccessor,
  type NeuOptionCompareWith,
  type NeuOptionActivatedEvent,
} from '../option-api/neu-option-api';
const emit = defineEmits<{ optionActivated: [NeuOptionActivatedEvent<T, V>]; touch: [] }>();
const model = defineModel<V | readonly V[] | null>('value', { default: null });
const host = ref<HTMLElement>(),
  multiple = computed(() => props.mode === 'multiple'),
  list = computed(() => props.options ?? []);
const _isDisabled = computed(() => props.disabled);

const groupClasses = computed(() => ({
  'neu-toggle-group': true,
  [`neu-toggle-group--${props.size}`]: true,
  'neu-toggle-group--disabled': _isDisabled.value,
}));

function isSelected(value: V): boolean {
  const v = model.value;
  if (multiple.value) {
    return (
      Array.isArray(v) && (v as readonly V[]).some((selected) => props.compareWith(selected, value))
    );
  }
  const current = v as V | null;
  return current !== null && props.compareWith(current, value);
}

function toggle(opt: T, originalEvent?: Event): void {
  if (isOptionDisabled(opt) || _isDisabled.value || props.readonly) return;

  const value = optionValueOf(opt);

  let next: V | V[] | null;

  if (multiple.value) {
    const current: readonly V[] = Array.isArray(model.value) ? (model.value as readonly V[]) : [];
    const idx = current.findIndex((selected) => props.compareWith(selected, value));
    next = idx >= 0 ? current.filter((_, i) => i !== idx) : [...current, value];
  } else {
    next = isSelected(value) && props.deselectable ? null : value;
  }

  const committed = Array.isArray(next) ? [...next] : next;
  model.value = committed as V | readonly V[] | null;
  if (originalEvent)
    emit('optionActivated', {
      option: opt,
      value,
      source: originalEvent.type.startsWith('key') ? 'keyboard' : 'pointer',
      originalEvent,
    });
}

function optionLabelOf(option: T): string {
  return resolveNeuOptionLabel(option, props.optionLabel);
}

function optionValueOf(option: T): V {
  return resolveNeuOptionValue<T, V>(option, props.optionValue);
}

function isOptionDisabled(option: T): boolean {
  return resolveNeuOptionDisabled(option, props.optionDisabled);
}

function optionIconOf(option: T): string | null {
  if (typeof option !== 'object' || option === null || !('icon' in option)) return null;
  const icon = (option as { icon?: unknown }).icon;
  return typeof icon === 'string' ? (icon as string) : null;
}

function tabIndexFor(option: T): number {
  if (isOptionDisabled(option) || _isDisabled.value) return -1;
  const enabled = list.value.filter((candidate) => !isOptionDisabled(candidate));
  const selected = enabled.find((candidate) => isSelected(optionValueOf(candidate)));
  return (selected ?? enabled[0]) === option ? 0 : -1;
}

function onKeydown(event: KeyboardEvent, option: T): void {
  const enabled = list.value.filter((candidate) => !isOptionDisabled(candidate));
  if (!enabled.length) return;
  const current = Math.max(0, enabled.indexOf(option));
  let next = current;
  if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = enabled.length - 1;
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp')
    next = (current - 1 + enabled.length) % enabled.length;
  else if (event.key === 'ArrowRight' || event.key === 'ArrowDown')
    next = (current + 1) % enabled.length;
  else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    toggle(option, event);
    return;
  } else return;
  event.preventDefault();
  host.value
    ?.querySelectorAll<HTMLButtonElement>('.neu-toggle-group__btn')
    [enabled.indexOf(enabled[next])]?.focus();
}

function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget;
  if (next instanceof Node && host.value?.contains(next)) return;
  emit('touch');
}

function focus(options?: FocusOptions): void {
  if (_isDisabled.value) return;
  host.value?.querySelector<HTMLButtonElement>('.neu-toggle-group__btn:not(:disabled)')?.focus(options);
}

function reset(): void {}
defineExpose({
  multiple,
  groupClasses,
  isSelected,
  toggle,
  optionLabelOf,
  optionValueOf,
  isOptionDisabled,
  optionIconOf,
  tabIndexFor,
  onKeydown,
  onFocusOut,
  focus,
  reset,
});
</script>
<template>
  <neu-toggle-button-group
    ref="host"
    class="neu-toggle-group-host"
    :hidden="hidden"
    @focusout="onFocusOut"
    ><div :class="groupClasses" role="group" :aria-disabled="_isDisabled || undefined"
      ><button
        v-for="opt in list"
        :key="optionValueOf(opt) as PropertyKey"
        type="button"
        class="neu-toggle-group__btn"
        :class="{
          'neu-toggle-group__btn--active': isSelected(optionValueOf(opt)),
          'neu-toggle-group__btn--disabled': isOptionDisabled(opt) || _isDisabled,
        }"
        :aria-pressed="isSelected(optionValueOf(opt))"
        :disabled="isOptionDisabled(opt) || _isDisabled"
        :tabindex="tabIndexFor(opt)"
        @click="toggle(opt, $event)"
        @keydown="onKeydown($event, opt)"
        ><slot name="item" :option="opt" :selected="isSelected(optionValueOf(opt))"
          ><IconOutlet
            v-if="optionIconOf(opt)"
            :icon="optionIconOf(opt)!"
            size="16px"
            v-bind="{ '^size': '16px' }"
            :stroke-width="2"
          />{{ ' ' + optionLabelOf(opt) + ' ' }}</slot
        ></button
      ></div
    ></neu-toggle-button-group
  >
</template>
<style lang="scss" src="./neu-toggle-button-group.component.scss"></style>
