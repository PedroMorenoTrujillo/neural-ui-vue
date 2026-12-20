<script setup lang="ts" generic="T, K extends NeuVirtualListKey">
import { computed, ref, onMounted, onBeforeUnmount, shallowRef } from 'vue';
const props = withDefaults(
  defineProps<{
    items?: readonly T[];
    itemSize?: number;
    visibleRows?: number;
    itemKey: KeyFn<T, K>;
    emptyLabel?: string;
    variableHeight?: boolean;
  }>(),
  { itemSize: 48, visibleRows: 10, emptyLabel: 'No results' },
);
import { watchPostEffect } from 'vue';
import {
  duplicateVirtualListKeys,
  keyToken,
  projectMeasuredVirtualWindow,
  projectVirtualWindow,
} from './neu-virtual-list.engine';
import type {
  NeuVirtualItemContext,
  NeuVirtualListKey,
  NeuVirtualListRange,
  NeuVirtualListScrollTarget,
} from './neu-virtual-list.types';
type KeyFn<I, Q> = (item: I) => Q;
interface RenderedItem<I, Q extends NeuVirtualListKey> {
  item: I;
  index: number;
  track: string;
  context: NeuVirtualItemContext<I, Q>;
}
const list = computed(() => props.items ?? []);
const emit = defineEmits<{ rangeChange: [NeuVirtualListRange] }>();
const element = ref<HTMLElement>();
const position = shallowRef(0);
const measuredHeight = shallowRef<number | null>(null);
const browserActive = shallowRef(false);
const measureRows = computed(
  () => props.variableHeight && (!browserActive.value || typeof ResizeObserver !== 'undefined'),
);
const measurements = shallowRef<ReadonlyMap<string, number>>(new Map());
const rowTracks = computed(() => list.value.map((item, index) => rowTrack(item, index)));
let rowObserver: ResizeObserver | null = null;
let pendingAnchor: number | null = null;
let pendingFrame: number | null = null;
let resizeObserver: ResizeObserver | null = null;
let removeScrollListener: (() => void) | null = null;
let lastEmittedRange: NeuVirtualListRange | null = null;
let lastDuplicateSignature = '';

const normalizedItemSize = computed(() =>
  Number.isFinite(props.itemSize) && props.itemSize > 0 ? props.itemSize : 1,
);
const viewportBlockSize = computed(() => {
  const rows = props.visibleRows;
  return (Number.isFinite(rows) ? Math.max(1, Math.floor(rows)) : 1) * normalizedItemSize.value;
});
const prefixOffsets = computed(() => {
  if (!measureRows.value) return null;
  const sizes = measurements.value;
  const estimate = normalizedItemSize.value;
  const prefix = [0];
  rowTracks.value.forEach((track, index) => {
    prefix.push(prefix[index] + (sizes.get(track) ?? estimate));
  });
  return prefix;
});
const projected = computed(() => {
  const offsets = prefixOffsets.value;
  const height = measuredHeight.value ?? viewportBlockSize.value;
  if (offsets)
    return projectMeasuredVirtualWindow(offsets, position.value, height, normalizedItemSize.value);
  return projectVirtualWindow({
    scrollTop: position.value,
    viewportHeight: height,
    itemSize: props.itemSize,
    itemCount: list.value.length,
    overscan: 2,
  });
});
const duplicateKeys = computed(() => duplicateVirtualListKeys(list.value, props.itemKey));
const renderedItems = computed(() => {
  const rows: RenderedItem<T, K>[] = [];
  const items = list.value;
  const getKey = props.itemKey;
  const { render } = projected.value;
  for (let index = render.start; index < render.end; index++) {
    const item = items[index];
    const key = getKey(item);
    rows.push({
      item,
      index,
      track: rowTrack(item, index),
      context: { $implicit: item, item, index, key },
    });
  }
  return rows;
});

function rowTrack(item: T, index: number): string {
  const key = keyToken(props.itemKey(item));
  return duplicateKeys.value.has(key) ? `${key}@${index}` : key;
}

function recordHeights(entries: readonly ResizeObserverEntry[]): void {
  if (!element.value || !props.variableHeight) return;
  const before = prefixOffsets.value;
  if (!before) return;
  const tracks = rowTracks.value;
  const currentTracks = new Set(tracks);
  const previousHeights = measurements.value;
  const heights = new Map([...previousHeights].filter(([key]) => currentTracks.has(key)));
  let changed = false;
  for (const entry of entries) {
    const key = (entry.target as HTMLElement).dataset['virtualKey'];
    const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.target.getBoundingClientRect().height;
    if (
      key === undefined ||
      !currentTracks.has(key) ||
      !Number.isFinite(height) ||
      height <= 0 ||
      Math.abs((heights.get(key) ?? normalizedItemSize.value) - height) < 0.25
    )
      continue;
    heights.set(key, height);
    changed = true;
  }
  if (!changed && heights.size === previousHeights.size) return;
  const viewport = element.value!;
  const scrollTop = pendingAnchor ?? viewport.scrollTop;
  const height = measuredHeight.value ?? viewportBlockSize.value;
  const anchor = projectMeasuredVirtualWindow(before, scrollTop, height, normalizedItemSize.value)
    .visible.start;
  measurements.value = heights;
  const after = prefixOffsets.value;
  if (after && anchor < after.length - 1) {
    const intraRow = Math.max(0, scrollTop - before[anchor]);
    const extent = Math.max(0, after[anchor + 1] - after[anchor] - 1);
    const next = after[anchor] + Math.min(intraRow, extent);
    if (next !== scrollTop) {
      pendingAnchor = next;
      position.value = next;
    }
  }
}

