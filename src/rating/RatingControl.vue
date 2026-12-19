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
    stars?: number;
    step?: 1 | 0.5;
    ariaLabel?: string;
    ariaDescribedBy?: string;
  }>(),
  { label: '', name: '', stars: 5, step: 1 },
);
import { ref, computed, inject } from 'vue';
import { useNeuId } from '../internal/id';

import { NEURAL_LOCALE } from '../foundation/locale';
const applicationLocale = inject(NEURAL_LOCALE, 'en');
const generated = useNeuId('neu-rating-');
const id = computed(() => props.inputId ?? generated);
const emit = defineEmits<{ touch: [] }>();
const model = defineModel<number | null>('value', { default: null });
const host = ref<HTMLElement>();

const hovered = ref<number | null>(null);
const focusedValue = ref<number | null>(null);
const resolvedStars = computed(() =>
  Number.isFinite(props.stars) ? Math.max(1, Math.trunc(props.stars)) : 5,
);
const resolvedStep = computed<1 | 0.5>(() => (props.step === 0.5 ? 0.5 : 1));
const selectedValue = computed(() => {
  const value = model.value;
  if (value === null || !Number.isFinite(value)) return null;
  return clamp(value);
});
const starsArray = computed(() => Array.from({ length: resolvedStars.value }, (_, index) => index + 1));
const ratingOptions = computed(() =>
  Array.from(
    { length: resolvedStars.value / resolvedStep.value },
    (_, index) => (index + 1) * resolvedStep.value,
  ),
);
const hasError = computed(() => props.invalid || (props.errors ?? []).length > 0);
const ratingLabel = computed(() =>
  applicationLocale.toLowerCase().startsWith('es')
    ? selectedValue.value === null
      ? `Sin valoración. ${resolvedStars.value} estrellas disponibles`
      : `Valoración: ${selectedValue.value} de ${resolvedStars.value} estrellas`
    : selectedValue.value === null
      ? `No rating. ${resolvedStars.value} stars available`
      : `Rating: ${selectedValue.value} of ${resolvedStars.value} stars`,
);

function starLabel(value: number): string {
  const count = new Intl.NumberFormat(applicationLocale).format(value);
  return applicationLocale.toLowerCase().startsWith('es')
    ? `${count} ${value === 1 ? 'estrella' : 'estrellas'}`
    : `${count} ${value === 1 ? 'star' : 'stars'}`;
}

function onHover(value: number): void {
  if (!props.disabled && !props.readonly) hovered.value = clamp(value);
}

function onLeave(): void {
  hovered.value = null;
}

/** Selects a discrete rating without applying the same-value clear gesture. */
function select(value: number, shouldFocus = false): void {
  if (props.disabled || props.readonly) return;
  const next = clamp(value);
  focusedValue.value = next;
  commit(next);
  if (shouldFocus) focusStar(next);
}

/** Activating the selected radio again explicitly clears the rating to `null`. */
function activate(value: number, shouldFocus = false): void {
  if (props.disabled || props.readonly) return;
  const next = clamp(value);
  focusedValue.value = next;
  commit(selectedValue.value === next ? null : next);
  if (shouldFocus) focusStar(next);
}

function tabIndexFor(value: number): 0 | -1 {
  if (props.disabled) return -1;
  const owner = focusedValue.value ?? selectedValue.value ?? resolvedStep.value;
  return value === owner ? 0 : -1;
}

