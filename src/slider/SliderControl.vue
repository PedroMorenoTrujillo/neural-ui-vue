<script setup lang="ts" generic="V extends SliderValue = number">
import { ref, computed, inject } from 'vue';
import { vLiveValue } from '../internal/native-state';
import { NEURAL_LOCALE } from '../foundation/locale';
import { useNeuId } from '../internal/id';

import {
  isSliderRange,
  sliderClamp,
  sliderCommitRange,
  sliderSnap,
  sliderVisualRange,
  type SliderThumb,
  type SliderValue,
} from './neu-slider.math';
const applicationLocale = inject(NEURAL_LOCALE, 'en');
const nativeInput = ref<HTMLInputElement>(),
  rangeThumbs = ref<HTMLButtonElement[]>([]);
const generated = useNeuId('neu-slider-');
const props = withDefaults(
  defineProps<{
    inputId?: string;
    minValue?: number;
    maxValue?: number;
    step?: number;
    minStepsBetweenThumbs?: number;
    orientation?: 'horizontal' | 'vertical';
    label?: string;
    ariaLabel?: string;
    ariaDescribedBy?: string;
    showValue?: boolean;
    showTicks?: boolean;
    unit?: string;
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
    minValue: 0,
    maxValue: 100,
    step: 1,
    minStepsBetweenThumbs: 0,
    orientation: 'horizontal',
    label: '',
    ariaLabel: '',
    ariaDescribedBy: '',
    showValue: true,
    showTicks: false,
    unit: '',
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
const dispatch = defineEmits<{ touch: [] }>();
const model = defineModel<V>('value', { default: () => 0 as V });
let activePointerId: number | null = null;
let activeThumb: SliderThumb = 0;
let lastFocusedThumb: SliderThumb = 0;
const thumbs = [0, 1] as const;
const isRange = computed(() => isSliderRange(model.value));
const resolvedMin = computed(() => (Number.isFinite(props.minValue) ? props.minValue : 0));
const resolvedMax = computed(() =>
  Math.max(resolvedMin.value, Number.isFinite(props.maxValue) ? props.maxValue : 100),
);
const resolvedStep = computed(() => (Number.isFinite(props.step) && props.step > 0 ? props.step : 1));
const resolvedGap = computed(() => {
  const steps = props.minStepsBetweenThumbs;
  const count = Number.isFinite(steps) ? Math.max(0, Math.trunc(steps)) : 0;
  return Math.min(resolvedMax.value - resolvedMin.value, count * resolvedStep.value);
});
const visualRange = computed(() => {
  const value = model.value;
  return sliderVisualRange(
    isSliderRange(value) ? value : [resolvedMin.value, resolvedMax.value],
    resolvedMin.value,
    resolvedMax.value,
    resolvedGap.value,
  );
});
const visualValue = computed(() =>
  clamp(
    typeof model.value === 'number' && Number.isFinite(model.value)
      ? (model.value as number)
      : resolvedMin.value,
  ),
);
const fillPercent = computed(() => {
  const range = resolvedMax.value - resolvedMin.value;
  return range === 0 ? 0 : ((visualValue.value - resolvedMin.value) / range) * 100;
});
const fillStartPercent = computed(() => (isRange.value ? percent(visualRange.value[0]) : 0));
const fillSizePercent = computed(() =>
  isRange.value ? percent(visualRange.value[1]) - percent(visualRange.value[0]) : fillPercent.value,
);
const visualDisplay = computed(() =>
  isRange.value
    ? `${visualRange.value[0]}${props.unit} – ${visualRange.value[1]}${props.unit}`
    : `${visualValue.value}${props.unit}`,
);
const ariaValueText = computed(() => (props.unit ? `${visualValue.value}${props.unit}` : null));
const hasError = computed(() => props.invalid || props.errors.length > 0);
function onInput(event: Event): void {
  const inputElement = event.target as HTMLInputElement;
  if (props.disabled || props.readonly) {
    inputElement.value = `${visualValue.value}`;
    return;
  }
  commit(Number(inputElement.value));
  inputElement.value = `${visualValue.value}`;
}
function onKeyDown(event: KeyboardEvent): void {
  const handledKeys = [
    'ArrowUp',
    'ArrowRight',
    'ArrowDown',
    'ArrowLeft',
    'PageUp',
    'PageDown',
    'Home',
    'End',
  ];
  if (!handledKeys.includes(event.key) || props.disabled) return;
  if (props.readonly) {
    event.preventDefault();
    return;
  }
  const current = visualValue.value;
  const step = resolvedStep.value;
  let next = current;
  if (event.key === 'ArrowUp' || event.key === 'ArrowRight') next += step;
  else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') next -= step;
  else if (event.key === 'PageUp') next += step * 10;
  else if (event.key === 'PageDown') next -= step * 10;
  else if (event.key === 'Home') next = resolvedMin.value;
  else if (event.key === 'End') next = resolvedMax.value;
  event.preventDefault();
  commit(next);
}
function onPointerDown(event: PointerEvent): void {
  if (props.disabled || props.readonly) {
    event.preventDefault();
    return;
  }
  activePointerId = event.pointerId;
}
function onPointerEnd(event: PointerEvent): void {
  if (event.pointerId === activePointerId) activePointerId = null;
}
function onBlur(): void {
  activePointerId = null;
  dispatch('touch');
}
function rangeThumbMin(thumb: SliderThumb): number {
  return thumb === 0 ? resolvedMin.value : visualRange.value[0] + resolvedGap.value;
}
function rangeThumbMax(thumb: SliderThumb): number {
  return thumb === 0 ? visualRange.value[1] - resolvedGap.value : resolvedMax.value;
}
function rangeThumbPercent(thumb: SliderThumb): number {
  return percent(visualRange.value[thumb]);
}
function rangeThumbLabel(thumb: SliderThumb): string {
  const es = applicationLocale.toLowerCase().startsWith('es');
  return `${props.label || props.ariaLabel || (es ? 'Deslizador' : 'Slider')} ${thumb === 0 ? (es ? 'mínimo' : 'minimum') : es ? 'máximo' : 'maximum'}`;
}
function rangeThumbText(thumb: SliderThumb): string {
  return `${visualRange.value[thumb]}${props.unit}`;
}
function onRangeFocus(thumb: SliderThumb): void {
  lastFocusedThumb = thumb;
}
function onRangeFocusOut(event: FocusEvent): void {
  if (!isRange.value) return;
  const next = event.relatedTarget;
  const wrap = event.currentTarget as HTMLElement;
  if (next instanceof Node && wrap.contains(next)) return;
  activePointerId = null;
  dispatch('touch');
}
function onRangeKeyDown(thumb: SliderThumb, event: KeyboardEvent): void {
  const step = resolvedStep.value;
  const current = visualRange.value[thumb];
  let candidate: number;
  switch (event.key) {
    case 'ArrowRight':
    case 'ArrowUp':
      candidate = current + step;
      break;
    case 'ArrowLeft':
    case 'ArrowDown':
      candidate = current - step;
      break;
    case 'PageUp':
      candidate = current + 10 * step;
      break;
    case 'PageDown':
      candidate = current - 10 * step;
      break;
    case 'Home':
      candidate = rangeThumbMin(thumb);
      break;
    case 'End':
      candidate = rangeThumbMax(thumb);
      break;
    default:
      return;
  }
  if (props.disabled) return;
  event.preventDefault();
  if (props.readonly) return;
  lastFocusedThumb = thumb;
  commitRange(thumb, candidate);
}
function onRangePointerDown(event: PointerEvent): void {
  if (!isRange.value) return;
  if (props.disabled || props.readonly) {
    event.preventDefault();
    return;
  }
  const candidate = pointerValue(event);
  const range = visualRange.value;
  const lowerDistance = Math.abs(candidate - range[0]);
  const upperDistance = Math.abs(candidate - range[1]);
  const thumb: SliderThumb =
    lowerDistance < upperDistance ? 0 : upperDistance < lowerDistance ? 1 : lastFocusedThumb;
  activePointerId = event.pointerId;
  activeThumb = thumb;
  lastFocusedThumb = thumb;
  const wrap = event.currentTarget as HTMLElement;
  wrap.setPointerCapture?.(event.pointerId);
  rangeThumbs.value[thumb]?.focus({ preventScroll: true });
  event.preventDefault();
  commitRange(thumb, candidate);
}
function onRangePointerMove(event: PointerEvent): void {
  if (!isRange.value || event.pointerId !== activePointerId) return;
  if (props.disabled || props.readonly) return;
  commitRange(activeThumb, pointerValue(event));
}
function onRangePointerEnd(event: PointerEvent): void {
  if (!isRange.value || event.pointerId !== activePointerId) return;
  activePointerId = null;
  const wrap = event.currentTarget as HTMLElement;
  if (wrap.hasPointerCapture?.(event.pointerId)) wrap.releasePointerCapture(event.pointerId);
}
function focus(options?: FocusOptions): void {
  if (isRange.value) rangeThumbs.value[lastFocusedThumb]?.focus(options);
  else nativeInput.value?.focus(options);
}
function reset(): void {
  activePointerId = null;
  lastFocusedThumb = 0;
}
function commit(candidate: number): void {
  if (!Number.isFinite(candidate)) return;
  const next = clamp(sliderSnap(candidate, resolvedMin.value, resolvedStep.value));
  if (!Object.is(next, model.value)) model.value = next as V;
}
function clamp(candidate: number): number {
  return sliderClamp(candidate, resolvedMin.value, resolvedMax.value);
}
function percent(value: number): number {
  const span = resolvedMax.value - resolvedMin.value;
  return span === 0 ? 0 : ((value - resolvedMin.value) / span) * 100;
}
function pointerValue(event: PointerEvent): number {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const span = resolvedMax.value - resolvedMin.value;
  const fraction =
    props.orientation === 'vertical'
      ? (rect.bottom - event.clientY) / (rect.height || 1)
      : (event.clientX - rect.left) / (rect.width || 1);
  return resolvedMin.value + sliderClamp(fraction, 0, 1) * span;
}
function commitRange(thumb: SliderThumb, candidate: number): void {
  if (!Number.isFinite(candidate)) return;
  const current = model.value;
  if (!isSliderRange(current)) return;
  const next = sliderCommitRange(
    current,
    thumb,
    candidate,
    resolvedMin.value,
    resolvedMax.value,
    resolvedStep.value,
    resolvedGap.value,
  );
  if (next[0] !== current[0] || next[1] !== current[1]) model.value = next as V;
}
defineExpose({
  thumbs,
  isRange,
  resolvedMin,
  resolvedMax,
  resolvedStep,
  resolvedGap,
  visualRange,
  visualValue,
  fillPercent,
  fillStartPercent,
  fillSizePercent,
  visualDisplay,
  ariaValueText,
  hasError,
  onInput,
  onKeyDown,
  onPointerDown,
  onPointerEnd,
  onBlur,
  rangeThumbMin,
  rangeThumbMax,
  rangeThumbPercent,
  rangeThumbLabel,
  rangeThumbText,
  onRangeFocus,
  onRangeFocusOut,
  onRangeKeyDown,
  onRangePointerDown,
  onRangePointerMove,
  onRangePointerEnd,
  focus,
  reset,
});
</script>
<template>
  <neu-slider :hidden="hidden"
    ><div
      class="neu-slider"
      :class="{
        'neu-slider--disabled': disabled,
        'neu-slider--readonly': readonly,
        'neu-slider--invalid': hasError,
        'neu-slider--vertical': orientation === 'vertical',
      }"
      ><template v-if="label"
        ><div class="neu-slider__header"
          ><label class="neu-slider__label" :id="nativeId + '-label'" :for="nativeId"
            >{{ ' ' }}{{ label }}{{ ' ' }}</label
          ><template v-if="showValue"
            ><span class="neu-slider__value">{{ visualDisplay }}</span></template
          ></div
        ></template
      ><template v-else-if="showValue"
        ><div class="neu-slider__header"
          ><span /><span class="neu-slider__value">{{ visualDisplay }}</span></div
        ></template
      ><div
        class="neu-slider__track-wrap"
        @pointerdown="onRangePointerDown($event)"
        @pointermove="onRangePointerMove($event)"
        @pointerup="onRangePointerEnd($event)"
        @pointercancel="onRangePointerEnd($event)"
        @lostpointercapture="onRangePointerEnd($event)"
        @focusout="onRangeFocusOut($event)"
        ><div class="neu-slider__track"
          ><div
            class="neu-slider__fill"
            :style="{
              left:
                (orientation === 'horizontal' ? fillStartPercent : null) == null
                  ? undefined
                  : (orientation === 'horizontal' ? fillStartPercent : null) + '%',
              width:
                (orientation === 'horizontal' ? fillSizePercent : null) == null
                  ? undefined
                  : (orientation === 'horizontal' ? fillSizePercent : null) + '%',
              bottom:
                (orientation === 'vertical' ? fillStartPercent : null) == null
                  ? undefined
                  : (orientation === 'vertical' ? fillStartPercent : null) + '%',
              height:
                (orientation === 'vertical' ? fillSizePercent : null) == null
                  ? undefined
                  : (orientation === 'vertical' ? fillSizePercent : null) + '%',
            }" /></div
        ><template v-if="!isRange"
          ><input
            class="neu-slider__input"
            type="range"
            :id="nativeId"
            :name="name || undefined"
            :min="resolvedMin"
            :max="resolvedMax"
            :step="resolvedStep"
            v-live-value="visualValue"
            :disabled="disabled"
            :aria-label="label ? undefined : ariaLabel || 'Slider'"
            :aria-labelledby="label ? nativeId + '-label' : undefined"
            :aria-describedby="ariaDescribedBy || undefined"
            :aria-valuenow="visualValue"
            :aria-valuemin="resolvedMin"
            :aria-valuemax="resolvedMax"
            :aria-valuetext="ariaValueText ?? undefined"
            :aria-orientation="orientation"
            :aria-invalid="hasError ? 'true' : undefined"
            :aria-required="required ? 'true' : undefined"
            :aria-readonly="readonly ? 'true' : undefined"
            :aria-busy="pending ? 'true' : undefined"
            @input="onInput($event)"
            @keydown="onKeyDown($event)"
            @pointerdown="onPointerDown($event)"
            @pointerup="onPointerEnd($event)"
            @pointercancel="onPointerEnd($event)"
            @blur="onBlur()"
            ref="nativeInput" /></template
        ><template v-else
          ><template v-for="(thumb, $index) in thumbs" :key="thumb"
            ><button
              type="button"
              class="neu-slider__range-thumb"
              role="slider"
              :id="nativeId + '-' + thumb"
              :disabled="disabled"
              :name="name || undefined"
              :aria-label="rangeThumbLabel(thumb)"
              :aria-describedby="ariaDescribedBy || undefined"
              :aria-orientation="orientation"
              :aria-valuenow="visualRange[thumb]"
              :aria-valuemin="rangeThumbMin(thumb)"
              :aria-valuemax="rangeThumbMax(thumb)"
              :aria-valuetext="rangeThumbText(thumb)"
              :aria-invalid="hasError ? 'true' : undefined"
              :aria-required="required ? 'true' : undefined"
              :aria-readonly="readonly ? 'true' : undefined"
              :aria-busy="pending ? 'true' : undefined"
              :style="{
                left:
                  (orientation === 'horizontal' ? rangeThumbPercent(thumb) : null) == null
                    ? undefined
                    : (orientation === 'horizontal' ? rangeThumbPercent(thumb) : null) + '%',
                bottom:
                  (orientation === 'vertical' ? rangeThumbPercent(thumb) : null) == null
                    ? undefined
                    : (orientation === 'vertical' ? rangeThumbPercent(thumb) : null) + '%',
              }"
              @focus="onRangeFocus(thumb)"
              @keydown="onRangeKeyDown(thumb, $event)"
              ref="rangeThumbs" /></template></template></div
      ><template v-if="showTicks"
        ><div class="neu-slider__ticks" aria-hidden="true"
          ><span>{{ resolvedMin }}{{ unit }}</span
          ><span>{{ (resolvedMax - resolvedMin) / 2 + resolvedMin }}{{ unit }}</span
          ><span>{{ resolvedMax }}{{ unit }}</span></div
        ></template
      ></div
    ></neu-slider
  >
</template>
<style lang="scss" src="./neu-slider.component.scss"></style>
