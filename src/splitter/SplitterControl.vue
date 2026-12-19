<script setup lang="ts">
import { computed, ref, inject, onMounted, onBeforeUnmount, shallowRef, useSlots } from 'vue';
const props = withDefaults(
  defineProps<{ orientation?: NeuSplitterDirection; panes?: readonly NeuSplitterPane[] }>(),
  { orientation: 'horizontal' },
);
import { Fragment, type VNode } from 'vue';
import { NEURAL_LOCALE } from '../foundation/locale';
import type { NeuSplitterDirection, NeuSplitterPane } from './types';
interface DragSession {
  pointerId: number;
  index: number;
  position: number;
  handle: HTMLElement;
}
const emit = defineEmits<{
  sizesChange: [readonly number[]];
  resizeStart: [readonly number[]];
  resize: [readonly number[]];
}>();
const hostEl = ref<HTMLElement>(),
  locale = inject(NEURAL_LOCALE, 'en');
const lang = () => (typeof document === 'undefined' ? locale : document.documentElement.lang || locale);
const _activeLocale = ref(lang());
const paneList = computed(() => props.panes ?? []);
let observer: MutationObserver | undefined;
onMounted(() => {
  observer = new MutationObserver(() => (_activeLocale.value = lang()));
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
});
onBeforeUnmount(() => {
  observer?.disconnect();
  _endDrag();
});
function _separatorLabel(index: number): string {
  const es = _activeLocale.value.toLowerCase().startsWith('es');
  return (es ? 'Separador ' : 'Separator ') + (index + 1);
}
const _appliedSizes = computed(() => {
  const panes = paneList.value;
  if (!panes.length) return [];
  const total = panes.reduce((sum, pane) => sum + (pane.size ?? 0), 0);
  const unspecified = panes.filter((pane) => pane.size === undefined).length;
  const remaining = unspecified ? (100 - total) / unspecified : 0;
  return panes.map((pane) => pane.size ?? remaining);
});
const _dragPreview = shallowRef<readonly number[] | null>(null);
const _sizes = computed(() => _dragPreview.value ?? _appliedSizes.value);
let _drag: DragSession | null = null;
function _onPointerDown(event: PointerEvent, index: number): void {
  if (!hostEl.value || event.button !== 0 || _drag) return;
  const handle = event.currentTarget as HTMLElement;
  const position = props.orientation === 'horizontal' ? event.clientX : event.clientY;
  _drag = { pointerId: event.pointerId, index, position, handle };
  _dragPreview.value = [..._appliedSizes.value];
  handle.setPointerCapture?.(event.pointerId);
  event.preventDefault();
  emit('resizeStart', [..._appliedSizes.value]);
}

function _onPointerMove(event: PointerEvent): void {
  const drag = _drag;
  if (!drag || drag.pointerId !== event.pointerId) return;
  const position = props.orientation === 'horizontal' ? event.clientX : event.clientY;
  const physicalDelta = position - drag.position;
  drag.position = position;
  const total = _containerSize();
  if (total <= 0) return;
  const sign = props.orientation === 'horizontal' && _isRtl() ? -1 : 1;
  const candidate = _proposePair(drag.index, (physicalDelta / total) * 100 * sign, _sizes.value);
  if (!candidate) return;
  _dragPreview.value = candidate;
  emit('resize', [...candidate]);
  emit('sizesChange', [...candidate]);
}

function _onPointerEnd(event: PointerEvent): void {
  if (_drag?.pointerId === event.pointerId) _endDrag();
}

function _endDrag(): void {
  const drag = _drag;
  _drag = null;
  _dragPreview.value = null;
  if (drag?.handle.hasPointerCapture?.(drag.pointerId)) {
    drag.handle.releasePointerCapture(drag.pointerId);
  }
}

