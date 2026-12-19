<script setup lang="ts">
import { shallowRef, computed, watch, inject, ref } from 'vue';
import { NEURAL_LOCALE } from '../foundation/locale';
import DateInput from '../date-input/DateInputControl.vue';
import type { LocalDateTime, LocalDateTimeRange } from '../date-input/neu-date-value';
function withSeconds(value: LocalDateTime): string {
  return value.length === 16 ? `${value}:00` : value;
}
const props = withDefaults(
  defineProps<{
    label?: string;
    startLabel?: string;
    endLabel?: string;
    earliest?: LocalDateTime;
    latest?: LocalDateTime;
    step?: number;
    locale?: string | null;
    floatingLabel?: boolean;
    required?: boolean;
    readonly?: boolean;
    disabled?: boolean;
    hidden?: boolean;
    pending?: boolean;
    invalid?: boolean;
    errors?: readonly { message?: string }[];
    errorMessage?: string;
  }>(),
  {
    label: '',
    startLabel: '',
    endLabel: '',
    step: 1,
    locale: null,
    floatingLabel: false,
    required: false,
    readonly: false,
    disabled: false,
    hidden: false,
    pending: false,
    invalid: false,
    errors: () => [],
    errorMessage: '',
  },
);
const dispatch = defineEmits<{ touch: [] }>();
const defaultLocale = inject(NEURAL_LOCALE, 'en-US');
const model = defineModel<LocalDateTimeRange>('value', { default: () => ({ start: null, end: null }) });
type Input = { focus(options?: FocusOptions): void; reset(): void };
const startControl = ref<Input>(),
  endControl = ref<Input>();
const effectiveLocale = computed(() => props.locale ?? defaultLocale);
const spanish = computed(() => effectiveLocale.value.toLowerCase().startsWith('es'));
const draft = shallowRef(model.value);
const reversed = computed(() => {
  const { start, end } = draft.value;
  return start !== null && end !== null && withSeconds(start) > withSeconds(end);
});
const startOutside = computed(() => outsideLimits(draft.value.start));
const endOutside = computed(() => outsideLimits(draft.value.end));
const boundaryMessage = computed(() =>
  spanish.value
    ? 'La fecha y hora están fuera del intervalo permitido.'
    : 'The date and time are outside the allowed range.',
);
const rangeError = computed(() => {
  if (endOutside.value) return boundaryMessage.value;
  if (reversed.value) {
    return spanish.value
      ? 'El fin no puede ser anterior al inicio.'
      : 'The end cannot be before the start.';
  }
  return props.errorMessage || props.errors.find((error) => error.message)?.message || '';
});
function focus(options?: FocusOptions): void {
  startControl.value?.focus(options);
}
function reset(): void {
  draft.value = model.value;
  startControl.value?.reset();
  endControl.value?.reset();
}
function edit(endpoint: keyof LocalDateTimeRange, value: LocalDateTime | null): void {
  const next = { ...draft.value, [endpoint]: value };
  draft.value = next;
  if (reversed.value || startOutside.value || endOutside.value) return;
  const current = model.value;
  if (next.start !== current.start || next.end !== current.end) model.value = next;
}
function outsideLimits(value: LocalDateTime | null): boolean {
  if (value === null) return false;
  const earliest = props.earliest;
  const latest = props.latest;
  const comparable = withSeconds(value);
  return (
    (earliest !== undefined && comparable < withSeconds(earliest)) ||
    (latest !== undefined && comparable > withSeconds(latest))
  );
}
watch(model, (v) => (draft.value = v), { flush: 'sync' });
defineExpose({ focus, reset });
</script>
<template>
  <neu-date-time-range-input :hidden="hidden"
    ><fieldset
      ><legend>{{ label || (spanish ? 'Intervalo de fecha y hora' : 'Date and time range') }}</legend
      ><div class="fields"
        ><DateInput
          mode="datetime"
          :label="startLabel || (spanish ? 'Inicio' : 'Start')"
          :value="draft.start"
          :min="earliest"
          :max="latest"
          :step="step"
          :locale="effectiveLocale"
          :floatingLabel="floatingLabel"
          :required="required"
          :readonly="readonly"
          :disabled="disabled"
          :pending="pending"
          :invalid="startOutside"
          :errorMessage="startOutside ? boundaryMessage : ''"
          @update:value="edit('start', $event)"
          @touch="dispatch('touch')"
          ref="startControl"
          v-bind="{ '^mode': 'datetime' }" /><DateInput
          mode="datetime"
          :label="endLabel || (spanish ? 'Fin' : 'End')"
          :value="draft.end"
          :min="earliest"
          :max="latest"
          :step="step"
          :locale="effectiveLocale"
          :floatingLabel="floatingLabel"
          :required="required"
          :readonly="readonly"
          :disabled="disabled"
          :pending="pending"
          :invalid="invalid || reversed || endOutside"
          :errorMessage="rangeError"
          @update:value="edit('end', $event)"
          @touch="dispatch('touch')"
          ref="endControl"
          v-bind="{ '^mode': 'datetime' }" /></div></fieldset
  ></neu-date-time-range-input>
</template>
<style scoped src="./neu-date-time-range-input.css"></style>
