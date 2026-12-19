<script
  setup
  lang="ts"
  generic="
    T = NeuListboxOption,
    V = NeuOptionValue<T>,
    M extends NeuSelectionMode = 'single',
    G = unknown
  "
>
import { ref, shallowRef, computed, watch, onBeforeUnmount } from 'vue';
import { useNeuId } from '../internal/id';
import { vLiveValue } from '../internal/native-state';
import { useListDrag } from '../drag-drop/useListDrag';
import type { NeuDropEvent } from '../drag-drop/types';
import type { NeuListboxOption, NeuListboxDropEvent } from './types';
import {
  NeuOptionDisabledAccessor,
  NeuOptionFilterConfig,
  NeuOptionGroupConfig,
  NeuOptionActivatedEvent,
  NeuOptionDataRequest,
  NeuOptionLabelAccessor,
  NeuOptionLazyRequest,
  NeuOptionValue,
  NeuSelectionMode,
  NeuSelectionValue,
  NeuViewportRange,
  resolveNeuOptionDisabled,
  resolveNeuOptionLabel,
  resolveNeuOptionValue,
} from '../option-api/neu-option-api';
import {
  InternalNeuOptionActiveRowController,
  InternalNeuOptionTypeaheadController,
  deriveNeuOptionActiveDescendant,
  deriveNeuOptionAriaPosition,
} from '../internal/neu-option-interaction-foundations';
import {
  InternalNeuOptionLazyRequestSequencer,
  type InternalNeuOptionNormalizedRow,
  type InternalNeuOptionRow,
  createNeuOptionLoadingRows,
  createNeuOptionLazyRequest,
  deriveNeuOptionRowId,
  filterNeuOptionRows,
  normalizeNeuLegacyOptionGroups,
  normalizeNeuOptionGroups,
  normalizeNeuOptionLazyWindow,
} from '../internal/neu-option-foundation';
const props = withDefaults(
  defineProps<{
    id?: string | null;
    options?: readonly T[];
    groups?: readonly G[];
    groupConfig?: NeuOptionGroupConfig<T, G> | null;
    label?: string;
    ariaLabel?: string;
    ariaLabelledBy?: string | null;
    ariaDescribedBy?: string | null;
    ariaFilterLabel?: string;
    hint?: string;
    emptyLabel?: string;
    noResultsMessage?: string;
    mode?: M;
    searchable?: boolean;
    searchPlaceholder?: string;
    filterValue?: string | null;
    filterConfig?: Readonly<NeuOptionFilterConfig<T>>;
    disabled?: boolean;
    readonly?: boolean;
    required?: boolean;
    invalid?: boolean;
    hidden?: boolean;
    pending?: boolean;
    touched?: boolean;
    dirty?: boolean;
    errors?: readonly unknown[];
    name?: string;
    tabindex?: number;
    autoOptionFocus?: boolean;
    selectOnFocus?: boolean;
    focusOnHover?: boolean;
    metaKeySelection?: boolean;
    checkbox?: boolean;
    checkmark?: boolean;
    highlightOnSelect?: boolean;
    showToggleAll?: boolean;
    toggleAllLabel?: string;
    striped?: boolean;
    fluid?: boolean;
    scrollHeight?: string;
    listStyle?: Record<string, string | number> | null;
    listStyleClass?: string | null;
    virtualScroll?: boolean;
    virtualScrollItemSize?: number;
    virtualScrollViewportItems?: number;
    virtualScrollBuffer?: number;
    lazy?: boolean;
    loading?: boolean;
    totalItems?: number | null;
    dataFirst?: number;
    dragdrop?: boolean;
    optionLabel?: NeuOptionLabelAccessor<T> | null;
    optionValue?: (option: T) => V;
    optionDisabled?: NeuOptionDisabledAccessor<T> | null;
    compareWith?: (left: V, right: V) => boolean;
  }>(),
  {
    id: null,
    options: () => [],
    groups: () => [],
    groupConfig: null,
    label: '',
    ariaLabel: 'Options',
    ariaLabelledBy: null,
    ariaDescribedBy: null,
    ariaFilterLabel: 'Filter options',
    hint: '',
    emptyLabel: 'No options found',
    noResultsMessage: 'No results found',
    mode: () => 'single' as M,
    searchable: false,
    searchPlaceholder: 'Search...',
    filterValue: null,
    filterConfig: () => ({}),
    disabled: false,
    readonly: false,
    required: false,
    invalid: false,
    hidden: false,
    pending: false,
    touched: false,
    dirty: false,
    errors: () => [],
    name: '',
    tabindex: 0,
    autoOptionFocus: true,
    selectOnFocus: false,
    focusOnHover: true,
    metaKeySelection: false,
    checkbox: false,
    checkmark: false,
    highlightOnSelect: true,
    showToggleAll: true,
    toggleAllLabel: 'Select all visible options',
    striped: false,
    fluid: false,
    scrollHeight: '18rem',
    listStyle: null,
    listStyleClass: null,
    virtualScroll: false,
    virtualScrollItemSize: 40,
    virtualScrollViewportItems: 8,
    virtualScrollBuffer: 3,
    lazy: false,
    loading: false,
    totalItems: null,
    dataFirst: 0,
    dragdrop: false,
    optionLabel: null,
    optionValue: (option: T) => resolveNeuOptionValue<T, V>(option),
    optionDisabled: null,
    compareWith: Object.is,
  },
);
const dispatch = defineEmits<{
  optionActivated: [NeuOptionActivatedEvent<T, V>];
  filterChange: [string];
  dataRequest: [NeuOptionDataRequest];
  rangeChange: [NeuViewportRange];
  focusEntered: [FocusEvent];
  focusLeft: [FocusEvent];
  touch: [];
  drop: [NeuListboxDropEvent<T>];
}>();
const selection = defineModel<NeuSelectionValue<V, M> | null>('value', { default: null });
import { useComponentStyles } from '../internal/component-styles';
import listboxStyles from './neu-listbox.component.scss?inline';
useComponentStyles('listbox', listboxStyles);
const generatedId = useNeuId('neu-listbox-');
const host = ref<HTMLElement>();
const lazySequencer = new InternalNeuOptionLazyRequestSequencer();
const lastLazyRequest = shallowRef<NeuOptionLazyRequest | null>(null);
const activeRowController = new InternalNeuOptionActiveRowController<T, G | string, T>([], {
  rowKey: (row) => row.option,
  keysEqual: (left, right) => valuesEqual(optionValueOf(left), optionValueOf(right)),
  requestScrollOnChange: true,
});
let typeaheadController: InternalNeuOptionTypeaheadController<T, G | string> | null = null;
let typeaheadLocale: string | undefined;
let rangeAnchorLogicalIndex: number | null = null;
let touchInteraction = false;
const multiple = computed(() => props.mode === 'multiple');
const localQuery = shallowRef('');
const activeRowIndex = shallowRef(-1);
const selectionValues = computed<readonly V[]>(() => {
  const current = selection.value;
  if (multiple.value) return Array.isArray(current) ? (current as readonly V[]) : [];
  return current == null ? [] : [current as V];
});
const hasFocus = shallowRef(false);
const startOffset = shallowRef(0);
const liveMessage = shallowRef('');
const baseId = computed(() => props.id || generatedId);
const listId = computed(() => `${baseId.value}-list`);
const labelId = computed(() => `${baseId.value}-label`);
const hintId = computed(() => `${baseId.value}-hint`);
const isDisabled = computed(() => props.disabled);
const filterEnabled = computed(() => props.searchable);
const filterPlaceholder = computed(() => props.searchPlaceholder);
const filterText = computed(() => props.filterValue ?? localQuery.value);
const effectiveFilterConfig = computed<Readonly<NeuOptionFilterConfig<T>>>(() => props.filterConfig);
const normalizedRows = computed<InternalNeuOptionNormalizedRow<T, G | string>[]>(() => {
  const offset = props.lazy ? props.dataFirst : 0;
  if (props.lazy && props.loading && props.options.length === 0 && props.groups.length === 0) {
    const count =
      Math.max(1, props.virtualScrollViewportItems) + Math.max(0, props.virtualScrollBuffer) * 2;
    return createNeuOptionLoadingRows(offset, offset + count);
  }
  const config = props.groupConfig;
  if (config && props.groups.length) {
    return normalizeNeuOptionGroups(props.groups, config, {
      optionDisabledAccessor: props.optionDisabled,
      logicalOffset: offset,
    });
  }
  return normalizeNeuLegacyOptionGroups(props.options, props.optionDisabled, offset);
});
const rowsVisible = computed(() =>
  filterNeuOptionRows(
    normalizedRows.value,
    filterText.value,
    effectiveFilterConfig.value,
    props.optionLabel,
    { includeLoadingRows: true },
  ),
);
const filteredOptions = computed(() =>
  rowsVisible.value.flatMap((row) => (row.kind === 'option' ? [row.option] : [])),
);
const visibleOptionCount = computed(
  () => rowsVisible.value.filter((row) => row.kind === 'option').length,
);
const logicalOptionCount = computed(() =>
  props.lazy ? (props.totalItems ?? visibleOptionCount.value) : visibleOptionCount.value,
);
const renderedRows = computed(() => {
  const rows = rowsVisible.value;
  if (!props.virtualScroll || props.lazy) return rows.map((row, rowIndex) => ({ row, rowIndex }));
  const first = Math.min(startOffset.value, Math.max(0, rows.length - 1));
  const buffer = Math.max(0, props.virtualScrollBuffer);
  const start = Math.max(0, first - buffer);
  const count = Math.max(1, props.virtualScrollViewportItems) + buffer * 2;
  return rows.slice(start, start + count).map((row, offset) => ({ row, rowIndex: start + offset }));
});
const virtualTopHeight = computed(() => {
  if (!props.virtualScroll) return 0;
  const first = renderedRows.value[0]?.rowIndex ?? 0;
  return (props.lazy ? props.dataFirst : first) * safeItemSize();
});
const virtualBottomHeight = computed(() => {
  if (!props.virtualScroll) return 0;
  const total = props.totalItems ?? rowsVisible.value.length;
  const rendered = renderedRows.value;
  const last = props.lazy ? props.dataFirst + rendered.length : (rendered.at(-1)?.rowIndex ?? -1) + 1;
  return Math.max(0, total - last) * safeItemSize();
});
const emptyState = computed(
  () => !props.loading && rowsVisible.value.every((row) => row.kind !== 'option'),
);
const activeDescendantId = computed(() => {
  if (!hasFocus.value) return null;
  const rowIndex = activeRowIndex.value;
  const rendered = renderedRows.value.some((entry) => entry.rowIndex === rowIndex);
  return rendered ? deriveNeuOptionActiveDescendant(baseId.value, rowsVisible.value, rowIndex) : null;
});
const selectedNativeValues = computed(() =>
  selectionValues.value.map((value, index) => ({ key: index, value: nativeValue(value) })),
);
const selectedIndexMap = computed(() => {
  if (props.compareWith !== Object.is) return null;
  const values = selectionValues.value;
  return {
    values: new Set(values.filter((value) => !(typeof value === 'number' && value === 0))),
    positiveZero: values.some((value) => Object.is(value, 0)),
    negativeZero: values.some((value) => Object.is(value, -0)),
  };
});
function optionLabelOf(option: T): string {
  return resolveNeuOptionLabel(option, props.optionLabel);
}
function optionValueOf(option: T): V {
  return resolveNeuOptionValue<T, V>(option, props.optionValue);
}
function isOptionDisabled(option: T): boolean {
  return resolveNeuOptionDisabled(option, props.optionDisabled);
}
function isSelected(value: V): boolean {
  const index = selectedIndexMap.value;
  if (index) {
    if (typeof value === 'number' && value === 0) {
      return Object.is(value, -0) ? index.negativeZero : index.positiveZero;
    }
    return index.values.has(value);
  }
  return selectionValues.value.some((selected) => valuesEqual(selected, value));
}
function isOptionSelected(option: T): boolean {
  const index = selectedIndexMap.value;
  if (index) {
    const value = optionValueOf(option);
    if (typeof value === 'number' && value === 0) {
      return Object.is(value, -0) ? index.negativeZero : index.positiveZero;
    }
    return index.values.has(value);
  }
  return selectionValues.value.some((selected) => optionMatchesValue(option, selected));
}
function trackByOption(_index: number, option: T): unknown {
  return optionValueOf(option);
}
function trackRow(row: InternalNeuOptionNormalizedRow<T, G | string>): string {
  return rowId(row);
}
function rowId(row: InternalNeuOptionNormalizedRow<T, G | string>): string {
  return deriveNeuOptionRowId(baseId.value, row);
}
function groupId(groupIndex: number): string {
  return `${baseId.value}-group-${groupIndex}`;
}
function setActiveRow(rowIndex: number): void {
  activeRowController.setRows(rowsVisible.value);
  applyActiveResult(activeRowController.activate(rowIndex));
}
function onOptionMouseEnter(rowIndex: number): void {
  if (hasFocus.value && props.focusOnHover) setActiveRow(rowIndex);
}
function markTouchInteraction(): void {
  touchInteraction = true;
}
function toggleOption(option: T, originalEvent: Event | null = null): void {
  const rowIndex = rowsVisible.value.findIndex(
    (row) => row.kind === 'option' && valuesEqual(optionValueOf(row.option), optionValueOf(option)),
  );
  const row = rowsVisible.value[rowIndex];
  if (row?.kind === 'option') {
    selectOption(originalEvent, row, rowIndex);
    return;
  }
  selectOption(
    originalEvent,
    {
      kind: 'option',
      option,
      index: -1,
      logicalIndex: -1,
      disabled: isOptionDisabled(option),
    },
    -1,
  );
}
function selectOption(
  originalEvent: Event | null,
  row: InternalNeuOptionRow<T>,
  rowIndex: number,
  range = false,
): void {
  if (isDisabled.value || props.readonly || row.disabled) return;
  const shiftPointer = originalEvent instanceof MouseEvent && originalEvent.shiftKey;
  if ((range || shiftPointer) && multiple.value) {
    captureRangeAnchor();
    selectRange(originalEvent, rowIndex);
    return;
  }
  const value = optionValueOf(row.option);
  const selected = isOptionSelected(row.option);
  const event = originalEvent as MouseEvent | KeyboardEvent | null;
  const meta = Boolean(event && (event.metaKey || event.ctrlKey));
  const useMeta = props.metaKeySelection && !touchInteraction;
  let next: V[];
  if (multiple.value) {
    if (useMeta) {
      if (selected)
        next = meta ? selectionValues.value.filter((item) => !valuesEqual(item, value)) : [value];
      else next = [...(meta ? selectionValues.value : []), value];
    } else {
      next = selected
        ? selectionValues.value.filter((item) => !valuesEqual(item, value))
        : [...selectionValues.value, value];
    }
  } else if (useMeta && selected && !meta) return;
  else next = selected ? [] : [value];
  rangeAnchorLogicalIndex = row.logicalIndex;
  touchInteraction = false;
  setActiveRow(rowIndex);
  commitSelection(next, originalEvent, row.option, !selected);
}
function onOptionDoubleClick(event: MouseEvent, row: InternalNeuOptionRow<T>): void {
  if (!isDisabled.value && !props.readonly && !row.disabled)
    selectOption(event, row, rowsVisible.value.indexOf(row));
}
function onListFocus(event: FocusEvent): void {
  if (isDisabled.value) return;
  hasFocus.value = true;
  prepareActiveRowController();
  const selected = rowsVisible.value.findIndex(
    (row) => row.kind === 'option' && isOptionSelected(row.option),
  );
  const requested =
    activeRowIndex.value !== -1
      ? activeRowIndex.value
      : props.autoOptionFocus
        ? selected !== -1
          ? selected
          : activeRowController.first().rowIndex
        : selected;
  const result =
    requested === -1 ? activeRowController.clear() : activeRowController.activate(requested);
  applyActiveResult(result);
  const next = result.rowIndex;
  ensureActiveRendered(next);
  scrollActiveIntoView();
  dispatch('focusEntered', event);
  if (props.selectOnFocus && !multiple.value && next !== -1 && selected === -1) {
    const row = rowsVisible.value[next];
    if (row?.kind === 'option') selectOption(event, row, next);
  }
  if (props.lazy) emitLazyRequest('initial', startOffset.value);
}
function onListBlur(event: FocusEvent): void {
  const related = event.relatedTarget as Node | null;
  if (related && host.value!.contains(related)) return;
  hasFocus.value = false;
  rangeAnchorLogicalIndex = null;
  typeaheadController?.reset();
  dispatch('touch');
  dispatch('focusLeft', event);
}
function onKeyDown(event: KeyboardEvent): void {
  if (isDisabled.value) return;
  const rows = rowsVisible.value;
  const meta = event.metaKey || event.ctrlKey;
  let next = activeRowIndex.value;
  prepareActiveRowController();
  switch (event.key) {
    case 'ArrowDown':
    case 'ArrowUp':
      next =
        event.key === 'ArrowDown'
          ? activeRowController.next().rowIndex
          : activeRowController.previous().rowIndex;
      if (multiple.value && event.shiftKey) {
        captureRangeAnchor();
        selectRange(event, next);
      } else moveActive(event, next);
      return;
    case 'Home':
    case 'End':
      next =
        event.key === 'Home'
          ? activeRowController.first().rowIndex
          : activeRowController.last().rowIndex;
      if (multiple.value && event.shiftKey && meta) {
        captureRangeAnchor();
        selectRange(event, next);
      } else moveActive(event, next);
      return;
    case 'PageDown':
    case 'PageUp':
      next = activeRowController.page(
        event.key === 'PageDown' ? 1 : -1,
        props.virtualScrollViewportItems,
      ).rowIndex;
      moveActive(event, next);
      return;
    case 'Enter':
    case ' ':
      event.preventDefault();
      if (next !== -1) {
        const row = rows[next];
        if (row?.kind === 'option') selectOption(event, row, next, multiple.value && event.shiftKey);
      }
      return;
    case 'a':
    case 'A':
      if (multiple.value && meta) {
        event.preventDefault();
        selectAllVisible(event);
        return;
      }
      break;
  }
  if (!meta && event.key.length === 1 && !event.altKey) {
    const match = ensureTypeaheadController(rows, props.filterConfig.locale).type(
      event.key,
      next,
    ).rowIndex;
    if (match !== -1) moveActive(event, match);
  }
}
function onFilterKeyDown(event: KeyboardEvent): void {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Enter') return;
  if (event.key === 'Enter') {
    const row = rowsVisible.value[activeRowIndex.value];
    if (row?.kind === 'option')
      selectOption(event, row, activeRowIndex.value, multiple.value && event.shiftKey);
    event.preventDefault();
    return;
  }
  prepareActiveRowController();
  moveActive(
    event,
    event.key === 'ArrowDown'
      ? activeRowController.next().rowIndex
      : activeRowController.previous().rowIndex,
  );
}
function onFilterInput(event: Event): void {
  setFilter((event.target as HTMLInputElement).value, event);
}
function setFilter(value: string, originalEvent: Event | null = null): void {
  if (props.filterValue === null) localQuery.value = value;
  startOffset.value = 0;
  activeRowController.clear();
  activeRowIndex.value = -1;
  typeaheadController?.reset();
  const visible = previewFilteredOptions(value);
  dispatch('filterChange', value);
  liveMessage.value = `${visible.length} options available`;
  if (props.lazy) emitLazyRequest(value ? 'filter' : 'reset', 0, value);
}
function resetFilter(): void {
  setFilter('');
}
function toggleAll(event: Event): void {
  if (isDisabled.value || props.readonly) return;
  const checked = !allSelected();
  const options = eligibleVisibleRows().map((row) => row.option);
  const value = checked ? options.map((option) => optionValueOf(option)) : [];
  commitSelection(value, event, null, checked);
}
function allSelected(): boolean {
  const rows = eligibleVisibleRows();
  return rows.length > 0 && rows.every((row) => isOptionSelected(row.option));
}
function partiallySelected(): boolean {
  const rows = eligibleVisibleRows();
  const selectedCount = rows.filter((row) => isOptionSelected(row.option)).length;
  return selectedCount > 0 && selectedCount < rows.length;
}
function onScroll(event: Event): void {
  if (!props.virtualScroll) return;
  const first = Math.max(0, Math.floor((event.currentTarget as HTMLElement).scrollTop / safeItemSize()));
  startOffset.value = first;
  const range = { start: first, end: first + Math.max(1, props.virtualScrollViewportItems) };
  dispatch('rangeChange', { render: range, visible: range });
  if (props.lazy) emitLazyRequest('scroll', first);
}
function canDrag(row: InternalNeuOptionRow<T>): boolean {
  return props.dragdrop && !props.lazy && !isDisabled.value && !props.readonly && !row.disabled;
}
function onDropRow(event: NeuDropEvent<unknown, string>): void {
  if (!props.dragdrop || props.lazy || isDisabled.value || props.readonly) return;
  const source = event.data as InternalNeuOptionRow<T>;
  const target = renderedRows.value[event.currentIndex!]?.row;
  if (!source || source.kind !== 'option' || source.disabled || !target || target.kind !== 'option')
    return;
  const original = [...allOptions()];
  const previousIndex = original.findIndex((option) =>
    valuesEqual(optionValueOf(option), optionValueOf(source.option)),
  );
  const currentIndex = original.findIndex((option) =>
    valuesEqual(optionValueOf(option), optionValueOf(target.option)),
  );
  if (previousIndex === -1 || currentIndex === -1 || previousIndex === currentIndex) return;
  const reordered = [...original];
  const [moved] = reordered.splice(previousIndex, 1);
  reordered.splice(currentIndex, 0, moved);
  dispatch('drop', {
    originalEvent: event.originalEvent as MouseEvent | TouchEvent,
    option: source.option,
    previousIndex,
    currentIndex,
    options: reordered,
  });
}
function optionPosition(row: InternalNeuOptionRow<T>, rowIndex: number): number {
  return (
    deriveNeuOptionAriaPosition(rowsVisible.value, rowIndex, {
      logicalOffset: props.lazy ? props.dataFirst : 0,
      totalSize: logicalOptionCount.value,
    })?.posInSet ?? row.logicalIndex + 1
  );
}
function itemTemplateContext(row: InternalNeuOptionRow<T>, rowIndex: number) {
  return {
    $implicit: row.option,
    option: row.option,
    index: row.index,
    logicalIndex: row.logicalIndex,
    selected: isOptionSelected(row.option),
    disabled: row.disabled,
    active: activeRowIndex.value === rowIndex,
  };
}
function indicatorTemplateContext(row: InternalNeuOptionRow<T>) {
  const selected = isOptionSelected(row.option);
  return {
    $implicit: selected,
    selected,
    option: row.option,
    value: optionValueOf(row.option),
    checkbox: props.checkbox,
    checkmark: props.checkmark,
  };
}
function groupTemplateContext(
  row: Extract<InternalNeuOptionNormalizedRow<T, G | string>, { kind: 'group' }>,
) {
  return {
    $implicit: row.group,
    group: row.group,
    index: row.groupIndex,
    label: row.label,
    disabled: row.disabled,
  };
}
function filterTemplateContext() {
  return {
    $implicit: filterText.value,
    value: filterText.value,
    config: effectiveFilterConfig.value,
    filter: (value: string) => setFilter(value),
    reset: () => resetFilter(),
  };
}
function loaderTemplateContext(logicalIndex: number) {
  const request = lastLazyRequest.value;
  return {
    $implicit: logicalIndex,
    logicalIndex,
    first: request?.first ?? logicalIndex,
    end: request?.end ?? logicalIndex + 1,
    count: request?.count ?? 1,
  };
}
function moveActive(event: KeyboardEvent, next: number): void {
  event.preventDefault();
  if (next === -1) return;
  setActiveRow(next);
  ensureActiveRendered(next);
  if (props.selectOnFocus && !multiple.value) {
    const row = rowsVisible.value[next];
    if (row?.kind === 'option') selectOption(event, row, next);
  }
  scrollActiveIntoView();
}
function selectRange(event: Event | null, endRowIndex: number): void {
  const rows = rowsVisible.value;
  const end = rows[endRowIndex];
  if (end?.kind !== 'option' || end.disabled) return;
  let start =
    rangeAnchorLogicalIndex == null
      ? activeRowIndex.value
      : rows.findIndex((row) => row.kind === 'option' && row.logicalIndex === rangeAnchorLogicalIndex);
  if (start === -1) start = endRowIndex;
  const values = rows
    .slice(Math.min(start, endRowIndex), Math.max(start, endRowIndex) + 1)
    .flatMap((row) => (row.kind === 'option' && !row.disabled ? [optionValueOf(row.option)] : []));
  setActiveRow(endRowIndex);
  commitSelection(values, event, end.option, true);
}
function captureRangeAnchor(): void {
  if (rangeAnchorLogicalIndex != null) return;
  const row = rowsVisible.value[activeRowIndex.value];
  if (row?.kind === 'option') rangeAnchorLogicalIndex = row.logicalIndex;
}
function selectAllVisible(event: Event): void {
  commitSelection(
    eligibleVisibleRows().map((row) => optionValueOf(row.option)),
    event,
    null,
    true,
  );
}
function commitSelection(
  next: V[],
  originalEvent: Event | null,
  option: T | null,
  selected: boolean,
): void {
  const immutable = [...next];
  const model = multiple.value ? immutable : (immutable[0] ?? null);
  selection.value = model as NeuSelectionValue<V, M>;
  if (option && originalEvent)
    dispatch('optionActivated', {
      option,
      value: optionValueOf(option),
      source: originalEvent.type.startsWith('key') ? 'keyboard' : 'pointer',
      originalEvent,
    });
  liveMessage.value = multiple.value
    ? `${immutable.length} options selected`
    : option
      ? `${optionLabelOf(option)} ${selected ? 'selected' : 'unselected'}`
      : 'Selection cleared';
}
function modelValue(): V | readonly V[] | null {
  return multiple.value ? selectionValues.value : (selectionValues.value[0] ?? null);
}
function selectedOptions(_values: readonly V[]): T[] {
  return allOptions().filter((option) => isOptionSelected(option));
}
function allOptions(): readonly T[] {
  const config = props.groupConfig;
  if (!config || !props.groups.length) return props.options;
  return normalizeNeuOptionGroups(props.groups, config, {
    optionDisabledAccessor: props.optionDisabled,
  }).flatMap((row) => (row.kind === 'option' ? [row.option] : []));
}
function optionMatchesValue(option: T, value: V): boolean {
  return valuesEqual(optionValueOf(option), value);
}
function valuesEqual(left: V, right: V): boolean {
  return props.compareWith(left, right);
}
function eligibleVisibleRows(): InternalNeuOptionRow<T>[] {
  return rowsVisible.value.flatMap((row) => (row.kind === 'option' && !row.disabled ? [row] : []));
}
function previewFilteredOptions(value: string): readonly T[] {
  return filterNeuOptionRows(
    normalizedRows.value,
    value,
    effectiveFilterConfig.value,
    props.optionLabel,
  ).flatMap((row) => (row.kind === 'option' ? [row.option] : []));
}
function emitLazyRequest(
  reason: 'initial' | 'scroll' | 'filter' | 'reset',
  first: number,
  filter = filterText.value,
): void {
  const count =
    Math.max(1, props.virtualScrollViewportItems) + Math.max(0, props.virtualScrollBuffer) * 2;
  const total = props.totalItems;
  const request = createNeuOptionLazyRequest(
    normalizeNeuOptionLazyWindow(first, total == null ? first + count : Math.min(total, first + count)),
    filter,
    effectiveFilterConfig.value,
    reason,
    lazySequencer.next(),
    props.optionLabel,
  );
  const previous = lastLazyRequest.value;
  if (
    previous &&
    previous.first === request.first &&
    previous.end === request.end &&
    previous.filterValue === request.filterValue
  )
    return;
  lastLazyRequest.value = request;
  dispatch('dataRequest', {
    requestId: request.requestId,
    queryRevision: request.requestId,
    query: request.filterValue,
    range: {
      render: { start: request.first, end: request.end },
      visible: { start: request.first, end: request.end },
    },
    reason:
      reason === 'scroll' ? 'viewport' : reason === 'filter' || reason === 'reset' ? 'query' : 'initial',
  });
}
function scrollActiveIntoView(): void {
  if (typeof document === 'undefined') return;
  const row = rowsVisible.value[activeRowIndex.value];
  const element = row?.kind === 'option' ? document.getElementById(rowId(row)) : null;
  if (element && typeof element.scrollIntoView === 'function')
    element.scrollIntoView({ block: 'nearest' });
}
function ensureActiveRendered(rowIndex: number): void {
  if (!props.virtualScroll || props.lazy) return;
  const rendered = renderedRows.value;
  const first = rendered[0]?.rowIndex ?? 0;
  const last = rendered.at(-1)?.rowIndex ?? -1;
  if (rowIndex < first || rowIndex > last) startOffset.value = rowIndex;
}
function safeItemSize(): number {
  return Math.max(1, Number.isFinite(props.virtualScrollItemSize) ? props.virtualScrollItemSize : 40);
}
function nativeValue(value: V): string {
  if (value == null) return '';
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint'
  )
    return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