function onKeyDown(value: number, event: KeyboardEvent): void {
  const group = host.value!.querySelector<HTMLElement>('.neu-rating');
  const direction = host.value!.ownerDocument.defaultView?.getComputedStyle(
    group ?? host.value!,
  ).direction;
  const nextKey = direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
  const previousKey = direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
  const handled = [nextKey, previousKey, 'ArrowDown', 'ArrowUp', 'Home', 'End', ' ', 'Enter'];
  if (!handled.includes(event.key) || props.disabled) return;
  event.preventDefault();
  if (props.readonly) return;

  let next = value;
  let clearOnSame = false;
  if (event.key === nextKey || event.key === 'ArrowDown') next = clamp(value + resolvedStep.value);
  else if (event.key === previousKey || event.key === 'ArrowUp')
    next = clamp(value - resolvedStep.value);
  else if (event.key === 'Home') next = resolvedStep.value;
  else if (event.key === 'End') next = resolvedStars.value;
  else clearOnSame = true;

  if (clearOnSame) activate(next, true);
  else select(next, true);
}

function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget;
  if (next instanceof Node && host.value!.contains(next)) return;
  hovered.value = null;
  emit('touch');
}

function focus(options?: FocusOptions): void {
  if (props.disabled) return;
  const owner = selectedValue.value ?? resolvedStep.value;
  focusedValue.value = owner;
  star(owner)?.focus(options);
}

function reset(): void {
  hovered.value = null;
  focusedValue.value = null;
}

function getFill(value: number): 'currentColor' | 'transparent' {
  return value <= (hovered.value ?? selectedValue.value ?? 0) ? 'currentColor' : 'transparent';
}

function isHalf(value: number): boolean {
  return !Number.isInteger(value);
}

function commit(value: number | null): void {
  if (!Object.is(value, model.value)) model.value = value;
}

function clamp(value: number): number {
  const step = resolvedStep.value;
  return Math.min(resolvedStars.value, Math.max(step, Math.round(value / step) * step));
}

function focusStar(value: number): void {
  star(value)?.focus({ preventScroll: true });
}

function star(value: number): HTMLButtonElement | null {
  return host.value!.querySelector<HTMLButtonElement>(`[data-neu-rating-value="${value}"]`);
}

defineExpose({
  focus,
  reset,
  hasError,
  activate,
  select,
  ratingOptions,
  resolvedStep,
  resolvedStars,
  selectedValue,
});
</script>
<template>
  <neu-rating ref="host" :hidden="hidden"
    ><div
      class="neu-rating"
      role="radiogroup"
      :id="id"
      :class="{
        'neu-rating--readonly': readonly,
        'neu-rating--disabled': disabled,
        'neu-rating--invalid': hasError,
      }"
      :aria-disabled="disabled || undefined"
      :aria-invalid="hasError || undefined"
      :aria-required="required || undefined"
      :aria-readonly="readonly || undefined"
      :aria-busy="pending || undefined"
      :aria-label="label || ariaLabel || ratingLabel"
      :aria-describedby="ariaDescribedBy || undefined"
      @focusout="onFocusOut"
      ><span v-for="star in starsArray" :key="star" class="neu-rating__item"
        ><button
          v-for="i in resolvedStep === 0.5 ? [star - 0.5, star] : [star]"
          :key="i"
          class="neu-rating__star"
          :class="{
            'neu-rating__star--half': resolvedStep === 0.5,
            'neu-rating__star--first-half': resolvedStep === 0.5 && isHalf(i),
            'neu-rating__star--second-half': resolvedStep === 0.5 && !isHalf(i),
            'neu-rating__star--filled': i <= (hovered ?? selectedValue ?? 0),
          }"
          type="button"
          :disabled="disabled"
          :tabindex="tabIndexFor(i)"
          :data-neu-rating-value="i"
          :aria-label="starLabel(i)"
          :aria-checked="i === selectedValue"
          role="radio"
          @mouseenter="onHover(i)"
          @mouseleave="onLeave"
          @focus="focusedValue = i"
          @click="activate(i, true)"
          @keydown="onKeyDown(i, $event)"
          ><svg class="neu-rating__icon" viewBox="0 0 24 24" aria-hidden="true">
            <polygon
              points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"
              :fill="getFill(i)"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            /></svg></button></span></div
  ></neu-rating>
</template>
<style lang="scss" src="./neu-rating.component.scss"></style>
