<script setup lang="ts">
import { vChecked } from '../internal/native-state';
import { computed, ref } from 'vue';
const props = defineProps<{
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
  inputId?: string;
}>();
import { useNeuId } from '../internal/id';
const checked = defineModel<boolean>('checked', { default: false });
const emit = defineEmits<{ touch: [] }>();
const field = ref<HTMLInputElement>();
const id = useNeuId('neu-switch-');
const hasError = computed(() => !!(props.invalid || props.errors?.length));
function change(event: Event) {
  const target = event.target as HTMLInputElement;

  if (props.disabled || props.readonly) target.checked = checked.value;
  else checked.value = target.checked;
}
function focus(options?: FocusOptions) {
  field.value?.focus(options);
}
defineExpose({ focus, reset() {}, hasError });
</script>
<template>
  <neu-switch class="neu-switch-host" :hidden="hidden"
    ><label class="neu-switch" :class="{ 'neu-switch--disabled': disabled }" :for="inputId ?? id">
      <input
        ref="field"
        type="checkbox"
        class="neu-switch__input"
        :id="inputId ?? id"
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
        role="switch"
        :aria-checked="checked"
        @click="readonly && $event.preventDefault()"
      />
      <span class="neu-switch__track" :class="{ 'neu-switch__track--on': checked }"
        ><span class="neu-switch__thumb" :class="{ 'neu-switch__thumb--on': checked }"
      /></span>
      <span v-if="label" class="neu-switch__label">{{ label }}</span></label
    ></neu-switch
  >
</template>
<style lang="scss" src="./neu-switch.component.scss"></style>
