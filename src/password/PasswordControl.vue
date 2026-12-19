<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    label?: string;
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
    pattern?: readonly RegExp[];
    placeholder?: string;
    floatingLabel?: boolean;
    autocomplete?: string;
    toggleable?: boolean;
    showStrength?: boolean;
    showLabel?: string;
    hideLabel?: string;
  }>(),
  {
    label: '',
    name: '',
    placeholder: '',
    autocomplete: 'current-password',
    toggleable: true,
    showLabel: 'Show',
    hideLabel: 'Hide',
  },
);
import { ref, computed, onMounted } from 'vue';
import { vLiveValue } from '../internal/native-state';
import { useNeuId } from '../internal/id';

const generated = useNeuId('neu-password-');
const id = computed(() => props.inputId ?? generated);
const emit = defineEmits<{ touch: [] }>();
const model = defineModel<string>('value', { default: '' });
const host = ref<HTMLElement>();
const nativeInput = ref<HTMLInputElement>();

const visible = ref(false);
const focused = ref(false);
const displayValue = computed(() => (typeof model.value === 'string' ? model.value : ''));
const hasValue = computed(() => displayValue.value.length > 0);
const hasError = computed(() => props.invalid || (props.errors ?? []).length > 0);
const strength = computed(() => {
  const value = displayValue.value;
  return [value.length >= 8, /[A-Z]/.test(value), /\d/.test(value), /\W/.test(value)].filter(Boolean)
    .length;
});
const nativePattern = computed(() => {
  const patterns = props.pattern ?? [];
  return patterns.length === 1 ? patterns[0].source : null;
});

function setValue(value: string): void {
  if (props.disabled || props.readonly) return;
  model.value = value;
}

function toggleVisibility(): void {
  if (!props.disabled) visible.value = !visible.value;
}

function onBlur(event: FocusEvent): void {
  focused.value = false;
  const next = event.relatedTarget;
  if (next instanceof Node && host.value!.contains(next)) return;
  emit('touch');
}

function onAnimationStart(event: AnimationEvent): void {
  if (event.animationName === 'neu-autofill-start') syncNativeValue();
}

/** Synchronises credential-manager autofill with the public value model. */
function syncNativeValue(): void {
  if (props.disabled || props.readonly) return;
  const value = nativeInput.value!.value;
  if (value !== model.value) model.value = value;
}

function focus(options?: FocusOptions): void {
  nativeInput.value!.focus(options);
}

function reset(): void {
  visible.value = false;
  focused.value = false;
}
onMounted(() =>
  queueMicrotask(() => {
    if (nativeInput.value?.value) syncNativeValue();
  }),
);
defineExpose({
  focus,
  reset,
  hasError,
  toggleVisibility,
  setValue,
  syncNativeValue,
  strength,
  hasValue,
  visible,
});
</script>
<template>
  <neu-password ref="host" class="neu-password" :hidden="hidden"
    ><label v-if="!floatingLabel && label" class="neu-password__label" :for="id">{{ label }}</label
    ><div
      class="neu-password__wrap"
      :class="{
        'neu-password__wrap--focused': focused,
        'neu-password__wrap--has-value': hasValue,
        'neu-password__wrap--disabled': disabled,
        'neu-password__wrap--no-float': !floatingLabel,
      }"
      ><input
        class="neu-password__control"
        ref="nativeInput"
        :id="id"
        :name.attr="name || undefined"
        :disabled="disabled"
        :readonly="readonly"
        :required="required"
        :minlength.attr="minLength"
        :maxlength.attr="maxLength"
        :pattern.attr="nativePattern ?? undefined"
        :aria-invalid="hasError || undefined"
        :aria-required="required || undefined"
        :aria-readonly="readonly || undefined"
        :aria-busy="pending || undefined"
        v-live-value="displayValue"
        :type="visible ? 'text' : 'password'"
        :autocomplete="autocomplete"
        :placeholder.attr="floatingLabel ? ' ' : placeholder || undefined"
        @input="setValue(($event.target as HTMLInputElement).value)"
        @animationstart="onAnimationStart"
        @focus="focused = true"
        @blur="onBlur" /><label
        v-if="floatingLabel && label"
        class="neu-password__floating-label"
        :for="id"
        >{{ label }}</label
      ><button
        v-if="toggleable"
        type="button"
        class="neu-password__toggle"
        :disabled="disabled"
        :aria-label="visible ? hideLabel : showLabel"
        :aria-pressed="visible"
        :aria-controls="id"
        @click="toggleVisibility"
        ><svg
          v-if="visible"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.75"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path
            d="M3 3l18 18M8.2 6.2C9.3 5.9 10.5 5.75 12 5.75c3.75 0 6.75 2.25 9.25 6.25-1.05 1.8-2.15 3.1-3.45 3.8M15.8 17.8c-1.1.3-2.3.45-3.8.45C8.25 18.25 5.25 16 2.75 12c1.05-1.8 2.15-3.1 3.45-3.8"
          />
          <circle cx="12" cy="12" r="3" /></svg
        ><svg
          v-else
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" /></svg></button></div
    ><div
      v-if="showStrength"
      class="neu-password__strength"
      role="meter"
      :aria-label="label || 'Password strength'"
      aria-valuemin="0"
      aria-valuemax="4"
      :aria-valuenow="strength"
      :data-score="strength"
      ><span /><span /><span /><span /></div
  ></neu-password>
</template>
<style lang="scss" src="./neu-password.component.scss"></style>