function focus(options?: FocusOptions): void {
  if (isDisabled.value) return;
  (host.value! as HTMLElement).querySelector<HTMLElement>('.neu-listbox__list')?.focus(options);
}
function reset(): void {
  localQuery.value = '';
  activeRowIndex.value = -1;
  startOffset.value = 0;
  rangeAnchorLogicalIndex = null;
  liveMessage.value = '';
}
function prepareActiveRowController(): void {
  const rows = rowsVisible.value;
  activeRowController.setRows(rows);
  const rowIndex = activeRowIndex.value;
  const row = rows[rowIndex];
  applyActiveResult(
    row?.kind === 'option' && !row.disabled
      ? activeRowController.activate(rowIndex)
      : activeRowController.clear(),
  );
}
function applyActiveResult(
  result: ReturnType<InternalNeuOptionActiveRowController<T, G | string, T>['activate']>,
): void {
  activeRowIndex.value = result.rowIndex;
}
function ensureTypeaheadController(
  rows: readonly InternalNeuOptionNormalizedRow<T, G | string>[],
  locale: string | undefined,
): InternalNeuOptionTypeaheadController<T, G | string> {
  if (!typeaheadController || locale !== typeaheadLocale) {
    typeaheadController?.dispose();
    typeaheadLocale = locale;
    typeaheadController = new InternalNeuOptionTypeaheadController(rows, {
      labelAccessor: (option) => optionLabelOf(option),
      locale,
    });
  }
  return typeaheadController;
}
const dragEnabled = computed(() => props.dragdrop && !props.lazy && !props.readonly && !props.disabled);
const { dragAttrs } = useListDrag(['list'], 'listbox', () => dragEnabled.value, onDropRow, true);
watch(
  [rowsVisible, () => props.filterConfig.locale],
  ([rows, locale]) => {
    applyActiveResult(activeRowController.setRows(rows));
    ensureTypeaheadController(rows, locale).setRows(rows);
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  activeRowController.dispose();
  typeaheadController?.dispose();
  typeaheadController = null;
});
defineExpose({
  multiple,
  query: localQuery,
  activeIndex: activeRowIndex,
  values: selectionValues,
  focused: hasFocus,
  virtualFirst: startOffset,
  liveMessage,
  baseId,
  listId,
  labelId,
  hintId,
  isDisabled,
  filterEnabled,
  filterPlaceholder,
  currentFilter: filterText,
  effectiveFilterConfig,
  normalizedRows,
  visibleRows: rowsVisible,
  filteredOptions,
  visibleOptionCount,
  logicalOptionCount,
  renderedRows,
  virtualTopHeight,
  virtualBottomHeight,
  emptyState,
  activeDescendantId,
  selectedNativeValues,
  setFilter,
  resetFilter,
  toggleAll,
  focus,
  reset,
});
</script>
<template>
  <neu-listbox
    ref="host"
    class="neu-listbox"
    :class="{
      'neu-listbox--disabled': isDisabled,
      'neu-listbox--invalid': invalid,
      'neu-listbox--fluid': fluid,
      'neu-listbox--striped': striped,
    }"
    :hidden="hidden"
    ><template v-if="label"
      ><label class="neu-listbox__label" :id="labelId" :for="listId">{{ label }}</label></template
    ><template v-if="$slots.header"
      ><div class="neu-listbox__header"><slot name="header" /></div></template
    ><template v-if="filterEnabled"
      ><div class="neu-listbox__filter"
        ><template v-if="$slots.filter"><slot name="filter" v-bind="filterTemplateContext()" /></template
        ><template v-else
          ><input
            class="neu-listbox__search"
            type="search"
            :aria-label="ariaFilterLabel"
            :placeholder="filterPlaceholder"
            v-live-value="filterText"
            :disabled="isDisabled"
            @input="onFilterInput($event)"
            @keydown="onFilterKeyDown($event)" /></template></div></template
    ><template v-if="multiple && checkbox && showToggleAll"
      ><button
        class="neu-listbox__toggle-all"
        type="button"
        role="checkbox"
        :disabled="isDisabled || readonly"
        :aria-label="toggleAllLabel"
        :aria-checked="allSelected() ? 'true' : partiallySelected() ? 'mixed' : 'false'"
        @click="toggleAll($event)"
        ><span class="neu-listbox__indicator neu-listbox__indicator--checkbox" aria-hidden="true">{{
          allSelected() ? '✓' : partiallySelected() ? '−' : ''
        }}</span
        ><span>{{ toggleAllLabel }}</span></button
      ></template
    ><div
      class="neu-listbox__options"
      cdkdroplist=""
      role="listbox"
      :id="listId"
      :tabindex="isDisabled || emptyState ? -1 : tabindex"
      :aria-labelledby="label ? labelId : (ariaLabelledBy ?? undefined)"
      :aria-label="label || ariaLabelledBy ? undefined : ariaLabel"
      :aria-describedby="ariaDescribedBy || (hint ? hintId : undefined)"
      :aria-multiselectable="multiple ? 'true' : undefined"
      :aria-disabled="isDisabled ? 'true' : undefined"
      :aria-readonly="readonly ? 'true' : undefined"
      :aria-required="required ? 'true' : undefined"
      :aria-invalid="invalid ? 'true' : undefined"
      :aria-busy="loading ? 'true' : undefined"
      :aria-activedescendant="activeDescendantId ?? undefined"
      :style="{
        ...listStyle,
        'max-height': scrollHeight,
        '--neu-listbox-item-size':
          virtualScrollItemSize == null ? undefined : virtualScrollItemSize + 'px',
      }"
      @focus="onListFocus($event)"
      @blur="onListBlur($event)"
      @keydown="onKeyDown($event)"
      @scroll="onScroll($event)"
      :class="[listStyleClass, 'cdk-drop-list', { 'cdk-drop-list-disabled': !dragEnabled }]"
      ><template v-if="virtualTopHeight > 0"
        ><div
          class="neu-listbox__spacer"
          aria-hidden="true"
          :style="{
            height: virtualTopHeight == null ? undefined : virtualTopHeight + 'px',
          }" /></template
      ><template v-for="(entry, $index) in renderedRows" :key="trackRow(entry.row) as PropertyKey"
        ><template v-if="entry.row.kind === 'group'"
          ><div
            class="neu-listbox__group"
            role="presentation"
            :id="rowId(entry.row)"
            :class="{ 'neu-listbox__group--disabled': entry.row.disabled }"
            ><template v-if="$slots.group"
              ><slot name="group" v-bind="groupTemplateContext(entry.row)" /></template
            ><template v-else>{{ ' ' }}{{ entry.row.label }}{{ ' ' }}</template></div
          ></template
        ><template v-else-if="entry.row.kind === 'loading'"
          ><div class="neu-listbox__loader" role="presentation" :id="rowId(entry.row)"
            ><template v-if="$slots.loader"
              ><slot name="loader" v-bind="loaderTemplateContext(entry.row.logicalIndex)" /></template
            ><template v-else><span aria-hidden="true">…</span></template></div
          ></template
        ><template v-else
          ><div
            class="neu-listbox__option"
            cdkdrag=""
            role="option"
            :id="rowId(entry.row)"
            :aria-selected="isOptionSelected(entry.row.option)"
            :aria-disabled="entry.row.disabled ? 'true' : undefined"
            :aria-describedby="
              entry.row.groupIndex == undefined ? undefined : groupId(entry.row.groupIndex)
            "
            :aria-posinset="optionPosition(entry.row, entry.rowIndex)"
            :aria-setsize="logicalOptionCount"
            :data-logical-index="entry.row.logicalIndex"
            :class="{
              'neu-listbox__option--active': activeRowIndex === entry.rowIndex,
              'neu-listbox__option--selected': highlightOnSelect && isOptionSelected(entry.row.option),
              'neu-listbox__option--disabled': entry.row.disabled,
            }"
            @mousedown="setActiveRow(entry.rowIndex)"
            @mouseenter="onOptionMouseEnter(entry.rowIndex)"
            @touchend="markTouchInteraction()"
            @click="selectOption($event, entry.row, entry.rowIndex)"
            @dblclick="onOptionDoubleClick($event, entry.row)"
            v-bind="dragAttrs(entry.row, !canDrag(entry.row), 'option')"
            ><template v-if="checkbox || checkmark"
              ><template v-if="$slots.indicator"
                ><slot name="indicator" v-bind="indicatorTemplateContext(entry.row)" /></template
              ><template v-else
                ><span
                  class="neu-listbox__indicator"
                  aria-hidden="true"
                  :class="{ 'neu-listbox__indicator--checkbox': checkbox }"
                  >{{ isOptionSelected(entry.row.option) ? '✓' : '' }}</span
                ></template
              ></template
            ><span class="neu-listbox__option-content"
              ><template v-if="$slots.item"
                ><slot name="item" v-bind="itemTemplateContext(entry.row, entry.rowIndex)" /></template
              ><template v-else>{{ ' ' }}{{ optionLabelOf(entry.row.option) }}{{ ' ' }}</template></span
            ></div
          ></template
        ></template
      ><template v-if="virtualBottomHeight > 0"
        ><div
          class="neu-listbox__spacer"
          aria-hidden="true"
          :style="{
            height: virtualBottomHeight == null ? undefined : virtualBottomHeight + 'px',
          }" /></template></div
    ><template v-if="emptyState"
      ><div class="neu-listbox__empty" role="status"
        ><template v-if="filterText"
          ><template v-if="$slots.emptyFilter"><slot name="emptyFilter" /></template
          ><template v-else>{{ ' ' }}{{ noResultsMessage }}{{ ' ' }}</template></template
        ><template v-else
          ><template v-if="$slots.empty"><slot name="empty" /></template
          ><template v-else>{{ ' ' }}{{ emptyLabel }}{{ ' ' }}</template></template
        ></div
      ></template
    ><template v-if="$slots.footer"
      ><div class="neu-listbox__footer"><slot name="footer" /></div></template
    ><template v-if="hint"
      ><p class="neu-listbox__hint" :id="hintId">{{ hint }}</p></template
    ><span class="neu-listbox__live" aria-live="polite" aria-atomic="true">{{ liveMessage }}</span
    ><template v-if="name"
      ><select
        class="neu-listbox__native"
        tabindex="-1"
        aria-hidden="true"
        :name="name"
        :required="required"
        :multiple="multiple"
        :disabled="isDisabled"
        ><template v-for="(entry, $index) in selectedNativeValues" :key="entry.key"
          ><option :selected="true" :value="entry.value">{{ entry.value }}</option></template
        ></select
      ></template
    ></neu-listbox
  >
</template>
