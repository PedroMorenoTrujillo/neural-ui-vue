<script setup lang="ts">
import { computed } from 'vue';
const props = withDefaults(
  defineProps<{
    label?: string;
    hint?: string;
    error?: string;
    prefix?: string;
    suffix?: string;
    forId?: string;
    id?: string;
    size?: 'sm' | 'md' | 'lg';
  }>(),
  { size: 'md' },
);
import { useNeuId } from '../internal/id';
const generated = useNeuId('neu-form-field-');
const fieldId = computed(() => props.id || generated);
const labelId = computed(() => fieldId.value + '-label');
const errorId = computed(() => fieldId.value + '-error');
const hintId = computed(() => fieldId.value + '-hint');
const describedBy = computed(() =>
  [props.hint && hintId.value, props.error && errorId.value].filter(Boolean).join(' '),
);
function mergeDescribedBy(...ids: (string | null | undefined)[]) {
  return [
    ...new Set([...ids, describedBy.value].flatMap((id) => id?.split(/\s+/) ?? []).filter(Boolean)),
  ].join(' ');
}
defineExpose({ fieldId, labelId, errorId, hintId, describedBy, mergeDescribedBy });
</script>
<template>
  <neu-form-field
    class="neu-form-field"
    :class="['neu-form-field--' + size, { 'neu-form-field--error': !!error }]"
    ><label v-if="label" class="neu-form-field__label" :id="labelId" :for="forId || undefined">{{
      label
    }}</label
    ><div class="neu-form-field__control"
      ><span v-if="prefix" class="neu-form-field__prefix">{{ prefix }}</span
      ><slot :labelId="labelId" :describedBy="describedBy" :mergeDescribedBy="mergeDescribedBy" /><span
        v-if="suffix"
        class="neu-form-field__suffix"
        >{{ suffix }}</span
      ></div
    ><p v-if="error" class="neu-form-field__error" :id="errorId" role="alert">{{ error }}</p
    ><p v-if="hint" class="neu-form-field__hint" :id="hintId">{{ hint }}</p></neu-form-field
  >
</template>
<style lang="scss" src="./neu-form-field.component.scss"></style>