function _onHandleKey(event: KeyboardEvent, index: number): void {
  const horizontal = props.orientation === 'horizontal';
  let physicalStep = 0;
  if (horizontal && event.key === 'ArrowLeft') physicalStep = -2;
  if (horizontal && event.key === 'ArrowRight') physicalStep = 2;
  if (!horizontal && event.key === 'ArrowUp') physicalStep = -2;
  if (!horizontal && event.key === 'ArrowDown') physicalStep = 2;
  if (!physicalStep) return;
  event.preventDefault();
  const candidate = _proposePair(
    index,
    physicalStep * (horizontal && _isRtl() ? -1 : 1),
    _appliedSizes.value,
  );
  if (candidate) emit('sizesChange', [...candidate]);
}

function _proposePair(index: number, delta: number, base: readonly number[]): number[] | null {
  if (base[index] == null || base[index + 1] == null) return null;
  const sizes = [...base];
  const [lower, upper] = _pairBounds(index, base);
  if (lower > upper) return null;
  const next = Math.max(lower, Math.min(upper, sizes[index] + delta));
  if (next === sizes[index]) return null;
  const pairTotal = sizes[index] + sizes[index + 1];
  sizes[index] = next;
  sizes[index + 1] = pairTotal - next;
  return sizes;
}

function _pairBounds(index: number, sizes: readonly number[]): readonly [number, number] {
  const total = _containerSize();
  const paneA = paneList.value[index];
  const paneB = paneList.value[index + 1];
  const pairTotal = sizes[index] + sizes[index + 1];
  const toPercent = (pixels: number) => (total > 0 ? (pixels / total) * 100 : 0);
  const minA = toPercent(paneA?.min ?? 0);
  const minB = toPercent(paneB?.min ?? 0);
  const maxA = paneA?.max == null || total <= 0 ? 100 : toPercent(paneA.max);
  const maxB = paneB?.max == null || total <= 0 ? 100 : toPercent(paneB.max);
  return [Math.max(0, minA, pairTotal - maxB), Math.min(100, maxA, pairTotal - minB)];
}

function _ariaMin(index: number): number {
  return _pairBounds(index, _sizes.value)[0];
}

function _ariaMax(index: number): number {
  return _pairBounds(index, _sizes.value)[1];
}

function _containerSize(): number {
  if (!hostEl.value) return 0;
  return props.orientation === 'horizontal' ? hostEl.value!.offsetWidth : hostEl.value!.offsetHeight;
}

function _isRtl(): boolean {
  const host = hostEl.value!;
  return host.ownerDocument.defaultView?.getComputedStyle(host).direction === 'rtl';
}

const slots = useSlots();
const flatten = (nodes: VNode[]): VNode[] =>
  nodes.flatMap((v) =>
    v.type === Fragment ? flatten(v.children as VNode[]) : v.type === 'neu-splitter-pane' ? [v] : [],
  );
const Pane = ({ index }: { index: number }) => flatten(slots.default?.() ?? [])[index];
</script>
<template>
  <neu-splitter ref="hostEl" class="neu-splitter" :class="'neu-splitter--' + orientation"
    ><div class="neu-splitter__projection-source" aria-hidden="true" /><template
      v-for="(size, i) in _sizes"
      :key="i"
      ><div
        class="neu-splitter__pane"
        :style="{
          flexBasis: size + '%',
          [orientation === 'horizontal' ? 'minWidth' : 'minHeight']: (paneList[i]?.min ?? 0) + 'px',
        }"
        ><div class="neu-splitter__pane-slot"><Pane :index="i" /></div></div
      ><div
        v-if="i < _sizes.length - 1"
        class="neu-splitter__handle"
        role="separator"
        tabindex="0"
        :aria-valuenow="size"
        :aria-valuemin="_ariaMin(i)"
        :aria-valuemax="_ariaMax(i)"
        :aria-orientation="orientation === 'horizontal' ? 'vertical' : 'horizontal'"
        :aria-label="_separatorLabel(i)"
        @pointerdown="_onPointerDown($event, i)"
        @pointermove="_onPointerMove"
        @pointerup="_onPointerEnd"
        @pointercancel="_onPointerEnd"
        @lostpointercapture="_onPointerEnd"
        @keydown="_onHandleKey($event, i)"
        ><span class="neu-splitter__handle-dots" aria-hidden="true" /></div></template
  ></neu-splitter>
</template>
<style lang="scss" src="./neu-splitter.component.scss"></style>
