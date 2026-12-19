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
    min?: number;
    max?: number;
    step?: number;
    size?: number;
    showValue?: boolean;
    ariaLabel?: string;
    ariaDescribedBy?: string;
    valueText?: ValueText;
  }>(),
  { label: '', name: '', min: 0, max: 100, step: 1, size: 80, showValue: true },
);
import { ref, computed, onBeforeUnmount } from 'vue';
import { useNeuId } from '../internal/id';

const generated = useNeuId('neu-knob-');
const id = computed(() => props.inputId ?? generated);
const emit = defineEmits<{ touch: [] }>();
const model = defineModel<number>('value', { default: 0 });
const host = ref<HTMLElement>();
const dial = ref<HTMLElement>();
type ValueText = (value: number) => string;

let dragStartAngle = 0;
let dragStartValue = 0;
let activePointerId: number | null = null;
let dragSessionDisposer: (() => void) | null = null;

const resolvedMin = computed(() => (Number.isFinite(props.min) ? (props.min as number) : 0));
const resolvedMax = computed(() =>
  Number.isFinite(props.max) ? Math.max(resolvedMin.value, props.max as number) : 100,
);
const resolvedValue = computed(() => (Number.isFinite(model.value) ? model.value : resolvedMin.value));
const visualValue = computed(() => clamp(resolvedValue.value));
const ariaValueNow = computed(() => (Number.isFinite(model.value) ? model.value : null));
const displayValue = computed(() => props.valueText?.(resolvedValue.value) ?? `${resolvedValue.value}`);
const ariaValueText = computed(() => props.valueText?.(resolvedValue.value) ?? null);
const hasError = computed(() => props.invalid || (props.errors ?? []).length > 0);
const strokeWidth = computed(() => Math.max(4, props.size * 0.1));
const radius = computed(() => (props.size - strokeWidth.value) / 2 - 2);
const circumference = computed(() => 2 * Math.PI * radius.value);
const arcLength = computed(() => (260 / 360) * circumference.value);
const normalizedValue = computed(() => {
  const range = resolvedMax.value - resolvedMin.value;
  return range === 0 ? 0 : (visualValue.value - resolvedMin.value) / range;
});
const arcDashArray = computed(() => `${arcLength.value} ${circumference.value}`);
const arcDashOffset = computed(() => arcLength.value * (1 - normalizedValue.value));
const indicatorAngle = computed(() => normalizedValue.value * 260 + 230);
const indicatorX = computed(() => props.size / 2);
const indicatorY = computed(() => props.size / 2 - radius.value);
const hostClasses = computed(() => ({
  'neu-knob': true,
  'neu-knob--disabled': props.disabled,
  'neu-knob--readonly': props.readonly,
  'neu-knob--invalid': hasError.value,
}));

function onPointerDown(event: PointerEvent): void {
  if (props.disabled || props.readonly || (event.button !== 0 && event.pointerType !== 'touch')) return;
  event.preventDefault();
  disposeDragSession();
  focus();
  activePointerId = event.pointerId;
  dragStartAngle = getAngle(event.clientX, event.clientY);
  dragStartValue = resolvedValue.value;
  const view = host.value!.ownerDocument.defaultView;
  if (!view) return;
  const onMove = (move: PointerEvent) => {
    if (move.pointerId === activePointerId) applyCircularDrag(move.clientX, move.clientY);
  };
  const onEnd = (end: PointerEvent) => {
    if (end.pointerId === activePointerId) disposeDragSession();
  };
  dragSessionDisposer = () => {
    view.removeEventListener('pointermove', onMove);
    view.removeEventListener('pointerup', onEnd);
    view.removeEventListener('pointercancel', onEnd);
    view.removeEventListener('blur', disposeDragSession);
    activePointerId = null;
    dragSessionDisposer = null;
  };
  view.addEventListener('pointermove', onMove);
  view.addEventListener('pointerup', onEnd);
  view.addEventListener('pointercancel', onEnd);
  view.addEventListener('blur', disposeDragSession);
}

function onKeyDown(event: KeyboardEvent): void {
  if (props.disabled || props.readonly) return;
  let next: number | null = null;
  if (event.key === 'ArrowUp' || event.key === 'ArrowRight') next = resolvedValue.value + resolvedStep();
  else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft')
    next = resolvedValue.value - resolvedStep();
  else if (event.key === 'Home') next = resolvedMin.value;
  else if (event.key === 'End') next = resolvedMax.value;
  if (next === null) return;
  event.preventDefault();
  commit(next);
}

