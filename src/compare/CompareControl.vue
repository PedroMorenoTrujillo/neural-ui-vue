<script setup lang="ts">
import { computed, ref, onBeforeUnmount } from 'vue';
const props = withDefaults(
  defineProps<{
    value?: number;
    defaultValue?: number;
    orientation?: 'horizontal' | 'vertical';
    min?: number;
    max?: number;
    step?: number;
    slideOnHover?: boolean;
    disabled?: boolean;
  }>(),
  { defaultValue: 50, orientation: 'horizontal', min: 0, max: 100, step: 1 },
);
import { provide } from 'vue';
import { compareKey, type NeuCompareValueChangeEvent } from './context';
const emit = defineEmits<{
  valueChange: [NeuCompareValueChangeEvent];
  valueChangeEnd: [NeuCompareValueChangeEvent];
}>();
const host = ref<HTMLElement>();
const dragging = ref(false);
let activePointerId: number | null = null;
let lastInteractionValue: number | null = null;
onBeforeUnmount(() => finishPointer(null, false));
const currentValue = computed(() => normalizeValue(props.value ?? props.defaultValue));
const valuePercent = computed(() => {
  const span = normalizedMax() - normalizedMin();
  return span ? ((currentValue.value - normalizedMin()) / span) * 100 : 0;
});
const hostClasses = computed(() => ({
  'neu-compare': true,
  'neu-compare--vertical': props.orientation === 'vertical',
  'neu-compare--disabled': props.disabled,
  'neu-compare--dragging': dragging.value,
}));
function onRootPointerDown(event: PointerEvent): void {
  if (props.disabled || activePointerId !== null || (event.button !== undefined && event.button !== 0))
    return;
  activePointerId = event.pointerId;
  lastInteractionValue = currentValue.value;
  dragging.value = true;
  try {
    host.value!.setPointerCapture?.(event.pointerId);
  } catch {
    /* Synthetic events have no active browser pointer. */
  }
  updateFromPointer(event);
}
function onRootPointerMove(event: PointerEvent): void {
  if (props.disabled) return;
  if (activePointerId !== null) {
    if (event.pointerId === activePointerId) updateFromPointer(event);
  } else if (props.slideOnHover) updateFromPointer(event);
}
function onRootPointerUp(event: PointerEvent): void {
  if (event.pointerId === activePointerId) finishPointer(event, true);
}
function onRootPointerCancel(event: PointerEvent): void {
  if (event.pointerId === activePointerId) finishPointer(event, false);
}
function onInputChange(event: Event): void {
  if (props.disabled) return;
  const next = propose(event, Number((event.target as HTMLInputElement).value));
  if (next !== null) emit('valueChangeEnd', { originalEvent: event, value: next });
}
function onHandleKeyDown(event: KeyboardEvent): void {
  if (props.disabled) return;
  const step = normalizedStep();
  const rtl = isRtl();
  let next: number;
  switch (event.key) {
    case 'Home':
      next = normalizedMin();
      break;
    case 'End':
      next = normalizedMax();
      break;
    case 'ArrowRight':
      if (props.orientation !== 'horizontal') return;
      next = currentValue.value + (rtl ? -step : step);
      break;
    case 'ArrowLeft':
      if (props.orientation !== 'horizontal') return;
      next = currentValue.value + (rtl ? step : -step);
      break;
    case 'ArrowUp':
      if (props.orientation !== 'vertical') return;
      next = currentValue.value + step;
      break;
    case 'ArrowDown':
      if (props.orientation !== 'vertical') return;
      next = currentValue.value - step;
      break;
    default:
      return;
  }
  event.preventDefault();
  const proposed = propose(event, next);
  if (proposed !== null) emit('valueChangeEnd', { originalEvent: event, value: proposed });
}
function finishPointer(event: PointerEvent | null, completed: boolean): void {
  if (activePointerId === null) return;
  const pointerId = activePointerId;
  const last = lastInteractionValue;
  activePointerId = null;
  lastInteractionValue = null;
  dragging.value = false;
  try {
    host.value!.releasePointerCapture?.(pointerId);
  } catch {
    /* Capture can already be lost. */
  }
  if (completed && event && last !== null) emit('valueChangeEnd', { originalEvent: event, value: last });
}
function updateFromPointer(event: PointerEvent): void {
  const rect = host.value!.getBoundingClientRect();
  const position =
    props.orientation === 'vertical'
      ? 1 - (event.clientY - rect.top) / Math.max(rect.height, 1)
      : (event.clientX - rect.left) / Math.max(rect.width, 1);
  const ratio = props.orientation === 'horizontal' && isRtl() ? 1 - position : position;
  propose(
    event,
    normalizedMin() + Math.min(1, Math.max(0, ratio)) * (normalizedMax() - normalizedMin()),
  );
}
function propose(event: Event, value: number): number | null {
  const next = normalizeValue(value);
  if (next === (activePointerId === null ? currentValue.value : lastInteractionValue)) return null;
  if (activePointerId !== null) lastInteractionValue = next;
  emit('valueChange', { originalEvent: event, value: next });
  return next;
}
function isRtl(): boolean {
  const explicit = host.value!.closest('[dir]')?.getAttribute('dir');
  return explicit
    ? explicit.toLowerCase() === 'rtl'
    : host.value!.ownerDocument.defaultView?.getComputedStyle(host.value!).direction === 'rtl';
}
function normalizedMin(): number {
  const value = Number(props.min);
  return Number.isFinite(value) ? value : 0;
}
function normalizedMax(): number {
  const min = normalizedMin();
  const value = Number(props.max);
  return Number.isFinite(value) ? Math.max(min, value) : min;
}
function normalizedStep(): number {
  const value = Number(props.step);
  return Number.isFinite(value) && value > 0 ? value : 1;
}
function normalizeValue(value: number): number {
  const min = normalizedMin();
  const max = normalizedMax();
  const step = normalizedStep();
  const snapped = min + Math.round((value - min) / step) * step;
  return Math.min(max, Math.max(min, Number.isFinite(snapped) ? snapped : min));
}
provide(compareKey, { props, currentValue, valuePercent, onInputChange, onHandleKeyDown });
defineExpose({ dragging, currentValue, valuePercent, hostClasses, onInputChange, onHandleKeyDown });
</script>
<template>
  <neu-compare
    ref="host"
    :class="hostClasses"
    @pointerdown="onRootPointerDown"
    @pointermove="onRootPointerMove"
    @pointerup="onRootPointerUp"
    @pointercancel="onRootPointerCancel"
    @lostpointercapture="onRootPointerCancel"
    ><slot
  /></neu-compare>
</template>
<style lang="scss" src="./neu-compare.component.scss"></style>
