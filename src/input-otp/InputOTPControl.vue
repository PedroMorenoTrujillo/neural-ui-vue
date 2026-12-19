<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    disabled?: boolean;
    hidden?: boolean;
    invalid?: boolean;
    pending?: boolean;
    touched?: boolean;
    dirty?: boolean;
    required?: boolean;
    readonly?: boolean;
    name?: string;
    inputId?: string;
    errors?: readonly unknown[];
    minLength?: number;
    maxLength?: number;
    length?: number;
    type?: 'numeric' | 'alphanumeric';
    ariaLabel?: string;
  }>(),
  { name: '', length: 6, type: 'numeric', ariaLabel: 'One-time code' },
);
import { ref, computed, inject } from 'vue';
import { vLiveValue } from '../internal/native-state';
import { useNeuId } from '../internal/id';

import { NEURAL_LOCALE } from '../foundation/locale';
const applicationLocale = inject(NEURAL_LOCALE, 'en');
const generated = useNeuId('neu-input-otp-');
const id = computed(() => props.inputId ?? generated);
const emit = defineEmits<{ touch: []; completed: [string] }>();
const model = defineModel<string>('value', { default: '' });
const host = ref<HTMLElement>();

const cells = computed(() => Array.from({ length: props.length }));
const paddedDigits = computed(() => {
  const current = normalize(model.value);
  return Array.from({ length: props.length }, (_, index) => current[index] ?? '');
});
const hasError = computed(() => props.invalid || (props.errors ?? []).length > 0);
const hostClasses = computed(() => ({
  'neu-input-otp': true,
  [`neu-input-otp--len-${props.length}`]: true,
  'neu-input-otp--disabled': props.disabled,
}));

function onCellInput(event: Event, index: number): void {
  const input = event.target as HTMLInputElement;
  if (props.disabled || props.readonly) {
    input.value = paddedDigits.value[index];
    return;
  }
  const char = sanitize(input.value.slice(-1));
  const current = normalize(model.value);
  const target = Math.min(index, current.length);
  const next = normalize(`${current.slice(0, target)}${char}${current.slice(target + 1)}`);
  // A skipped empty cell appends at the first gap. Restore the cell that
  // actually received native input, even if its bound value stays empty.
  input.value = next[index] ?? '';
  commitUserValue(next);
  if (char && target < props.length - 1) focusCell(target + 1);
}

function onKeyDown(event: KeyboardEvent, index: number): void {
  if (event.key === 'Backspace') {
    if (props.disabled || props.readonly) return;
    const current = normalize(model.value);
    const target = current[index] ? index : Math.max(0, index - 1);
    if (!current[target]) return;
    event.preventDefault();
    const next = `${current.slice(0, target)}${current.slice(target + 1)}`;
    commitUserValue(next);
    focusCell(target);
    return;
  }
  if (event.key === 'ArrowLeft' && index > 0) {
    event.preventDefault();
    focusCell(index - 1);
  } else if (event.key === 'ArrowRight' && index < props.length - 1) {
    event.preventDefault();
    focusCell(index + 1);
  } else if (event.key === 'Home') {
    event.preventDefault();
    focusCell(0);
  } else if (event.key === 'End') {
    event.preventDefault();
    focusCell(props.length - 1);
  }
}

function onPaste(event: ClipboardEvent, index: number): void {
  if (props.disabled || props.readonly) return;
  event.preventDefault();
  const pasted = normalize(event.clipboardData?.getData('text') ?? '');
  const current = normalize(model.value);
  const next = normalize(`${current.slice(0, index)}${pasted}${current.slice(index + pasted.length)}`);
  commitUserValue(next);
  focusCell(Math.min(index + Math.max(pasted.length, 1), props.length) - 1);
}

function onFocus(index: number): void {
  host.value!.querySelectorAll('input')[index]?.select();
}

function onGroupFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget;
  if (next instanceof Node && host.value!.contains(next)) return;
  emit('touch');
}

function clear(): void {
  if (props.disabled || props.readonly) return;
  commitUserValue('');
  focusCell(0);
}

function focus(options?: FocusOptions): void {
  const index = Math.min(normalize(model.value).length, props.length - 1);
  host.value!.querySelectorAll('input')[Math.max(0, index)]?.focus(options);
}

function reset(): void {}

function cellLabel(index: number): string {
  return applicationLocale.toLowerCase().startsWith('es')
    ? `${props.type === 'numeric' ? 'Dígito' : 'Carácter'} ${index + 1} de ${props.length}`
    : `${props.type === 'numeric' ? 'Digit' : 'Character'} ${index + 1} of ${props.length}`;
}

function commitUserValue(next: string): void {
  const normalized = normalize(next);
  const previous = normalize(model.value);
  if (normalized === previous) return;
  model.value = normalized;
  if (normalized.length === props.length) emit('completed', normalized);
}

function normalize(value: string): string {
  return [...(typeof value === 'string' ? value : '')]
    .map((char) => sanitize(char))
    .filter(Boolean)
    .join('')
    .slice(0, Math.max(0, props.length));
}

function sanitize(char: string): string {
  if (!char) return '';
  return props.type === 'numeric' ? (/\d/.test(char) ? char : '') : /[a-z0-9]/i.test(char) ? char : '';
}

function focusCell(index: number): void {
  host.value!.querySelectorAll('input')[index]?.focus();
}

defineExpose({ focus, reset, hasError, clear });
</script>
<template>
  <neu-input-otp
    ref="host"
    :class="hostClasses"
    :hidden="hidden"
    role="group"
    @focusout="onGroupFocusOut"
    :aria-label="ariaLabel"
    :aria-invalid="hasError || undefined"
    :aria-disabled="disabled || undefined"
    :aria-busy="pending || undefined"
    ><input
      v-for="(_, i) in cells"
      :key="i"
      class="neu-input-otp__cell"
      type="text"
      :inputmode="type === 'numeric' ? 'numeric' : 'text'"
      autocomplete="one-time-code"
      maxlength="1"
      :id="id + '_' + i"
      :name.attr="i === 0 && name ? name : undefined"
      v-live-value="paddedDigits[i]"
      :disabled="disabled"
      :readonly="readonly"
      :required="required"
      :aria-label="cellLabel(i)"
      :aria-invalid="hasError || undefined"
      :class="{ 'neu-input-otp__cell--filled': !!paddedDigits[i] }"
      @input="onCellInput($event, i)"
      @keydown="onKeyDown($event, i)"
      @paste="onPaste($event, i)"
      @focus="onFocus(i)"
  /></neu-input-otp>
</template>
<style lang="scss" src="./neu-input-otp.component.scss"></style>
