<script setup lang="ts">
import { shallowRef, ref, computed, onBeforeUnmount, inject } from 'vue';
import { currencyDraft, currencyOffset, type CurrencySymbols } from './currency-edit';
import { NEURAL_LOCALE } from '../foundation/locale';
import { useNeuId } from '../internal/id';
import { vLiveValue } from '../internal/native-state';
import type { NeuNumberInputFormatOptions, NeuNumberInputLayout, NeuNumberInputDetail } from './types';
const spanish = /^es(?:-|$)/i.test(inject(NEURAL_LOCALE, 'en'));
const host = ref<HTMLElement>(),
  nativeInput = ref<HTMLInputElement>();
const generated = useNeuId('neu-number-input-');
type ParseResult =
  | { readonly state: 'valid'; readonly value: number | null }
  | { readonly state: 'incomplete' | 'invalid' };

interface NumberSymbols extends CurrencySymbols {
  readonly primaryGroupSize: number;
  readonly secondaryGroupSize: number;
}
function createFormatter(options: NeuNumberInputFormatOptions): Intl.NumberFormat {
  try {
    return new Intl.NumberFormat(options.locale, {
      style: options.style ?? 'decimal',
      currency: options.style === 'currency' ? options.currency : undefined,
      minimumFractionDigits: options.minimumFractionDigits,
      maximumFractionDigits: options.maximumFractionDigits,
      useGrouping: options.useGrouping,
    });
  } catch {
    return new Intl.NumberFormat('en-US');
  }
}

