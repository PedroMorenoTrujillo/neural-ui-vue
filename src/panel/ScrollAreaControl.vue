<script setup lang="ts">
import { ref, watch } from 'vue';
const props = withDefaults(
  defineProps<{
    maxHeight?: string;
    maxWidth?: string | null;
    enhanced?: boolean;
    variant?: 'auto' | 'hover' | 'scroll' | 'always' | 'hidden';
    mask?: boolean;
    tabindex?: number;
    step?: number;
    ariaLabel?: string;
  }>(),
  { maxHeight: '240px', variant: 'auto', mask: true, tabindex: 0, step: 40 },
);
import { useNeuId } from '../internal/id';
import {
  clampScroll,
  detectRtlScrollMode,
  logicalScrollLeftToRaw,
  rawScrollLeftToLogical,
  type RtlScrollMode,
} from './scroll-left';
import type { NeuScrollPosition } from './types';
const viewportId = useNeuId('neu-scroll-area-');
const viewport = ref<HTMLDivElement>();
const position = ref<NeuScrollPosition>({
  top: 0,
  left: 0,
  scrollHeight: 0,
  scrollWidth: 0,
  clientHeight: 0,
  clientWidth: 0,
});
const publish = defineEmits<{ scrollPositionChange: [NeuScrollPosition] }>();
let rtlScrollMode: RtlScrollMode | undefined;
watch(
  [viewport, () => props.enhanced],
  ([el, enabled], _, cleanup) => {
    if (!el) return;
    refresh();
    if (!enabled || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => refresh());
    observer.observe(el);
    cleanup(() => observer.disconnect());
  },
  { flush: 'post' },
);
function refresh(emit = false): void {
  const element = viewport.value!;
  const max = Math.max(0, element.scrollWidth - element.clientWidth);
  const rtl = isRtl();
  const next: NeuScrollPosition = {
    top: element.scrollTop,
    left: rawScrollLeftToLogical(element.scrollLeft, max, rtl, rtl ? scrollMode() : 'negative'),
    scrollHeight: element.scrollHeight,
    scrollWidth: element.scrollWidth,
    clientHeight: element.clientHeight,
    clientWidth: element.clientWidth,
  };
  position.value = next;
  if (emit) publish('scrollPositionChange', next);
}

function scrollTo(options: ScrollToOptions): void {
  const element = viewport.value!;
  const max = Math.max(0, element.scrollWidth - element.clientWidth);
  const rtl = options.left !== undefined && isRtl();
  const nativeOptions =
    options.left === undefined
      ? options
      : {
          ...options,
          left: logicalScrollLeftToRaw(options.left, max, rtl, rtl ? scrollMode() : 'negative'),
        };
  if (typeof element.scrollTo === 'function') {
    element.scrollTo(nativeOptions);
  } else {
    if (options.top !== undefined) element.scrollTop = options.top;
    if (nativeOptions.left !== undefined) element.scrollLeft = nativeOptions.left;
  }
  refresh();
}

function focus(options?: FocusOptions): void {
  viewport.value!.focus(options);
}

const maxScrollY = () => Math.max(0, position.value.scrollHeight - position.value.clientHeight);
const maxScrollX = () => Math.max(0, position.value.scrollWidth - position.value.clientWidth);
const canScrollY = () => maxScrollY() > 0;
const canScrollX = () => maxScrollX() > 0;
const thumbY = () =>
  canScrollY() ? Math.max((position.value.clientHeight / position.value.scrollHeight) * 100, 12) : 100;
const thumbX = () =>
  canScrollX() ? Math.max((position.value.clientWidth / position.value.scrollWidth) * 100, 12) : 100;
const thumbTransformY = () =>
  `translateY(${maxScrollY() ? (position.value.top / maxScrollY()) * (100 - thumbY()) : 0}%)`;
const thumbOffsetX = () => (maxScrollX() ? (position.value.left / maxScrollX()) * (100 - thumbX()) : 0);

