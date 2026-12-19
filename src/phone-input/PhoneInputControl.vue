<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue';
import { NEURAL_LOCALE } from '../foundation/locale';

import { getCountries, getCountryCallingCode } from 'libphonenumber-js/max';
import {
  createNeuPhoneInputValue,
  type NeuPhoneInputValue,
  type NeuPhoneRegion,
} from './neu-phone-input.value';
import NeuSelect from '../select/SelectControl.vue';
import NeuInput from '../input/InputControl.vue';
const locale = inject(NEURAL_LOCALE, 'en');
const host = ref<HTMLElement>(),
  numberInput = ref<InstanceType<typeof NeuInput>>(),
  countryInput = ref<{ restoreValue: (region: NeuPhoneRegion) => void }>();
const REGIONS = getCountries();
const props = withDefaults(
  defineProps<{
    defaultRegion?: NeuPhoneRegion;
    label?: string;
    name?: string;
    hint?: string;
    errorMessage?: string;
    disabled?: boolean;
    readonly?: boolean;
    hidden?: boolean;
    invalid?: boolean;
    required?: boolean;
    errors?: readonly { message?: string }[];
  }>(),
  {
    defaultRegion: 'US',
    label: '',
    name: '',
    hint: '',
    errorMessage: '',
    disabled: false,
    readonly: false,
    hidden: false,
    invalid: false,
    required: false,
    errors: () => [],
  },
);
const dispatch = defineEmits<{ touch: [] }>();
const model = defineModel<NeuPhoneInputValue | null>('value', { default: null });
const selectedRegion = ref(model.value?.region ?? props.defaultRegion);
watch(
  [model, () => props.defaultRegion],
  () => (selectedRegion.value = model.value?.region ?? props.defaultRegion),
);
const countryFilter = { locale: locale };
const labels = computed(() =>
  locale.toLowerCase().startsWith('es')
    ? { phone: 'Teléfono', number: 'Número', region: 'País o región', search: 'Buscar país o prefijo' }
    : {
        phone: 'Phone',
        number: 'Number',
        region: 'Country or region',
        search: 'Search country or calling code',
      },
);
const regionOptions = computed(() => {
  const names = new Intl.DisplayNames([locale, 'en'], { type: 'region' });
  const order = new Intl.Collator(locale);
  return REGIONS.map((code) => ({
    value: code,
    label: (names.of(code) ?? code) + ' (+' + getCountryCallingCode(code) + ')',
  })).sort((a, b) => order.compare(a.label, b.label));
});
const resolvedError = computed(() =>
  props.invalid ? props.errorMessage || props.errors[0]?.message || '' : '',
);
function focus(options?: FocusOptions): void {
  numberInput.value?.focus(options);
}
function reset(): void {
  selectedRegion.value = model.value?.region ?? props.defaultRegion;
}
function changeRegion(value: NeuPhoneRegion | null): void {
  const previousRegion = selectedRegion.value;
  if (value === previousRegion) return;
  const nextRegion = REGIONS.find((code) => code === value);
  if (props.disabled || props.readonly || !nextRegion) {
    countryInput.value?.restoreValue(previousRegion);
    return;
  }
  const current = model.value;
  const raw = current?.raw ?? '';
  // The region disambiguates national numbers. It does not override an explicit calling code.
  const next = createNeuPhoneInputValue(raw, nextRegion);
  const effectiveRegion = next?.region ?? nextRegion;
  selectedRegion.value = effectiveRegion;
  // Reset the child model when an explicit calling code keeps the previous region.
  if (effectiveRegion !== value) countryInput.value?.restoreValue(effectiveRegion);
  model.value = next;
}
function edit(raw: string): void {
  if (props.disabled || props.readonly) return;
  const region = selectedRegion.value;
  const next = createNeuPhoneInputValue(raw, region);
  model.value = next;
  selectedRegion.value = next?.region ?? region;
}
function onFocusOut(event: FocusEvent): void {
  const target = event.relatedTarget;
  if (!(target instanceof Node) || !host.value!.contains(target)) {
    dispatch('touch');
  }
}
defineExpose({ focus, reset });
</script>
<template>
  <neu-phone-input ref="host"
    ><fieldset v-if="!hidden" :disabled="disabled"
      ><legend>{{ label || labels.phone }}</legend
      ><div class="neu-phone-input__controls">
        <NeuSelect
          ref="countryInput"
          mode="single"
          v-bind="{ '^mode': 'single' }"
          :label="labels.region"
          :options="regionOptions"
          :value="selectedRegion"
          :disabled="disabled || readonly"
          :searchable="true"
          :search-placeholder="labels.search"
          :aria-filter-label="labels.search"
          :filter-config="countryFilter"
          :fluid="true"
          @update:value="changeRegion"
          @focus-left="onFocusOut"
        />
        <NeuInput
          ref="numberInput"
          dir="ltr"
          type="tel"
          autocomplete="tel"
          v-bind="{ '^type': 'tel', '^autocomplete': 'tel' }"
          :floating-label="false"
          :label="labels.number"
          :name="name"
          :value="model?.raw ?? ''"
          :disabled="disabled"
          :readonly="readonly"
          :required="required"
          :invalid="invalid"
          :hint="hint"
          :error-message="resolvedError"
          @update:value="edit"
          @focusout="onFocusOut"
        /> </div></fieldset
  ></neu-phone-input>
</template>
<style scoped lang="scss" src="./neu-phone-input.component.scss"></style>
