<script setup lang="ts">
import { computed } from 'vue';
const props = withDefaults(
  defineProps<{
    columns?: readonly NeuTimelineGridColumn[];
    rows?: readonly NeuTimelineGridRow[];
    density?: 'compact' | 'normal' | 'relaxed';
    stickyLabels?: boolean;
    minColumnWidth?: string;
    selectedItemId?: string | null;
    selectedSlot?: NeuTimelineGridSlotSelection | null;
  }>(),
  { density: 'normal', stickyLabels: true, minColumnWidth: '112px' },
);
import type {
  NeuTimelineGridColumn,
  NeuTimelineGridRow,
  NeuTimelineGridItem,
  NeuTimelineGridSlotSelection,
} from './types';
const emit = defineEmits<{
  itemClick: [NeuTimelineGridItem];
  slotClick: [NeuTimelineGridSlotSelection];
}>();
const columnList = computed(() => props.columns ?? []);
const _columnIndexMap = computed(() => {
  const indexMap = new Map<string, number>();
  columnList.value.forEach((column, index) => indexMap.set(column.id, index + 1));
  return indexMap;
});

const _validItemsByRow = computed(() => {
  const columns = _columnIndexMap.value;
  const projected = new Map<string, NeuTimelineGridItem[]>();
  for (const row of props.rows ?? []) {
    projected.set(
      row.id,
      row.items.filter((item) => columns.has(item.start)),
    );
  }
  return projected;
});

const occupiedColumns = computed(() => {
  const byRow = new Map<string, Set<number>>();
  for (const [rowId, items] of _validItemsByRow.value) {
    const occupied = new Set<number>();
    for (const item of items) {
      const { start, span } = itemPlacement(item);
      for (let column = start; column < start + span; column++) occupied.add(column);
    }
    byRow.set(rowId, occupied);
  }
  return byRow;
});

const gridTemplateColumns = computed(
  () =>
    `repeat(${Math.max(columnList.value.length, 1)}, minmax(var(--neu-timeline-grid-min-column-width), 1fr))`,
);

function validItems(row: NeuTimelineGridRow): NeuTimelineGridItem[] {
  return _validItemsByRow.value.get(row.id) ?? [];
}

function itemPlacement(item: NeuTimelineGridItem): { start: number; span: number } {
  const start = _columnIndexMap.value.get(item.start) ?? 1;
  const requested = item.span ?? 1;
  const span = Math.min(
    Math.max(1, Number.isFinite(requested) ? Math.floor(requested) : 1),
    Math.max(1, columnList.value.length - start + 1),
  );
  return { start, span };
}

function itemGridColumn(item: NeuTimelineGridItem): string {
  const { start, span } = itemPlacement(item);
  return `${start} / span ${span}`;
}

function slotGridColumn(columnId: string): string {
  const start = _columnIndexMap.value.get(columnId) ?? 1;
  return `${start} / span 1`;
}

function itemClass(item: NeuTimelineGridItem): string {
  const selectedClass = isItemSelected(item.id) ? ' neu-timeline-grid__item--selected' : '';
  return `neu-timeline-grid__item neu-timeline-grid__item--${item.tone ?? 'neutral'}${selectedClass}`;
}

function itemAriaLabel(row: NeuTimelineGridRow, item: NeuTimelineGridItem): string {
  return `${row.label}: ${item.title}`;
}

function slotAriaLabel(row: NeuTimelineGridRow, column: NeuTimelineGridColumn): string {
  return `${row.label}: ${column.label}`;
}

function slotKey(rowId: string, columnId: string): string {
  return `${rowId}:${columnId}`;
}

function isItemSelected(itemId: string): boolean {
  return props.selectedItemId === itemId;
}

function isSlotSelected(rowId: string, columnId: string): boolean {
  const selectedSlot = props.selectedSlot;
  return selectedSlot?.rowId === rowId && selectedSlot?.columnId === columnId;
}

function onSlotClick(rowId: string, columnId: string): void {
  emit('slotClick', { rowId, columnId });
}

defineExpose({
  validItems,
  itemGridColumn,
  slotGridColumn,
  slotKey,
  itemAriaLabel,
  slotAriaLabel,
  itemClass,
  isItemSelected,
  isSlotSelected,
  onSlotClick,
  gridTemplateColumns,
});
</script>
<template>
  <neu-timeline-grid
    :class="{
      'neu-timeline-grid--density-compact': density === 'compact',
      'neu-timeline-grid--density-relaxed': density === 'relaxed',
      'neu-timeline-grid--sticky-labels': stickyLabels,
    }"
    :style="{ '--neu-timeline-grid-min-column-width': minColumnWidth }"
    ><div class="neu-timeline-grid" tabindex="0"
      ><div class="neu-timeline-grid__header"
        ><div class="neu-timeline-grid__corner" aria-hidden="true" /><div
          class="neu-timeline-grid__header-track"
          :style="{ gridTemplateColumns }"
          ><div v-for="col in columns" :key="col.id" class="neu-timeline-grid__column"
            ><span class="neu-timeline-grid__column-label">{{ col.label }}</span
            ><span v-if="col.description" class="neu-timeline-grid__column-desc">{{
              col.description
            }}</span></div
          ></div
        ></div
      ><div class="neu-timeline-grid__body"
        ><section
          v-for="row in rows"
          :key="row.id"
          class="neu-timeline-grid__row"
          :aria-label="row.label"
          ><div class="neu-timeline-grid__row-label"
            ><strong>{{ row.label }}</strong
            ><span v-if="row.description">{{ row.description }}</span></div
          ><div class="neu-timeline-grid__track" :style="{ gridTemplateColumns }"
            ><button
              v-for="(col, i) in columns"
              :key="col.id"
              type="button"
              class="neu-timeline-grid__slot neu-timeline-grid__slot-button"
              :class="{ 'neu-timeline-grid__slot--selected': isSlotSelected(row.id, col.id) }"
              :style="{ gridColumn: slotGridColumn(col.id) }"
              :aria-label="slotAriaLabel(row, col)"
              :aria-pressed="isSlotSelected(row.id, col.id)"
              :data-slot-key="slotKey(row.id, col.id)"
              @click="onSlotClick(row.id, col.id)"
              ><template v-if="occupiedColumns.get(row.id)?.has(i + 1)"
                ><span class="neu-timeline-grid__edge" aria-hidden="true" /><span
                  class="neu-timeline-grid__edge"
                  aria-hidden="true" /></template></button
            ><button
              v-for="item in validItems(row)"
              :key="item.id"
              type="button"
              :class="itemClass(item)"
              :style="{ gridColumn: itemGridColumn(item) }"
              :aria-label="itemAriaLabel(row, item)"
              :aria-pressed="isItemSelected(item.id)"
              :data-item-id="item.id"
              @click="emit('itemClick', item)"
              ><span class="neu-timeline-grid__item-title">{{ item.title }}</span
              ><span v-if="item.subtitle" class="neu-timeline-grid__item-subtitle">{{
                item.subtitle
              }}</span
              ><span v-if="item.meta" class="neu-timeline-grid__item-meta">{{ item.meta }}</span></button
            ></div
          ></section
        ></div
      ></div
    ></neu-timeline-grid
  >
</template>
<style lang="scss" src="./neu-timeline-grid.component.scss"></style>
