<script setup lang="ts" generic="T = NeuTransferItem, V = NeuOptionValue<T>">
import { computed, shallowRef, watch } from 'vue';
import NeuButton from '../button/ButtonControl.vue';
import IconOutlet from '../internal/IconOutlet.vue';
import {
  neuMoveLeftIconPath,
  neuMoveRightIconPath,
  neuMoveUpIconPath,
  neuMoveDownIconPath,
} from '../internal/neu-icon-fallbacks';
import {
  neuIconArrowLeft as iconArrowLeft,
  neuIconArrowRight as iconArrowRight,
  neuIconArrowUp as iconArrowUp,
  neuIconArrowDown as iconArrowDown,
  neuIconDrag as iconDrag,
} from '../internal/neu-semantic-icons';
import { vLiveValue } from '../internal/native-state';
import { useListDrag } from '../drag-drop/useListDrag';
import type { NeuDropEvent } from '../drag-drop/types';
import type { NeuTransferItem, NeuPickListDropEvent, NeuListMove } from '../pick-list/types';
import {
  findOrderedDuplicate,
  moveSelectedVisible,
  pruneSelectedKeys,
  reorderVisible,
} from '../pick-list/neu-ordered-list.engine';
import { filterNeuOptions } from '../internal/neu-option-foundation';
import {
  type NeuOptionDisabledAccessor,
  type NeuOptionFilterConfig,
  type NeuOptionLabelAccessor,
  type NeuOptionValue,
  type NeuOptionValueAccessor,
  neuOptionValuesEqual,
  resolveNeuOptionDisabled,
  resolveNeuOptionLabel,
  resolveNeuOptionValue,
} from '../option-api/neu-option-api';

// Fixed list affordances must not retain the fallback catalog for other controls.
function listIconPath(key: string): string | null {
  switch (key) {
    case iconArrowLeft:
      return neuMoveLeftIconPath;
    case iconArrowRight:
      return neuMoveRightIconPath;
    case iconArrowUp:
      return neuMoveUpIconPath;
    case iconArrowDown:
      return neuMoveDownIconPath;
    default:
      return null;
  }
}

function listIconText(key: string): string | null {
  return key === iconDrag ? '⋮⋮' : null;
}

const NEU_LIST_MOVES: readonly NeuListMove[] = ['top', 'up', 'down', 'bottom'];