function collectNumberSymbols(formatter: Intl.NumberFormat): NumberSymbols {
  const locale = formatter.resolvedOptions().locale;
  const decimalFormatter = new Intl.NumberFormat(locale, {
    useGrouping: true,
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const sample = decimalFormatter.formatToParts(-1_234_567_890_123.5);
  const integerGroups = sample.filter((part) => part.type === 'integer').map((part) => part.value);
  const affixParts = [...formatter.formatToParts(1_234.5), ...formatter.formatToParts(-1_234.5)];
  const digits = new Map<string, string>();
  const digitFormatter = new Intl.NumberFormat(locale, { useGrouping: false });
  for (let digit = 0; digit <= 9; digit += 1) digits.set(digitFormatter.format(digit), `${digit}`);
  return {
    decimal: sample.find((part) => part.type === 'decimal')!.value,
    group: sample.find((part) => part.type === 'group')!.value,
    minus: sample.find((part) => part.type === 'minusSign')!.value,
    plus: new Intl.NumberFormat(locale, { signDisplay: 'always' })
      .formatToParts(1)
      .find((part) => part.type === 'plusSign')!.value,
    digits,
    removableAffixes: [
      ...new Set(
        affixParts
          .filter((part) => part.type === 'currency' || part.type === 'literal')
          .map((part) => part.value)
          .filter((part) => part.trim().length > 0),
      ),
    ],
    primaryGroupSize: integerGroups.at(-1)!.length,
    secondaryGroupSize: integerGroups.at(-2)!.length,
  };
}
const props = withDefaults(
  defineProps<{
    inputId?: string;
    min?: number | undefined;
    max?: number | undefined;
    step?: number;
    formatOptions?: NeuNumberInputFormatOptions;
    layout?: NeuNumberInputLayout;
    label?: string;
    ariaLabel?: string;
    ariaLabelledBy?: string;
    ariaDescribedBy?: string;
    decrementLabel?: string;
    incrementLabel?: string;
    floatingLabel?: boolean;
    size?: 'sm' | 'md' | 'lg';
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
  }>(),
  {
    min: undefined,
    max: undefined,
    step: 1,
    formatOptions: () => ({ locale: 'en-US', style: 'decimal' }) as NeuNumberInputFormatOptions,
    layout: 'stacked',
    label: '',
    ariaLabel: '',
    ariaLabelledBy: '',
    ariaDescribedBy: '',
    floatingLabel: false,
    size: 'md',
    name: '',
    disabled: false,
    readonly: false,
    hidden: false,
    invalid: false,
    pending: false,
    touched: false,
    dirty: false,
    required: false,
    errors: () => [],
  },
);
const nativeId = computed(() => props.inputId ?? generated);
const dispatch = defineEmits<{ touch: []; inputDetail: [NeuNumberInputDetail] }>();
const model = defineModel<number | null>('value', { default: null });
const decrementLabel = computed(() => props.decrementLabel ?? (spanish ? 'Disminuir' : 'Decrease'));
const incrementLabel = computed(() => props.incrementLabel ?? (spanish ? 'Aumentar' : 'Increase'));
const _focused = shallowRef(false);
const editDraft = shallowRef<{
  readonly rawText: string;
  readonly baseValue: number | null;
} | null>(null);
let destroyed = false;
const formatter = computed(() => createFormatter(props.formatOptions));
const currency = computed(() => props.formatOptions.style === 'currency');
const numberSymbols = computed(() => collectNumberSymbols(formatter.value));
const resolvedMin = computed<number | null>(() => {
  const minimum = props.min;
  return typeof minimum === 'number' && Number.isFinite(minimum) ? minimum : null;
});
const resolvedMax = computed<number | null>(() => {
  const maximum = props.max;
  return typeof maximum === 'number' && Number.isFinite(maximum) ? maximum : null;
});
const committedValue = computed(() => (Number.isFinite(model.value) ? model.value : null));
const displayValue = computed(() => {
  const committed = committedValue.value;
  const draft = editDraft.value;
  if (draft && Object.is(draft.baseValue, committed)) return draft.rawText;
  return committed === null ? '' : formatter.value.format(committed);
});
const ariaValueNow = computed(() => committedValue.value);
const ariaValueText = computed(() => {
  const committed = committedValue.value;
  return committed === null ? null : formatter.value.format(committed);
});
const hasValue = computed(() => committedValue.value !== null || displayValue.value !== '');
const hasError = computed(() => props.invalid || props.errors.length > 0);
const isInteractionBlocked = computed(() => props.disabled || props.readonly);
const canIncrement = computed(() => {
  const maximum = resolvedMax.value;
  return maximum === null || valueFromEmpty() < maximum;
});
const canDecrement = computed(() => {
  const minimum = resolvedMin.value;
  return minimum === null || valueFromEmpty() > minimum;
});
const effectiveFloatingLabel = computed(() => props.floatingLabel && props.layout !== 'vertical');
const hostClasses = computed(() => ({
  'neu-number-input': true,
  [`neu-number-input--${props.layout}`]: true,
  'neu-number-input--disabled': props.disabled,
  'neu-number-input--readonly': props.readonly,
  'neu-number-input--invalid': hasError.value,
  'neu-number-input--sm': props.size === 'sm',
  'neu-number-input--lg': props.size === 'lg',
}));
function setCurrencyText(input: HTMLInputElement, text: string) {
  const previous = input.value;
  if (previous === text) return;
  const offset = (index: number | null) =>
    currencyOffset(previous, index ?? previous.length, text, numberSymbols.value.decimal);
  const start = offset(input.selectionStart);
  const end = offset(input.selectionEnd);
  const direction = input.selectionDirection ?? 'none';
  input.value = text;
  input.setSelectionRange(start, end, direction);
}

// Enter, reset or an external model update can format the field without moving focus.
function prepareCurrencyEdit() {
  if (!currency.value || isInteractionBlocked.value) return;
  const baseValue = committedValue.value;
  if (editDraft.value && Object.is(editDraft.value.baseValue, baseValue)) return;
  const rawText = editableText(baseValue);
  setCurrencyText(nativeInput.value!, rawText);
  editDraft.value = { rawText, baseValue };
}
function onInput(event: Event): void {
  if (destroyed || isInteractionBlocked.value) return;
  const input = event.target as HTMLInputElement;
  const rawText = input.value;
  const before = committedValue.value;
  const symbols = numberSymbols.value;
  const candidate = currency.value
    ? currencyDraft(rawText, symbols, formatter.value.resolvedOptions().maximumFractionDigits ?? 0)
    : rawText;
  const parsed: ParseResult = candidate === null ? { state: 'invalid' } : parse(candidate);
  if (currency.value && parsed.state === 'invalid') {
    setCurrencyText(input, displayValue.value);
    dispatch('inputDetail', { rawText, value: before, state: 'invalid' });
    return;
  }
  if (parsed.state === 'valid' && !Object.is(parsed.value, before)) model.value = parsed.value;
  const committed = parsed.state === 'valid' ? parsed.value : before;
  let draft = candidate ?? rawText;
  if (currency.value) {
    if (parsed.state === 'valid') draft = draft.replaceAll(symbols.group, '');
    setCurrencyText(input, draft);
  }
  editDraft.value = { rawText: draft, baseValue: committed };
  dispatch('inputDetail', { rawText, value: committed, state: parsed.state });
}
function onKeyDown(event: KeyboardEvent): void {
  if (isInteractionBlocked.value) return;
  // Preserve the spinbutton bounds shortcuts outside currency text editing.
  if (currency.value && (event.key === 'Home' || event.key === 'End')) {
    prepareCurrencyEdit();
    return;
  }
  if (event.key === 'ArrowUp') {
    event.preventDefault();
    increment();
  } else if (event.key === 'ArrowDown') {
    event.preventDefault();
    decrement();
  } else if (event.key === 'Home' && resolvedMin.value !== null) {
    event.preventDefault();
    commitStepped(resolvedMin.value as number);
  } else if (event.key === 'End' && resolvedMax.value !== null) {
    event.preventDefault();
    commitStepped(resolvedMax.value as number);
  } else if (event.key === 'Enter') {
    event.preventDefault();
    finishEditing();
  }
}
function increment(): void {
  if (isInteractionBlocked.value) return;
  commitStepped(valueFromEmpty() + resolvedStep());
}
function decrement(): void {
  if (isInteractionBlocked.value) return;
  commitStepped(valueFromEmpty() - resolvedStep());
}
function onFocus(): void {
  const input = nativeInput.value!;
  _focused.value = true;
  if (currency.value) {
    // Let native select() finish before mapping its selection to the shorter draft.
    queueMicrotask(() => {
      if (!destroyed && input.matches(':focus')) prepareCurrencyEdit();
    });
    return;
  }
  const committed = committedValue.value;
  // Native select() may focus before setting its selection. Rewriting value here
  // cancels that selection; a deferred rewrite can cancel a later select-all too.
  // Keep the visible text until the user edits; parsing accepts locale grouping.
  editDraft.value = { rawText: input.value, baseValue: committed };
}
function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget;
  if (next instanceof Node && host.value!.contains(next)) return;
  _focused.value = false;
  finishEditing();
  dispatch('touch');
}
function focus(options?: FocusOptions): void {
  nativeInput.value!.focus(options);
}
function reset(): void {
  editDraft.value = null;
  _focused.value = false;
}
function finishEditing(): void {
  editDraft.value = null;
  // A rejected edit can leave [value] unchanged within the same render cycle.
  nativeInput.value!.value = displayValue.value;
}
function commitStepped(candidate: number): void {
  const value = clamp(snap(candidate));
  if (!Number.isFinite(value)) return;
  if (!Object.is(value, committedValue.value)) model.value = value;
  editDraft.value = { rawText: editableText(value), baseValue: value };
}
function valueFromEmpty(): number {
  const value = committedValue.value;
  return value ?? clamp(0);
}
function resolvedStep(): number {
  const step = props.step;
  return Number.isFinite(step) && step > 0 ? step : 1;
}
function snap(value: number): number {
  const step = resolvedStep();
  const base = resolvedMin.value ?? 0;
  const precision = Math.max(decimalPlaces(step), decimalPlaces(base));
  return Number((base + Math.round((value - base) / step) * step).toFixed(precision));
}
function clamp(value: number): number {
  const minimum = resolvedMin.value;
  const maximum = resolvedMax.value;
  return Math.min(maximum ?? Infinity, Math.max(minimum ?? -Infinity, value));
}
function decimalPlaces(value: number): number {
  const text = value.toString().toLowerCase();
  if (text.includes('e-')) return Number(text.split('e-')[1]);
  return text.includes('.') ? text.length - text.indexOf('.') - 1 : 0;
}
function editableText(value: number | null): string {
  if (value === null) return '';
  return value.toString().replace('.', numberSymbols.value.decimal);
}
function parse(rawText: string): ParseResult {
  const symbols = numberSymbols.value;
  let text = rawText.trim().replace(/[\u200e\u200f\u061c]/gu, '');
  for (const affix of symbols.removableAffixes) text = text.split(affix).join('');
  text = text.trim();
  if (text === '') return { state: 'valid', value: null };
  for (const [localized, ascii] of symbols.digits) text = text.split(localized).join(ascii);
  text = text.split(symbols.minus).join('-').split(symbols.plus).join('+').trim();
  if (
    text === '-' ||
    text === '+' ||
    text.endsWith(symbols.decimal) ||
    text.endsWith(symbols.group) ||
    /[eE][+-]?$/.test(text)
  ) {
    return { state: 'incomplete' };
  }
  const exponentIndex = text.search(/[eE]/);
  const mantissa = exponentIndex < 0 ? text : text.slice(0, exponentIndex);
  const exponent = exponentIndex < 0 ? '' : text.slice(exponentIndex);
  if (mantissa.includes(symbols.group)) {
    const integer = mantissa.replace(/^[+-]/, '').split(symbols.decimal)[0];
    if (!hasValidGrouping(integer, symbols)) return { state: 'invalid' };
  }
  let normalized = mantissa;
  normalized = normalized.split(symbols.group).join('');
  normalized = normalized.split(symbols.decimal).join('.') + exponent;
  normalized = normalized.replace(/[\s\u00a0\u202f]/gu, '');
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(normalized)) {
    return { state: 'invalid' };
  }
  const value = Number(normalized);
  return Number.isFinite(value) ? { state: 'valid', value } : { state: 'invalid' };
}
function hasValidGrouping(integer: string, symbols: NumberSymbols): boolean {
  const groups = integer.split(symbols.group);
  if (groups.some((group) => !/^\d+$/.test(group))) return false;
  if (groups.length < 2) return true;
  if (groups.at(-1)?.length !== symbols.primaryGroupSize) return false;
  for (let index = groups.length - 2; index > 0; index -= 1) {
    if (groups[index].length !== symbols.secondaryGroupSize) return false;
  }
  return groups[0].length >= 1 && groups[0].length <= symbols.secondaryGroupSize;
}
onBeforeUnmount(() => {
  destroyed = true;
  editDraft.value = null;
});
defineExpose({
  resolvedMin,
  resolvedMax,
  committedValue,
  displayValue,
  ariaValueNow,
  ariaValueText,
  hasValue,
  hasError,
  isInteractionBlocked,
  canIncrement,
  canDecrement,
  effectiveFloatingLabel,
  hostClasses,
  onInput,
  onKeyDown,
  increment,
  decrement,
  onFocus,
  onFocusOut,
  focus,
  reset,
});
</script>
<template>
  <neu-number-input ref="host" :class="hostClasses" :hidden="hidden" @focusout="onFocusOut"
    ><template v-if="!effectiveFloatingLabel && label"
      ><label class="neu-number-input__label" :for="nativeId">{{ label }}</label></template
    ><div
      class="neu-number-input__control"
      :class="{
        'neu-number-input__control--focused': _focused,
        'neu-number-input__control--has-value': hasValue,
        'neu-number-input__control--no-float': !effectiveFloatingLabel,
      }"
      ><template v-if="layout === 'vertical'"
        ><button
          type="button"
          class="neu-number-input__btn neu-number-input__btn--inc"
          :disabled="isInteractionBlocked || !canIncrement"
          :aria-label="incrementLabel ?? undefined"
          @click="increment()"
          ><svg
            class="neu-number-input__chevron"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <polyline points="6 15 12 9 18 15" /></svg></button></template
      ><template v-else-if="layout === 'horizontal'"
        ><button
          type="button"
          class="neu-number-input__btn neu-number-input__btn--dec"
          :disabled="isInteractionBlocked || !canDecrement"
          :aria-label="decrementLabel ?? undefined"
          @click="decrement()"
          >{{ ' − ' }}</button
        ></template
      ><input
        class="neu-number-input__field"
        type="text"
        inputmode="decimal"
        role="spinbutton"
        :id="nativeId"
        :name="name || undefined"
        :required="required"
        :readonly="readonly"
        :aria-valuenow="ariaValueNow ?? undefined"
        :aria-valuemin="resolvedMin ?? undefined"
        :aria-valuemax="resolvedMax ?? undefined"
        :aria-valuetext="ariaValueText ?? undefined"
        :aria-invalid="(hasError ? 'true' : undefined) ?? undefined"
        :aria-required="(required ? 'true' : undefined) ?? undefined"
        :aria-readonly="(readonly ? 'true' : undefined) ?? undefined"
        :aria-busy="(pending ? 'true' : undefined) ?? undefined"
        :aria-label="(!label ? ariaLabel || undefined : undefined) ?? undefined"
        :aria-labelledby="(ariaLabelledBy || undefined) ?? undefined"
        :aria-describedby="(ariaDescribedBy || undefined) ?? undefined"
        :disabled="disabled"
        v-live-value="displayValue"
        @beforeinput="prepareCurrencyEdit()"
        @input="onInput($event)"
        @keydown="onKeyDown($event)"
        @focus="onFocus()"
        ref="nativeInput"
      /><template v-if="layout === 'stacked'"
        ><span class="neu-number-input__stack"
          ><button
            type="button"
            class="neu-number-input__btn neu-number-input__btn--inc"
            :disabled="isInteractionBlocked || !canIncrement"
            :aria-label="incrementLabel ?? undefined"
            @click="increment()"
            ><svg
              class="neu-number-input__chevron"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <polyline points="6 15 12 9 18 15" /></svg></button
          ><button
            type="button"
            class="neu-number-input__btn neu-number-input__btn--dec"
            :disabled="isInteractionBlocked || !canDecrement"
            :aria-label="decrementLabel ?? undefined"
            @click="decrement()"
            ><svg
              class="neu-number-input__chevron"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <polyline points="6 9 12 15 18 9" /></svg></button></span></template
      ><template v-else-if="layout === 'vertical'"
        ><button
          type="button"
          class="neu-number-input__btn neu-number-input__btn--dec"
          :disabled="isInteractionBlocked || !canDecrement"
          :aria-label="decrementLabel ?? undefined"
          @click="decrement()"
          ><svg
            class="neu-number-input__chevron"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <polyline points="6 9 12 15 18 9" /></svg></button></template
      ><template v-else
        ><button
          type="button"
          class="neu-number-input__btn neu-number-input__btn--inc"
          :disabled="isInteractionBlocked || !canIncrement"
          :aria-label="incrementLabel ?? undefined"
          @click="increment()"
          >{{ ' + ' }}</button
        ></template
      ><template v-if="effectiveFloatingLabel && label"
        ><label class="neu-number-input__floating-label" :for="nativeId">{{ label }}</label></template
      ></div
    ></neu-number-input
  >
</template>
<style lang="scss" src="./neu-number-input.component.scss"></style>