function moveBy(axis: 'x' | 'y', event: MouseEvent): void {
  const bar = event.currentTarget as HTMLElement;
  const rect = bar.getBoundingClientRect();
  const coordinate = axis === 'x' ? event.clientX - rect.left : event.clientY - rect.top;
  const size = axis === 'x' ? rect.width : rect.height;
  const max = axis === 'x' ? maxScrollX() : maxScrollY();
  const ratio = size > 0 ? clampScroll(coordinate / size, 1) : 0;
  scrollTo(axis === 'x' ? { left: max * (isRtl() ? 1 - ratio : ratio) } : { top: max * ratio });
  refresh(true);
}

function onTrackPointerMove(axis: 'x' | 'y', event: PointerEvent): void {
  if (event.buttons === 1) moveBy(axis, event);
}

function onBarKey(event: KeyboardEvent, axis: 'x' | 'y'): void {
  const forward = axis === 'x' ? 'ArrowRight' : 'ArrowDown';
  const backward = axis === 'x' ? 'ArrowLeft' : 'ArrowUp';
  const element = viewport.value!;
  let amount: number | undefined;
  const physicalSign = axis === 'x' && isRtl() ? -1 : 1;
  if (event.key === forward) amount = props.step * physicalSign;
  if (event.key === backward) amount = -props.step * physicalSign;
  if (event.key === 'PageDown')
    amount = (axis === 'x' ? element.clientWidth : element.clientHeight) * physicalSign;
  if (event.key === 'PageUp')
    amount = -(axis === 'x' ? element.clientWidth : element.clientHeight) * physicalSign;
  if (event.key === 'Home') amount = -(axis === 'x' ? position.value.left : element.scrollTop);
  if (event.key === 'End')
    amount = axis === 'x' ? maxScrollX() - position.value.left : maxScrollY() - element.scrollTop;
  if (amount === undefined) return;
  event.preventDefault();
  if (axis === 'x') scrollTo({ left: position.value.left + amount });
  else element.scrollTop += amount;
  refresh(true);
}

function isRtl(): boolean {
  const element = viewport.value!;
  return document.defaultView?.getComputedStyle(element).direction === 'rtl';
}

function scrollMode(): RtlScrollMode {
  if (!rtlScrollMode && typeof document !== 'undefined') {
    rtlScrollMode = detectRtlScrollMode(document);
  }
  return rtlScrollMode ?? 'negative';
}
defineExpose({
  viewportId,
  viewport,
  position,
  refresh,
  scrollTo,
  focus,
  maxScrollY,
  maxScrollX,
  canScrollY,
  canScrollX,
  thumbY,
  thumbX,
  thumbTransformY,
  thumbOffsetX,
});
</script>
<template>
  <neu-scroll-area class="neu-scroll-area" :data-neu-scroll-variant="variant"
    ><div
      ref="viewport"
      :id="viewportId"
      class="neu-scroll-area__viewport"
      :class="{
        'neu-scroll-area__viewport--enhanced': enhanced,
        'neu-scroll-area__viewport--masked': mask,
      }"
      :style="{ maxHeight, maxWidth: maxWidth ?? undefined }"
      :role="ariaLabel ? 'region' : undefined"
      :aria-label="ariaLabel || undefined"
      :tabindex="tabindex"
      @scroll="refresh(true)"
      ><slot /></div
    ><template v-if="enhanced"
      ><div
        v-for="axis in ['y', 'x'] as const"
        :key="axis"
        class="neu-scroll-area__bar"
        :class="[
          'neu-scroll-area__bar--' + axis,
          { 'neu-scroll-area__bar--hidden': axis === 'y' ? !canScrollY() : !canScrollX() },
        ]"
        role="scrollbar"
        tabindex="0"
        :aria-orientation="axis === 'y' ? 'vertical' : 'horizontal'"
        :aria-label="ariaLabel || viewportId"
        :aria-controls="viewportId"
        aria-valuemin="0"
        :aria-valuemax="axis === 'y' ? maxScrollY() : maxScrollX()"
        :aria-valuenow="axis === 'y' ? position.top : position.left"
        @click="moveBy(axis, $event)"
        @pointermove="onTrackPointerMove(axis, $event)"
        @keydown="onBarKey($event, axis)"
        ><span
          class="neu-scroll-area__thumb"
          :style="
            axis === 'y'
              ? { height: thumbY() + '%', transform: thumbTransformY() }
              : { width: thumbX() + '%', insetInlineStart: thumbOffsetX() + '%' }
          " /></div></template
  ></neu-scroll-area>
</template>
