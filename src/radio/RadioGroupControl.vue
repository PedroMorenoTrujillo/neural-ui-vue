<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue';
const props = withDefaults(
  defineProps<{
    name?: string;
    disabled?: boolean;
    readonly?: boolean;
    hidden?: boolean;
    invalid?: boolean;
    pending?: boolean;
    touched?: boolean;
    dirty?: boolean;
    required?: boolean;
    errors?: readonly unknown[];
    direction?: 'row' | 'column';
    ariaLabel?: string;
    compareWith?: Comparator;
  }>(),
  { direction: 'column', compareWith: Object.is },
);
import { provide } from 'vue';
import { useNeuId } from '../internal/id';
import { radioGroup, type RadioItem, type Comparator } from './group';
const value = defineModel<{} | null>('value', { default: null });
const emit = defineEmits<{ touch: [] }>();
const generated = useNeuId('neu-radio-group-');
const groupName = computed(() => props.name || generated);
const host = ref<HTMLElement>();
const hasError = computed(() => !!(props.invalid || props.errors?.length));
const items = shallowRef<RadioItem[]>([]);
const enabled = computed(() => items.value.filter((r) => !r.disabled()));
function isSelected(candidate: unknown) {
  return value.value !== null && props.compareWith(value.value, candidate);
}
function select(candidate: unknown) {
  if (!props.disabled && !props.readonly && !isSelected(candidate)) value.value = candidate ?? null;
}
function active() {
  return enabled.value.find((item) => isSelected(item.value())) ?? enabled.value[0];
}
function focus(options?: FocusOptions) {
  active()?.focus(options);
}
function move(item: RadioItem, key: string) {
  const list = enabled.value;
  if (!list.length || props.disabled) return;
  const i = Math.max(0, list.indexOf(item));
  const target =
    key === 'Home'
      ? 0
      : key === 'End'
        ? list.length - 1
        : (i + list.length + (['ArrowLeft', 'ArrowUp'].includes(key) ? -1 : 1)) % list.length;
  list[target].focus();
  select(list[target].value());
}
function leave(e: FocusEvent) {
  if (!(e.relatedTarget instanceof Node && host.value?.contains(e.relatedTarget))) emit('touch');
}
provide(radioGroup, {
  name: groupName,
  disabled: () => props.disabled,
  readonly: () => props.readonly,
  isSelected,
  select,
  move,
  register(item) {
    items.value = [...items.value, item];
    return () => {
      items.value = items.value.filter((i) => i !== item);
    };
  },
  tabIndex: (item) => (active() === item ? 0 : -1),
});
defineExpose({ groupName, hasError, select, isSelected, focus, reset() {} });
</script>
<template>
  <neu-radio-group
    ref="host"
    class="neu-radio-group"
    role="radiogroup"
    :class="{ 'neu-radio-group--row': direction === 'row' }"
    :hidden="hidden"
    :aria-disabled="disabled || undefined"
    :aria-readonly="readonly || undefined"
    :aria-required="required || undefined"
    :aria-invalid="hasError || undefined"
    :aria-busy="pending || undefined"
    :aria-label="ariaLabel || undefined"
    @focusout="leave"
    ><slot
  /></neu-radio-group>
</template>
<style lang="scss" src="./neu-radio.component.scss"></style>
