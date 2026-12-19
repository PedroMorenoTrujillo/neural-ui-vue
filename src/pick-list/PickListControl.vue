<script setup lang="ts" generic="T = NeuTransferItem, V = NeuOptionValue<T>">
import { computed, ref, shallowRef, watch, onBeforeUnmount, nextTick } from 'vue';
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
import type {
  NeuTransferItem,
  NeuPickListDragData,
  NeuPickListDropEvent,
  NeuListMove,
  NeuListLocation,
  NeuPickListMoveAllScope,
} from '../pick-list/types';
import {
  findOrderedDuplicate,
  moveSelectedVisible,
  pruneSelectedKeys,
  reorderVisible,
  transferSelected,
  visibleAnchorIndex,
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

type NeuPickAction = 'to-target' | 'to-source' | 'all-to-target' | 'all-to-source';

const NEU_LIST_LOCATIONS: readonly NeuListLocation[] = ['source', 'target'];
const NEU_PICK_ACTIONS: readonly NeuPickAction[] = [
  'to-target',
  'to-source',
  'all-to-target',
  'all-to-source',
];

const props = withDefaults(
  defineProps<{
    source?: readonly T[];
    target?: readonly T[];
    optionLabel?: NeuOptionLabelAccessor<T> | null;
    optionValue?: NeuOptionValueAccessor<T, V> | null;
    optionDisabled?: NeuOptionDisabledAccessor<T> | null;
    sourceHeader?: string;
    targetHeader?: string;
    filter?: boolean;
    filterConfig?: Readonly<NeuOptionFilterConfig<T>>;
    sourceFilterValue?: string | null;
    targetFilterValue?: string | null;
    filterPlaceholder?: string;
    sourceFilterLabel?: string;
    targetFilterLabel?: string;
    emptyFilterLabel?: string;
    moveAllScope?: NeuPickListMoveAllScope;
    dragDrop?: boolean;
    sourceSelectionKeys?: readonly V[] | undefined;
    targetSelectionKeys?: readonly V[] | undefined;
  }>(),
  {
    source: () => [],
    target: () => [],
    optionLabel: null,
    optionValue: null,
    optionDisabled: null,
    sourceHeader: 'Available',
    targetHeader: 'Selected',
    filter: false,
    filterConfig: () => ({}),
    sourceFilterValue: null,
    targetFilterValue: null,
    filterPlaceholder: 'Filter items',
    sourceFilterLabel: 'Filter available items',
    targetFilterLabel: 'Filter selected items',
    emptyFilterLabel: 'No matching items',
    moveAllScope: 'filtered',
    dragDrop: false,
    sourceSelectionKeys: undefined,
    targetSelectionKeys: undefined,
  },
);
const dispatch = defineEmits<{
  sourceChange: [T[]];
  targetChange: [T[]];
  sourceSelectionChange: [T[]];
  targetSelectionChange: [T[]];
  sourceFilterChange: [string];
  targetFilterChange: [string];
  itemDrop: [NeuPickListDropEvent<T>];
  itemsChange: [{ source: T[]; target: T[] }];
}>();
const root = ref<HTMLElement>();
let disposed = false;
onBeforeUnmount(() => (disposed = true));
const { groupAttrs, zoneAttrs, dragAttrs, handleAttrs } = useListDrag(
  ['source', 'target'],
  'neu-pick-list',
  () => props.dragDrop,
  onDrop,
);
const iconFallbackPath = listIconPath;
const iconFallbackText = listIconText;
const listLocations = NEU_LIST_LOCATIONS;
const directions = [-1, 1] as const;
const pickActions = NEU_PICK_ACTIONS;
const sourceSelection = shallowRef(new Set<V>());
const targetSelection = shallowRef(new Set<V>());
const sourceFilter = shallowRef('');
const targetFilter = shallowRef('');
const effectiveSourceFilter = computed(() => props.sourceFilterValue ?? sourceFilter.value);
const effectiveTargetFilter = computed(() => props.targetFilterValue ?? targetFilter.value);
const visibleSource = computed(() =>
  filterNeuOptions(props.source, effectiveSourceFilter.value, props.filterConfig, props.optionLabel),
);
const visibleTarget = computed(() =>
  filterNeuOptions(props.target, effectiveTargetFilter.value, props.filterConfig, props.optionLabel),
);
const duplicateKey = computed(() =>
  findOrderedDuplicate<T, V>(
    [
      ['source', props.source],
      ['target', props.target],
    ],
    (item) => optionValueOf(item),
  ),
);
let lastDuplicateDiagnostic = '';
function prune(): void {
  validIdentity();
  {
    const next = pruneSelectedKeys(sourceSelection.value, props.source, (item) => optionValueOf(item));
    if (next) sourceSelection.value = next;
  }
  {
    const next = pruneSelectedKeys(targetSelection.value, props.target, (item) => optionValueOf(item));
    if (next) targetSelection.value = next;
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
  const signature = `${duplicate.firstList}:${duplicate.firstIndex}:${duplicate.list}:${duplicate.index}:${String(duplicate.key)}`;
  if (import.meta.env.DEV && lastDuplicateDiagnostic !== signature)
    console.warn(
      `NeuPickList: duplicate semantic key ${String(duplicate.key)} at ${duplicate.firstList}[${duplicate.firstIndex}] and ${duplicate.list}[${duplicate.index}]; ordered interactions disabled.`,
    );
  lastDuplicateDiagnostic = signature;
  return false;
}
function columnHeader(location: NeuListLocation): string {
  return location === 'source' ? props.sourceHeader : props.targetHeader;
}
function columnFilterLabel(location: NeuListLocation): string {
  return location === 'source' ? props.sourceFilterLabel : props.targetFilterLabel;
}
function columnFilterValue(location: NeuListLocation): string {
  return location === 'source' ? effectiveSourceFilter.value : effectiveTargetFilter.value;
}
function columnItems(location: NeuListLocation): readonly T[] {
  return location === 'source' ? visibleSource.value : visibleTarget.value;
}
function isLocationSelected(item: T, location: NeuListLocation): boolean {
  return location === 'source' ? isSourceSelected(item) : isTargetSelected(item);
}
function toggleLocationFromTemplate(location: NeuListLocation, value: V): void {
  toggleLocation(location, value);
}
function toggleSource(value: V): void {
  toggleLocation('source', value);
}
function toggleTarget(value: V): void {
  toggleLocation('target', value);
}
function moveToTarget(): void {
  transfer('source', selectedSet('source'));
}
function moveToSource(): void {
  transfer('target', selectedSet('target'));
}
function moveAllToTarget(): void {
  transfer('source', valuesOf(props.moveAllScope === 'filtered' ? visibleSource.value : props.source));
}
function moveAllToSource(): void {
  transfer('target', valuesOf(props.moveAllScope === 'filtered' ? visibleTarget.value : props.target));
}
function moveIcon(move: NeuListMove) {
  return move === 'top' || move === 'up' ? iconArrowUp : iconArrowDown;
}
function pickActionLabel(action: NeuPickAction): string {
  return action === 'to-target'
    ? 'Move selected items to target'
    : action === 'to-source'
      ? 'Move selected items to source'
      : action === 'all-to-target'
        ? `Move all ${props.moveAllScope === 'filtered' ? 'visible ' : ''}items to target`
        : `Move all ${props.moveAllScope === 'filtered' ? 'visible ' : ''}items to source`;
}
function pickActionIcon(action: NeuPickAction) {
  return action === 'to-target' || action === 'all-to-target' ? iconArrowRight : iconArrowLeft;
}
function pickActionEnabled(action: NeuPickAction): boolean {
  if (duplicateKey.value) return false;
  return action === 'to-target'
    ? hasMovableSourceSelection()
    : action === 'to-source'
      ? hasMovableTargetSelection()
      : action === 'all-to-target'
        ? hasMovableSourceItems()
        : hasMovableTargetItems();
}
function runPickAction(action: NeuPickAction): void {
  if (action === 'to-target') moveToTarget();
  else if (action === 'to-source') moveToSource();
  else if (action === 'all-to-target') moveAllToTarget();
  else moveAllToSource();
}
function setFilter(location: NeuListLocation, event: Event | string): void {
  const value = typeof event === 'string' ? event : (event.target as HTMLInputElement).value;
  if (location === 'source') {
    if (props.sourceFilterValue === null) sourceFilter.value = value;
    dispatch('sourceFilterChange', value);
  } else {
    if (props.targetFilterValue === null) targetFilter.value = value;
    dispatch('targetFilterChange', value);
  }
}
function itemMoveLabel(item: T, direction: -1 | 1): string {
  return `Move ${optionLabelOf(item)} ${direction === -1 ? 'up' : 'down'}`;
}
function canMoveItem(location: NeuListLocation, index: number, direction: -1 | 1): boolean {
  if (duplicateKey.value) return false;
  const visible = columnItems(location);
  const destination = index + direction;
  return (
    index >= 0 &&
    index < visible.length &&
    destination >= 0 &&
    destination < visible.length &&
    !isOptionDisabled(visible[index]!) &&
    !isOptionDisabled(visible[destination]!)
  );
}
function moveItem(location: NeuListLocation, index: number, direction: -1 | 1): void {
  if (!canMoveItem(location, index, direction)) return;
  const visible = columnItems(location);
  const items = location === 'source' ? props.source : props.target;
  const next = reorderVisible(
    items,
    visible,
    optionValueOf(visible[index]!),
    index + direction,
    (item) => optionValueOf(item),
    (item) => isOptionDisabled(item),
  );
  if (next)
    commit(
      location === 'source' ? next : [...props.source],
      location === 'target' ? next : [...props.target],
    );
}
function reorderSelection(location: NeuListLocation, move: NeuListMove): void {
  if (!validIdentity()) return;
  const items = location === 'source' ? props.source : props.target;
  const visible = location === 'source' ? visibleSource.value : visibleTarget.value;
  const next = moveSelectedVisible(
    items,
    visible,
    [...selectedSet(location)],
    move,
    (item) => optionValueOf(item),
    (item) => isOptionDisabled(item),
  );
  if (!next) return;
  commit(
    location === 'source' ? next : [...props.source],
    location === 'target' ? next : [...props.target],
  );
}
function onDrop(event: NeuDropEvent<unknown, string>, target: NeuListLocation): void {
  const payload = event.data as NeuPickListDragData<T> | null;
  if (
    !validIdentity() ||
    !payload ||
    (payload.location !== 'source' && payload.location !== 'target') ||
    event.currentIndex === undefined ||
    !Number.isInteger(event.currentIndex) ||
    event.currentIndex < 0
  )
    return;
  const sourceItems = payload.location === 'source' ? props.source : props.target;
  const targetItems = target === 'source' ? props.source : props.target;
  const sourceVisible = payload.location === 'source' ? visibleSource.value : visibleTarget.value;
  const targetVisible = target === 'source' ? visibleSource.value : visibleTarget.value;
  const draggedKey = optionValueOf(payload.item);
  const previousIndex = sourceVisible.findIndex((item) =>
    neuOptionValuesEqual(optionValueOf(item), draggedKey),
  );
  const appliedIndex = indexOf(sourceItems, payload.item);
  if (previousIndex < 0 || appliedIndex < 0 || isOptionDisabled(sourceItems[appliedIndex]!)) return;
  let nextSource: T[];
  let nextTarget: T[];
  const currentIndex = Math.min(
    event.currentIndex,
    payload.location === target ? Math.max(0, targetVisible.length - 1) : targetVisible.length,
  );
  if (payload.location === target) {
    const reordered = reorderVisible(
      sourceItems,
      sourceVisible,
      draggedKey,
      currentIndex,
      (item) => optionValueOf(item),
      (item) => isOptionDisabled(item),
    );
    if (!reordered) return;
    nextSource = target === 'source' ? reordered : [...props.source];
    nextTarget = target === 'target' ? reordered : [...props.target];
  } else {
    const insertionIndex = visibleAnchorIndex(targetItems, targetVisible, currentIndex, (item) =>
      optionValueOf(item),
    );
    if (insertionIndex === null) return;
    const item = sourceItems[appliedIndex]!;
    const remaining = sourceItems.filter(
      (candidate) => !neuOptionValuesEqual(optionValueOf(candidate), draggedKey),
    );
    const inserted = [...targetItems];
    inserted.splice(insertionIndex, 0, item);
    nextSource = payload.location === 'source' ? remaining : inserted;
    nextTarget = payload.location === 'target' ? remaining : inserted;
  }
  const focusedBefore = root.value!.ownerDocument.activeElement;
  commit(nextSource, nextTarget);
  if (payload.location !== target) restoreTransferFocus(target, draggedKey, focusedBefore);
  dispatch('itemDrop', {
    item: sourceItems[appliedIndex]!,
    from: payload.location,
    to: target,
    previousIndex,
    currentIndex,
    interaction: event.interaction,
    originalEvent: event.originalEvent,
  });
}
function dragData(item: T, location: NeuListLocation): NeuPickListDragData<T> {
  return {
    item,
    location,
    index: indexOf(location === 'source' ? props.source : props.target, item),
  };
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
function isSourceSelected(option: T): boolean {
  return hasValue(selectedSet('source'), optionValueOf(option));
}
function isTargetSelected(option: T): boolean {
  return hasValue(selectedSet('target'), optionValueOf(option));
}
function hasSourceSelection(): boolean {
  const selected = selectedSet('source');
  return props.source.some((item) => hasValue(selected, optionValueOf(item)));
}
function hasTargetSelection(): boolean {
  const selected = selectedSet('target');
  return props.target.some((item) => hasValue(selected, optionValueOf(item)));
}
function hasMovableSourceSelection(): boolean {
  const selected = selectedSet('source');
  return props.source.some((item) => hasValue(selected, optionValueOf(item)) && !isOptionDisabled(item));
}
function hasMovableTargetSelection(): boolean {
  const selected = selectedSet('target');
  return props.target.some((item) => hasValue(selected, optionValueOf(item)) && !isOptionDisabled(item));
}
function hasMovableSourceItems(): boolean {
  return !duplicateKey.value && allCandidates('source').some((item) => !isOptionDisabled(item));
}
function hasMovableTargetItems(): boolean {
  return !duplicateKey.value && allCandidates('target').some((item) => !isOptionDisabled(item));
}
function toggleLocation(location: NeuListLocation, value: V): void {
  const items = location === 'source' ? props.source : props.target;
  if (disposed || !validIdentity() || isValueDisabled(items, value)) return;
  const next = toggleSet(selectedSet(location), value);
  if (location === 'source') {
    if (props.sourceSelectionKeys === undefined) sourceSelection.value = next;
    dispatch(
      'sourceSelectionChange',
      items.filter((item) => hasValue(next, optionValueOf(item))),
    );
  } else {
    if (props.targetSelectionKeys === undefined) targetSelection.value = next;
    dispatch(
      'targetSelectionChange',
      items.filter((item) => hasValue(next, optionValueOf(item))),
    );
  }
}
function transfer(from: NeuListLocation, selected: Set<V>): void {
  if (!validIdentity()) return;
  const sourceItems = from === 'source' ? props.source : props.target;
  const targetItems = from === 'source' ? props.target : props.source;
  const proposal = transferSelected(
    sourceItems,
    targetItems,
    [...selected],
    (item) => optionValueOf(item),
    (item) => isOptionDisabled(item),
  );
  if (!proposal) return;
  const movedKey = optionValueOf(proposal.target[targetItems.length]!);
  const focusedBefore = root.value!.ownerDocument.activeElement;
  commit(
    from === 'source' ? proposal.source : proposal.target,
    from === 'target' ? proposal.source : proposal.target,
  );
  restoreTransferFocus(from === 'source' ? 'target' : 'source', movedKey, focusedBefore);
}
function restoreTransferFocus(
  destination: NeuListLocation,
  movedKey: V,
  focusedBefore: Element | null,
): void {
  const host = root.value! as HTMLElement;
  if (!focusedBefore || !host.contains(focusedBefore)) return;
  nextTick(() => {
    if (disposed) return;
    const prior = focusedBefore as HTMLButtonElement;
    if (prior.isConnected && !prior.disabled) return;
    const columns = host.querySelectorAll<HTMLElement>('.neu-pick-list__column');
    const column = columns[destination === 'source' ? 0 : 1];
    if (!column) return;
    const visible = destination === 'source' ? visibleSource.value : visibleTarget.value;
    const index = visible.findIndex((item) => neuOptionValuesEqual(optionValueOf(item), movedKey));
    const options = column.querySelectorAll<HTMLButtonElement>('.neu-pick-list__option');
    const preferred = index < 0 ? null : options[index];
    const fallback = column.querySelector<HTMLElement>(
      '.neu-pick-list__option:not([disabled]), input:not([disabled]), button:not([disabled])',
    );
    (preferred && !preferred.disabled ? preferred : fallback)?.focus({ preventScroll: true });
  });
}
function selectedSet(location: NeuListLocation): Set<V> {
  const controlled = location === 'source' ? props.sourceSelectionKeys : props.targetSelectionKeys;
  return controlled === undefined
    ? location === 'source'
      ? sourceSelection.value
      : targetSelection.value
    : new Set(controlled);
}
function allCandidates(location: NeuListLocation): readonly T[] {
  if (props.moveAllScope === 'all') return location === 'source' ? props.source : props.target;
  return location === 'source' ? visibleSource.value : visibleTarget.value;
}
function valuesOf(items: readonly T[]): Set<V> {
  return new Set(items.map((item) => optionValueOf(item)));
}
function commit(source: T[], target: T[]): void {
  dispatch('sourceChange', source);
  dispatch('targetChange', target);
  dispatch('itemsChange', { source, target });
}
function toggleSet(source: Set<V>, value: V): Set<V> {
  const next = new Set(source);
  const existing = [...next].find((current) => neuOptionValuesEqual(current, value));
  existing === undefined ? next.add(value) : next.delete(existing);
  return next;
}
function hasValue(values: Set<V>, value: V): boolean {
  return [...values].some((candidate) => neuOptionValuesEqual(candidate, value));
}
function indexOf(items: readonly T[], item: T): number {
  const value = optionValueOf(item);
  return items.findIndex((candidate) => neuOptionValuesEqual(optionValueOf(candidate), value));
}
function isValueDisabled(options: readonly T[], value: V): boolean {
  const item = options.find((candidate) => neuOptionValuesEqual(optionValueOf(candidate), value));
  return !item || isOptionDisabled(item);
}
watch(() => [props.source, props.target, props.optionValue], prune, { immediate: true });
defineExpose({
  sourceSelection,
  targetSelection,
  effectiveSourceFilter,
  effectiveTargetFilter,
  visibleSource,
  visibleTarget,
  toggleSource,
  toggleTarget,
  moveToTarget,
  moveToSource,
  moveAllToTarget,
  moveAllToSource,
  setFilter,
  reorderSelection,
  onDrop,
  dragData,
  optionLabelOf,
  optionValueOf,
  isOptionDisabled,
  isSourceSelected,
  isTargetSelected,
  hasSourceSelection,
  hasTargetSelection,
  hasMovableSourceSelection,
  hasMovableTargetSelection,
  hasMovableSourceItems,
  hasMovableTargetItems,
});
</script>
<template>
  <neu-pick-list ref="root" class="neu-pick-list"
    ><div neudragdropgroup="" class="neu-pick-list__layout" v-bind="groupAttrs"
      ><template v-for="location in listLocations" :key="location"
        ><section class="neu-pick-list__column" :aria-label="columnHeader(location)"
          ><h3>{{ columnHeader(location) }}</h3
          ><template v-if="filter"
            ><input
              class="neu-pick-list__filter"
              type="search"
              :aria-label="columnFilterLabel(location)"
              v-live-value="columnFilterValue(location)"
              :placeholder="filterPlaceholder"
              @input="setFilter(location, $event)" /></template
          ><div
            class="neu-pick-list__list"
            neudropscope="neu-pick-list"
            neudroprole="list"
            v-bind="zoneAttrs(location, 'Drop into ' + columnHeader(location), 'list')"
            ><template v-if="columnItems(location).length"
              ><template
                v-for="(item, index) in columnItems(location)"
                :key="identityTrackKey(item, index) as PropertyKey"
                ><div
                  class="neu-pick-list__item"
                  neudragscope="neu-pick-list"
                  neudragrole="listitem"
                  :class="{ 'neu-pick-list__item--draggable': dragDrop }"
                  v-bind="dragAttrs(dragData(item, location), isOptionDisabled(item), 'listitem')"
                  ><template v-if="dragDrop"
                    ><span
                      neudraghandle=""
                      class="neu-pick-list__drag-handle"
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
                    type="button"
                    class="neu-pick-list__option"
                    :disabled="isOptionDisabled(item)"
                    :aria-pressed="isLocationSelected(item, location)"
                    :class="{ 'is-selected': isLocationSelected(item, location) }"
                    @click="toggleLocationFromTemplate(location, optionValueOf(item))"
                    ><template v-if="$slots.item"
                      ><slot
                        name="item"
                        v-bind="{
                          item,
                          $implicit: item,
                          selected: isLocationSelected(item, location),
                          location,
                        }" /></template
                    ><template v-else>{{ ' ' }}{{ optionLabelOf(item) }}{{ ' ' }}</template></button
                  ><template v-for="direction in directions" :key="direction"
                    ><NeuButton
                      class="neu-pick-list__item-move"
                      type="button"
                      tone="neutral"
                      variant="ghost"
                      size="sm"
                      :iconOnly="true"
                      :ariaLabel="itemMoveLabel(item, direction)"
                      :disabled="!canMoveItem(location, index, direction)"
                      @click="
                        $event.stopPropagation();
                        moveItem(location, index, direction);
                      "
                      v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
                      ><IconOutlet
                        size="1em"
                        aria-hidden="true"
                        :icon="moveIcon(direction === -1 ? 'up' : 'down')"
                        :fallbackPath="iconFallbackPath(moveIcon(direction === -1 ? 'up' : 'down'))"
                        :fallbackText="iconFallbackText(moveIcon(direction === -1 ? 'up' : 'down'))"
                        v-bind="{ '^size': '1em' }" /></NeuButton></template></div></template></template
            ><template v-else
              ><div class="neu-pick-list__empty" role="listitem">{{ emptyFilterLabel }}</div></template
            ></div
          ></section
        ><template v-if="location === 'source'"
          ><div class="neu-pick-list__actions"
            ><template v-for="action in pickActions" :key="action"
              ><NeuButton
                type="button"
                tone="neutral"
                variant="ghost"
                size="sm"
                :iconOnly="true"
                :ariaLabel="pickActionLabel(action)"
                :disabled="!pickActionEnabled(action)"
                @click="runPickAction(action)"
                v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
                ><IconOutlet
                  size="1em"
                  aria-hidden="true"
                  :icon="pickActionIcon(action)"
                  :fallbackPath="iconFallbackPath(pickActionIcon(action))"
                  :fallbackText="iconFallbackText(pickActionIcon(action))"
                  v-bind="{ '^size': '1em' }" /><template
                  v-if="action === 'all-to-target' || action === 'all-to-source'"
                  ><IconOutlet
                    size="1em"
                    aria-hidden="true"
                    :icon="pickActionIcon(action)"
                    :fallbackPath="iconFallbackPath(pickActionIcon(action))"
                    :fallbackText="iconFallbackText(pickActionIcon(action))"
                    v-bind="{
                      '^size': '1em',
                    }" /></template></NeuButton></template></div></template></template></div
  ></neu-pick-list>
</template>
