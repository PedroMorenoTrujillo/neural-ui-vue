<script setup lang="ts">
import { vChecked } from '../internal/native-state';
import { computed, ref } from 'vue';
const props = withDefaults(
  defineProps<{
    label?: string;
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
    ariaLabel?: string;
    indeterminate?: boolean;
    tabIndex?: number;
  }>(),
  { tabIndex: 0 },
);
import { inject } from 'vue';
import { CHECKBOX_ID, useNeuId } from '../internal/id';
const checked = defineModel<boolean>('checked', { default: false });
const emit = defineEmits<{ touch: [] }>();
const field = ref<HTMLInputElement>();
const id = inject<string | undefined>(CHECKBOX_ID, undefined) ?? useNeuId('neu-checkbox-');
const hasError = computed(() => !!(props.invalid || props.errors?.length));
function change(event: Event) {
  const target = event.target as HTMLInputElement;
  target.indeterminate = props.indeterminate;
  if (props.disabled || props.readonly) target.checked = checked.value;
  else checked.value = target.checked;
}
function focus(options?: FocusOptions) {
  field.value?.focus(options);
}
defineExpose({ focus, reset() {}, hasError });
</script>
<template>
  <neu-checkbox class="neu-checkbox-host" :hidden="hidden"
    ><label class="neu-checkbox" :class="{ 'neu-checkbox--disabled': disabled }" :for="id">
      <input
        ref="field"
        type="checkbox"
        class="neu-checkbox__input"
        :id="id"
        :name.attr="name || undefined"
        v-checked="checked"
        :disabled="disabled"
        :required="required"
        :readonly="readonly"
        :aria-disabled="disabled || undefined"
        :aria-readonly="readonly || undefined"
        :aria-required="required || undefined"
        :aria-invalid="hasError || undefined"
        :aria-busy="pending || undefined"
        @change="change"
        @blur="emit('touch')"
        :tabindex="tabIndex"
        :indeterminate.prop="indeterminate"
        :aria-label="ariaLabel || undefined"
        :aria-checked="indeterminate ? 'mixed' : checked"
      />
      <span
        class="neu-checkbox__box"
        :class="{ 'neu-checkbox__box--checked': checked, 'neu-checkbox__box--mixed': indeterminate }"
        ><svg class="neu-checkbox__check" viewBox="0 0 12 10" fill="none" aria-hidden="true">
          <path
            class="neu-checkbox__check-mark"
            :class="{ 'neu-checkbox__check-mark--visible': checked || indeterminate }"
            :d="indeterminate ? 'M2 5H10' : 'M1 5L4.5 8.5L11 1'"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            :stroke-linejoin="indeterminate ? undefined : 'round'"
          /></svg
      ></span>
      <span v-if="label" class="neu-checkbox__label">{{ label }}</span></label
    ></neu-checkbox
  >
</template>
<style lang="scss" src="./neu-checkbox.component.scss"></style>