/** Scrolls the applied client list; key lookup is an on-demand linear scan. */
function scrollTo(target: NeuVirtualListScrollTarget<K>): boolean {
  if (!browserActive.value || !element.value) return false;
  const items = list.value;
  let index: number;
  if ('index' in target) index = target.index;
  else {
    const requested = keyToken(target.key);
    const getKey = props.itemKey;
    index = items.findIndex((item) => keyToken(getKey(item)) === requested);
  }
  if (!Number.isInteger(index) || index < 0 || index >= items.length) return false;
  pendingAnchor = null;
  const viewport = element.value!;
  const offsets = prefixOffsets.value;
  const estimated = normalizedItemSize.value;
  const size = offsets ? offsets[index + 1] - offsets[index] : estimated;
  const height = viewport.clientHeight || viewportBlockSize.value;
  const top = offsets?.[index] ?? index * size;
  const align = target.align ?? 'nearest';
  let next = viewport.scrollTop;
  if (align === 'start') next = top;
  else if (align === 'center') next = top - (height - size) / 2;
  else if (align === 'end') next = top + size - height;
  else {
    // Both edges are valid anchors when the row is taller than the viewport.
    const endAligned = top + size - height;
    next = Math.max(Math.min(top, endAligned), Math.min(next, Math.max(top, endAligned)));
  }
  viewport.scrollTop = Math.max(
    0,
    Math.min(next, Math.max(0, (offsets?.[items.length] ?? items.length * size) - height)),
  );
  position.value = viewport.scrollTop;
  return true;
}
onMounted(() => {
  const el = element.value!;
  const update = () => {
    position.value = el.scrollTop;
    measuredHeight.value = el.clientHeight || viewportBlockSize.value;
  };
  const schedule = () => {
    if (pendingFrame === null)
      pendingFrame = requestAnimationFrame(() => {
        pendingFrame = null;
        update();
      });
  };
  el.addEventListener('scroll', schedule, { passive: true });
  removeScrollListener = () => el.removeEventListener('scroll', schedule);
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(schedule);
    resizeObserver.observe(el);
  }
  update();
  browserActive.value = true;
});
watchPostEffect((cleanup) => {
  if (!browserActive.value || !measureRows.value) return;
  renderedItems.value;
  const observer = (rowObserver ??= new ResizeObserver(recordHeights));
  const rows = element.value!.querySelectorAll(':scope > [data-virtual-key]');
  rows.forEach((row) => observer.observe(row, { box: 'border-box' }));
  cleanup(() => rows.forEach((row) => observer.unobserve(row)));
});
watchPostEffect(() => {
  prefixOffsets.value;
  if (pendingAnchor !== null && element.value) {
    element.value.scrollTop = pendingAnchor;
    pendingAnchor = null;
  }
});
watchPostEffect(() => {
  const range = projected.value.visible,
    duplicates = duplicateKeys.value;
  if (!browserActive.value) return;
  const signature = duplicates.size ? JSON.stringify([...duplicates]) : '';
  if (import.meta.env.DEV && signature && signature !== lastDuplicateSignature)
    console.warn('NeuVirtualList duplicate itemKey: ' + signature);
  lastDuplicateSignature = signature;
  if (lastEmittedRange?.start === range.start && lastEmittedRange.end === range.end) return;
  lastEmittedRange = range;
  emit('rangeChange', range);
});
onBeforeUnmount(() => {
  removeScrollListener?.();
  resizeObserver?.disconnect();
  rowObserver?.disconnect();
  if (pendingFrame !== null) cancelAnimationFrame(pendingFrame);
});
defineExpose({ scrollTo });
</script>
<template>
  <neu-virtual-list class="neu-virtual-list"
    ><div
      ref="element"
      class="neu-virtual-list__viewport"
      role="list"
      tabindex="0"
      :style="{ blockSize: viewportBlockSize + 'px', overflowAnchor: measureRows ? 'none' : undefined }"
      ><div
        class="neu-virtual-list__spacer"
        aria-hidden="true"
        :style="{ blockSize: projected.topSpacer + 'px' }" /><div
        v-for="row in renderedItems"
        :key="row.track"
        class="neu-virtual-list__item"
        role="listitem"
        :data-virtual-key="row.track"
        :aria-posinset="row.index + 1"
        :aria-setsize="list.length"
        :style="{ blockSize: measureRows ? undefined : projected.itemSize + 'px' }"
        ><slot name="item" v-bind="row.context">{{ ' ' + String(row.item) + ' ' }}</slot></div
      ><div
        class="neu-virtual-list__spacer"
        aria-hidden="true"
        :style="{ blockSize: projected.bottomSpacer + 'px' }" /></div
    ><div v-if="!list.length" class="neu-virtual-list__empty" role="status">{{
      emptyLabel
    }}</div></neu-virtual-list
  >
</template>
<style lang="scss" src="./neu-virtual-list.component.scss"></style>

<style>
/* The global reduced-motion rule gives every neu-* element a nonzero
   transition duration. Interpolating a spacer triggers scroll anchoring. */
@media (prefers-reduced-motion: reduce) {
  .neu-virtual-list__spacer {
    transition-property: none;
  }
}
</style>