const props = withDefaults(
  defineProps<{
    items?: readonly T[];
    optionLabel?: NeuOptionLabelAccessor<T> | null;
    optionValue?: NeuOptionValueAccessor<T, V> | null;
    optionDisabled?: NeuOptionDisabledAccessor<T> | null;
    selectionKeys?: readonly V[] | undefined;
    filter?: boolean;
    filterValue?: string | null;
    filterConfig?: Readonly<NeuOptionFilterConfig<T>>;
    filterPlaceholder?: string;
    filterLabel?: string;
    emptyFilterLabel?: string;
    ariaLabel?: string;
    dragDrop?: boolean;
  }>(),
  {
    items: () => [],
    optionLabel: null,
    optionValue: null,
    optionDisabled: null,
    selectionKeys: undefined,
    filter: false,
    filterValue: null,
    filterConfig: () => ({}),
    filterPlaceholder: 'Filter items',
    filterLabel: 'Filter ordered items',
    emptyFilterLabel: 'No matching items',
    ariaLabel: 'Ordered items',
    dragDrop: false,
  },
);
const dispatch = defineEmits<{
  orderChange: [T[]];
  selectionChange: [T[]];
  filterChange: [string];
  itemDrop: [NeuPickListDropEvent<T>];
}>();
const { groupAttrs, zoneAttrs, dragAttrs, handleAttrs } = useListDrag(
  ['order'],
  'neu-order-list',
  () => props.dragDrop,
  onDrop,
);
const iconFallbackPath = listIconPath;
const iconFallbackText = listIconText;
const listMoves = NEU_LIST_MOVES;
const directions = [-1, 1] as const;
const internalSelection = shallowRef(new Set<V>());
const internalFilter = shallowRef('');
const effectiveFilter = computed(() => props.filterValue ?? internalFilter.value);
const visibleItems = computed(() =>
  filterNeuOptions(props.items, effectiveFilter.value, props.filterConfig, props.optionLabel),
);
const duplicateKey = computed(() =>
  findOrderedDuplicate<T, V>([['items', props.items]], (item) => optionValueOf(item)),
);
let lastDuplicateDiagnostic = '';
function prune(): void {
  validIdentity();
  {
    const next = pruneSelectedKeys(internalSelection.value, props.items, (item) => optionValueOf(item));
    if (next) internalSelection.value = next;
  }
}
function identityTrackKey(item: T, index: number): unknown {
  return duplicateKey.value ? index : optionValueOf(item);
}
function validIdentity(): boolean {
  const duplicate = duplicateKey.value;
  if (!duplicate) {
    lastDuplicateDiagnostic = '';
    return true;
  }
  const signature = `${duplicate.firstIndex}:${duplicate.index}:${String(duplicate.key)}`;
  if (import.meta.env.DEV && lastDuplicateDiagnostic !== signature)
    console.warn(
      `NeuOrderList: duplicate semantic key ${String(duplicate.key)} at items[${duplicate.firstIndex}] and items[${duplicate.index}]; ordered interactions disabled.`,
    );
  lastDuplicateDiagnostic = signature;
  return false;
}
function orderActionLabel(move: NeuListMove): string {
  return `Move selected items ${move === 'top' ? 'to top' : move === 'bottom' ? 'to bottom' : move}`;
}
function itemMoveLabel(item: T, direction: -1 | 1): string {
  return `Move ${optionLabelOf(item)} ${direction === -1 ? 'up' : 'down'}`;
}
function moveIcon(move: NeuListMove) {
  return move === 'top' || move === 'up' ? iconArrowUp : iconArrowDown;
}
function move(index: number, direction: -1 | 1): void {
  if (!canMove(index, direction)) return;
  const visible = visibleItems.value;
  const next = reorderVisible(
    props.items,
    visible,
    optionValueOf(visible[index]!),
    index + direction,
    (item) => optionValueOf(item),
    (item) => isOptionDisabled(item),
  );
  if (next) dispatch('orderChange', next);
}
function canMove(index: number, direction: -1 | 1): boolean {
  if (duplicateKey.value) return false;
  const visible = visibleItems.value;
  const target = index + direction;
  return (
    index >= 0 &&
    target >= 0 &&
    target < visible.length &&
    !isOptionDisabled(visible[index]!) &&
    !isOptionDisabled(visible[target]!)
  );
}
function toggle(item: T): void {
  if (!validIdentity() || isOptionDisabled(item)) return;
  const next = new Set(selectedSet());
  const value = optionValueOf(item);
  const existing = [...next].find((key) => neuOptionValuesEqual(key, value));
  existing === undefined ? next.add(value) : next.delete(existing);
  if (props.selectionKeys === undefined) internalSelection.value = next;
  dispatch(
    'selectionChange',
    props.items.filter((candidate) => hasValue(next, optionValueOf(candidate))),
  );
}
function moveSelection(move: NeuListMove): void {
  if (!validIdentity()) return;
  const next = moveSelectedVisible(
    props.items,
    visibleItems.value,
    [...selectedSet()],
    move,
    (item) => optionValueOf(item),
    (item) => isOptionDisabled(item),
  );
  if (next) dispatch('orderChange', next);
}
function setFilter(event: Event | string): void {
  const value = typeof event === 'string' ? event : (event.target as HTMLInputElement).value;
  if (props.filterValue === null) internalFilter.value = value;
  dispatch('filterChange', value);
}
function onDrop(event: NeuDropEvent<unknown, string>): void {
  if (
    !validIdentity() ||
    event.currentIndex === undefined ||
    !Number.isInteger(event.currentIndex) ||
    event.currentIndex < 0
  )
    return;
  const item = event.data as T;
  const key = optionValueOf(item);
  const visible = visibleItems.value;
  const previousIndex = visible.findIndex((candidate) =>
    neuOptionValuesEqual(optionValueOf(candidate), key),
  );
  if (previousIndex < 0) return;
  const currentIndex = Math.min(event.currentIndex, visible.length - 1);
  const next = reorderVisible(
    props.items,
    visible,
    key,
    currentIndex,
    (candidate) => optionValueOf(candidate),
    (candidate) => isOptionDisabled(candidate),
  );
  if (!next) return;
  dispatch('orderChange', next);
  dispatch('itemDrop', {
    item: visible[previousIndex]!,
    from: 'source',
    to: 'source',
    previousIndex,
    currentIndex,
    interaction: event.interaction,
    originalEvent: event.originalEvent,
  });
}
function hasSelection(): boolean {
  return props.items.some((item) => isSelected(item));
}
function isSelected(item: T): boolean {
  return hasValue(selectedSet(), optionValueOf(item));
}
function dataIndex(item: T): number {
  const value = optionValueOf(item);
  return props.items.findIndex((candidate) => neuOptionValuesEqual(optionValueOf(candidate), value));
}
function optionLabelOf(option: T): string {
  return resolveNeuOptionLabel(option, props.optionLabel);
}
function optionValueOf(option: T): V {
  return resolveNeuOptionValue<T, V>(option, props.optionValue);
}
function isOptionDisabled(option: T): boolean {
  return resolveNeuOptionDisabled(option, props.optionDisabled);
}
function selectedSet(): Set<V> {
  return props.selectionKeys === undefined ? internalSelection.value : new Set(props.selectionKeys);
}
function hasValue(values: Set<V>, value: V): boolean {
  return [...values].some((candidate) => neuOptionValuesEqual(candidate, value));
}
watch(() => [props.items, props.optionValue], prune, { immediate: true });
defineExpose({
  effectiveFilter,
  visibleItems,
  move,
  canMove,
  toggle,
  moveSelection,
  setFilter,
  onDrop,
  hasSelection,
  isSelected,
  dataIndex,
  optionLabelOf,
  optionValueOf,
  isOptionDisabled,
});
</script>
<template>
  <neu-order-list class="neu-order-list"
    ><template v-if="filter"
      ><input
        class="neu-order-list__filter"
        type="search"
        :aria-label="filterLabel"
        v-live-value="effectiveFilter"
        :placeholder="filterPlaceholder"
        @input="setFilter($event)" /></template
    ><div neudragdropgroup="" v-bind="groupAttrs"
      ><div
        class="neu-order-list__items"
        neudropscope="neu-order-list"
        neudroprole="group"
        v-bind="zoneAttrs('order', 'Reorder ' + ariaLabel, 'group')"
        ><template v-if="visibleItems.length"
          ><template
            v-for="(item, index) in visibleItems"
            :key="identityTrackKey(item, index) as PropertyKey"
            ><div
              class="neu-order-list__item"
              neudragscope="neu-order-list"
              neudragrole="group"
              :class="{ 'is-selected': isSelected(item), 'neu-order-list__item--draggable': dragDrop }"
              v-bind="dragAttrs(item, isOptionDisabled(item), 'group')"
              ><template v-if="dragDrop"
                ><span
                  neudraghandle=""
                  class="neu-order-list__drag-handle"
                  aria-hidden="true"
                  v-bind="handleAttrs(isOptionDisabled(item))"
                  ><IconOutlet
                    size="1em"
                    aria-hidden="true"
                    :icon="iconDrag"
                    :fallbackPath="iconFallbackPath(iconDrag)"
                    :fallbackText="iconFallbackText(iconDrag)"
                    v-bind="{ '^size': '1em' }" /></span></template
              ><button
                class="neu-order-list__option"
                type="button"
                :aria-pressed="isSelected(item)"
                :disabled="isOptionDisabled(item)"
                @click="toggle(item)"
                ><template v-if="$slots.item"
                  ><slot
                    name="item"
                    v-bind="{
                      item,
                      $implicit: item,
                      index: dataIndex(item),
                      selected: isSelected(item),
                    }" /></template
                ><template v-else
                  ><span>{{ optionLabelOf(item) }}</span></template
                ></button
              ><template v-for="direction in directions" :key="direction"
                ><NeuButton
                  type="button"
                  tone="neutral"
                  variant="ghost"
                  size="sm"
                  :iconOnly="true"
                  :ariaLabel="itemMoveLabel(item, direction)"
                  :disabled="!canMove(index, direction)"
                  @click="
                    $event.stopPropagation();
                    move(index, direction);
                  "
                  v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
                  ><IconOutlet
                    size="1em"
                    aria-hidden="true"
                    :icon="direction === -1 ? iconArrowUp : iconArrowDown"
                    :fallbackPath="iconFallbackPath(direction === -1 ? iconArrowUp : iconArrowDown)"
                    :fallbackText="iconFallbackText(direction === -1 ? iconArrowUp : iconArrowDown)"
                    v-bind="{ '^size': '1em' }" /></NeuButton></template></div></template></template
        ><template v-else
          ><div class="neu-pick-list__empty" role="status">{{ emptyFilterLabel }}</div></template
        ></div
      ></div
    ><template v-if="hasSelection()"
      ><div class="neu-order-list__toolbar" aria-label="Reorder selected items"
        ><template v-for="move in listMoves" :key="move"
          ><NeuButton
            type="button"
            tone="neutral"
            variant="ghost"
            size="sm"
            :iconOnly="true"
            :ariaLabel="orderActionLabel(move)"
            @click="moveSelection(move)"
            v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
            ><IconOutlet
              size="1em"
              aria-hidden="true"
              :icon="moveIcon(move)"
              :fallbackPath="iconFallbackPath(moveIcon(move))"
              :fallbackText="iconFallbackText(moveIcon(move))"
              v-bind="{ '^size': '1em' }" /><template v-if="move === 'top' || move === 'bottom'"
              ><IconOutlet
                size="1em"
                aria-hidden="true"
                :icon="moveIcon(move)"
                :fallbackPath="iconFallbackPath(moveIcon(move))"
                :fallbackText="iconFallbackText(moveIcon(move))"
                v-bind="{ '^size': '1em' }" /></template></NeuButton></template></div></template
  ></neu-order-list>
</template>
