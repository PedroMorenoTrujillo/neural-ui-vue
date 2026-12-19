<script setup lang="ts">
import { computed, onMounted, ref, watchPostEffect } from 'vue';
import { useNeuId } from '../internal/id';
import IconOutlet from '../internal/IconOutlet.vue';
import { neuSemanticIconText } from '../internal/neu-icon-fallbacks';
import type { NeuInputType } from './types';
const props = withDefaults(
  defineProps<{
    type?: NeuInputType;
    label?: string;
    placeholder?: string;
    floatingLabel?: boolean;
    size?: 'sm' | 'md' | 'lg';
    hint?: string;
    errorMessage?: string;
    disabled?: boolean;
    readonly?: boolean;
    hidden?: boolean;
    invalid?: boolean;
    pending?: boolean;
    touched?: boolean;
    dirty?: boolean;
    errors?: readonly unknown[];
    autocomplete?: string;
    startIcon?: boolean;
    endIcon?: boolean;
    icon?: string | null;
    iconPosition?: 'left' | 'right';
    inputId?: string;
    name?: string;
    required?: boolean;
    maxLength?: number;
    minLength?: number;
    min?: string;
    max?: string;
    pattern?: readonly RegExp[];
  }>(),
  { type: 'text', floatingLabel: true, size: 'md', autocomplete: 'off', iconPosition: 'left' },
);
const value = defineModel<string>('value', { default: '' });
const emit = defineEmits<{ touch: [] }>();
const generated = useNeuId('neu-input-');
const id = computed(() => props.inputId ?? generated);
const field = ref<HTMLInputElement>();
import { useTextField } from '../internal/useTextField';
const {
  focused,
  display,
  hasValue,
  hasError,
  start,
  finish,
  onInput,
  focus,
  reset,
  blur,
  syncNativeValue,
} = useTextField(props, field, value, () => emit('touch'));
const left = computed(() => !!props.icon && props.iconPosition === 'left');
const right = computed(() => !!props.icon && props.iconPosition === 'right');
const isDisabledFinal = computed(() => props.disabled);
// Bind the live property separately from the server's initial value attribute.
const vInitialValue = { getSSRProps: ({ value }: { value: string }) => ({ value }) };
onMounted(() => {
  const el = field.value!;
  const initial = el.getAttribute('value');
  if (initial !== null) {
    const current = el.value;
    el.removeAttribute('value');
    el.value = current;
  }
  if (el.value) syncNativeValue();
});
watchPostEffect(() => {
  const el = field.value;
  if (el && el.value !== display.value) el.value = display.value;
});
defineExpose({ focus, reset, syncNativeValue, hasValue, hasError, isDisabledFinal });
</script>
<template>
  <neu-input
    class="neu-input-host"
    :class="{ 'neu-input-host--sm': size === 'sm', 'neu-input-host--lg': size === 'lg' }"
    :hidden="hidden"
  >
    <label v-if="!floatingLabel && label" class="neu-input__static-label" :for="id">{{ label }}</label>
    <div
      class="neu-input__wrapper"
      :class="{
        'neu-input__wrapper--focused': focused,
        'neu-input__wrapper--has-value': hasValue,
        'neu-input__wrapper--error': hasError,
        'neu-input__wrapper--disabled': disabled,
        'neu-input__wrapper--has-start-icon': startIcon || left,
        'neu-input__wrapper--has-end-icon': endIcon || right,
        'neu-input__wrapper--no-float': !floatingLabel,
      }"
    >
      <span v-if="startIcon" class="neu-input__icon neu-input__icon--start" aria-hidden="true"
        ><slot name="start"
      /></span>
      <span v-if="left && icon" class="neu-input__icon neu-input__icon--start" aria-hidden="true"
        ><IconOutlet
          :icon="icon"
          :fallback-text="neuSemanticIconText(icon)"
          size="16px"
          v-bind="{ '^size': '16px' }"
      /></span>
      <input
        ref="field"
        class="neu-input__field"
        :id="id"
        :type="type"
        :disabled="disabled"
        :name.attr="name || undefined"
        :required="required"
        :readonly="readonly"
        :maxlength.attr="maxLength"
        :minlength.attr="minLength"
        :min.attr="min"
        :max.attr="max"
        :pattern.attr="pattern?.length === 1 ? pattern[0].source : undefined"
        :autocomplete="autocomplete"
        :aria-invalid="hasError || undefined"
        :aria-required="required || undefined"
        :aria-readonly="readonly || undefined"
        :aria-busy="pending || undefined"
        :aria-describedby="errorMessage ? id + '-error' : hint ? id + '-hint' : undefined"
        v-initial-value="display"
        :placeholder.attr="floatingLabel ? ' ' : placeholder || undefined"
        @compositionstart="start"
        @compositionend="finish"
        @input="onInput"
        @animationstart="$event.animationName === 'neu-autofill-start' && syncNativeValue()"
        @focus="focused = true"
        @blur="blur"
      />
      <label v-if="floatingLabel && label" class="neu-input__label" :for="id">{{ label }}</label>
      <span v-if="endIcon" class="neu-input__icon neu-input__icon--end" aria-hidden="true"
        ><slot name="end"
      /></span>
      <span v-if="right && icon" class="neu-input__icon neu-input__icon--end" aria-hidden="true"
        ><IconOutlet
          :icon="icon"
          :fallback-text="neuSemanticIconText(icon)"
          size="16px"
          v-bind="{ '^size': '16px' }"
      /></span>
    </div>
    <p v-if="errorMessage" class="neu-input__error" :id="id + '-error'" role="alert"
      ><IconOutlet
        icon="validation-error"
        :fallback-text="neuSemanticIconText('validation-error')"
        size="13px"
        v-bind="{ '^size': '13px' }"
        aria-hidden="true"
      />{{ ' ' + errorMessage + ' ' }}</p
    >
    <p v-else-if="hint" class="neu-input__hint" :id="id + '-hint'">{{ hint }}</p>
  </neu-input>
</template>
<style lang="scss" src="./neu-input.component.scss"></style>