function onBlur(): void {
  disposeDragSession();
  emit('touch');
}

function focus(options?: FocusOptions): void {
  dial.value!.focus(options);
}

function reset(): void {
  disposeDragSession();
}

const disposeDragSession = (): void => {
  dragSessionDisposer?.();
};

function getAngle(clientX: number, clientY: number): number {
  const rect = dial.value!.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  return Math.atan2(clientY - centerY, clientX - centerX) * (180 / Math.PI);
}

function applyCircularDrag(clientX: number, clientY: number): void {
  let deltaAngle = getAngle(clientX, clientY) - dragStartAngle;
  if (deltaAngle > 180) deltaAngle -= 360;
  if (deltaAngle < -180) deltaAngle += 360;
  const range = resolvedMax.value - resolvedMin.value;
  commit(dragStartValue + (deltaAngle / 260) * range);
}

function commit(candidate: number): void {
  const value = clamp(snap(candidate));
  if (Number.isFinite(value) && !Object.is(value, model.value)) model.value = value;
}

function resolvedStep(): number {
  return Number.isFinite(props.step) && props.step > 0 ? props.step : 1;
}

function snap(value: number): number {
  const step = resolvedStep();
  const minimum = resolvedMin.value;
  const precision = Math.max(decimalPlaces(step), decimalPlaces(minimum));
  return Number((minimum + Math.round((value - minimum) / step) * step).toFixed(precision));
}

function clamp(value: number): number {
  return Math.min(resolvedMax.value, Math.max(resolvedMin.value, value));
}

function decimalPlaces(value: number): number {
  const text = value.toString().toLowerCase();
  if (text.includes('e-')) return Number(text.split('e-')[1]);
  return text.includes('.') ? text.length - text.indexOf('.') - 1 : 0;
}
onBeforeUnmount(() => disposeDragSession());
defineExpose({ focus, reset, hasError, resolvedValue });
</script>
<template>
  <neu-knob ref="host" :class="hostClasses" :hidden="hidden"
    ><div
      ref="dial"
      class="neu-knob__dial"
      role="spinbutton"
      :tabindex="disabled ? -1 : 0"
      :id="id"
      :aria-valuemin="resolvedMin"
      :aria-valuemax="resolvedMax"
      :aria-valuenow="ariaValueNow ?? undefined"
      :aria-valuetext="ariaValueText ?? undefined"
      :aria-label="label ? undefined : ariaLabel || 'Knob'"
      :aria-labelledby="label ? id + '-label' : undefined"
      :aria-describedby="ariaDescribedBy || undefined"
      :aria-disabled="disabled || undefined"
      :aria-invalid="hasError || undefined"
      :aria-required="required || undefined"
      :aria-readonly="readonly || undefined"
      :aria-busy="pending || undefined"
      :style="{ width: size + 'px', height: size + 'px' }"
      @pointerdown="onPointerDown"
      @keydown="onKeyDown"
      @blur="onBlur"
      ><svg
        class="neu-knob__svg"
        :viewBox="'0 0 ' + size + ' ' + size"
        :width="size"
        :height="size"
        aria-hidden="true"
      >
        <circle
          class="neu-knob__track"
          :cx="size / 2"
          :cy="size / 2"
          :r="radius"
          fill="none"
          :stroke-width="strokeWidth"
          stroke-linecap="round"
          :stroke-dasharray="arcDashArray"
          stroke-dashoffset="0"
          :transform="'rotate(-220 ' + size / 2 + ' ' + size / 2 + ')'"
        />
        <circle
          class="neu-knob__value-arc"
          :cx="size / 2"
          :cy="size / 2"
          :r="radius"
          fill="none"
          :stroke-width="strokeWidth"
          stroke-linecap="round"
          :stroke-dasharray="arcDashArray"
          :stroke-dashoffset="arcDashOffset"
          :transform="'rotate(-220 ' + size / 2 + ' ' + size / 2 + ')'"
        />
        <circle
          class="neu-knob__indicator"
          :cx="indicatorX"
          :cy="indicatorY"
          :r="strokeWidth / 2 + 1"
          :transform="'rotate(' + indicatorAngle + ' ' + size / 2 + ' ' + size / 2 + ')'"
        /></svg
      ><span v-if="showValue" class="neu-knob__display">{{ displayValue }}</span></div
    ><span v-if="label" class="neu-knob__label" :id="id + '-label'">{{ label }}</span></neu-knob
  >
</template>
<style lang="scss" src="./neu-knob.component.scss"></style>
