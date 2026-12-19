<script
  setup
  lang="ts"
  generic="
    T = NeuSelectOption,
    V = NeuOptionValue<T>,
    M extends NeuSelectionMode = 'single',
    G = unknown
  "
>
import { computed, ref, watch, onMounted, onBeforeUnmount, shallowRef, inject } from 'vue';
import { NEURAL_LOCALE } from '../foundation/locale';
import { NEU_OVERLAY_DISMISS_GUARD, allowsNeuOverlayDismissal } from '../foundation/overlay-dismiss';
import { vLiveValue, vChecked } from '../internal/native-state';
import OverlayRoot from '../internal/OverlayRoot.vue';
import { getCurrentInstance } from 'vue';
import { useNeuId, nextNeuId } from '../internal/id';
import {
  type NeuOptionDisabledAccessor,
  type NeuOptionFilterConfig,
  type NeuOptionGroupConfig,
  type NeuOptionDataRequest,
  type NeuOptionActivatedEvent,
  type NeuOptionLazyRequest,
  type NeuOptionLabelAccessor,
  type NeuOptionValue,
  type NeuSelectionMode,
  type NeuSelectionValue,
  resolveNeuOptionDisabled,
  resolveNeuOptionGroup,
  resolveNeuOptionLabel,
  resolveNeuOptionValue,
} from '../option-api/neu-option-api';
import {
  InternalNeuOptionLazyRequestSequencer,
  type InternalNeuOptionNormalizedRow,
  type InternalNeuOptionRow,
  createNeuOptionLazyRequest,
  createNeuOptionLoadingRows,
  deriveNeuOptionRowId,
  filterNeuOptionRows,
  normalizeNeuLegacyOptionGroups,
  normalizeNeuOptionGroups,
  normalizeNeuOptionLazyWindow,
  normalizeNeuOptionRows,
} from '../internal/neu-option-foundation';
import {
  INTERNAL_NEU_CONNECTED_OVERLAY_POSITIONS,
  InternalNeuConnectedOverlaySession,
  InternalNeuOptionActiveRowController,
  type InternalNeuOptionActiveRowResult,
  InternalNeuOptionTypeaheadController,
  deriveNeuOptionActiveDescendant,
  deriveNeuOptionAnnouncementData,
  deriveNeuOptionAriaPosition,
} from '../internal/neu-option-interaction-foundations';
import type {
  NeuSelectClearedEvent,
  NeuSelectFilterOptions,
  NeuSelectOption,
  NeuSelectSelectionOptions,
  NeuSelectSize,
  NeuSelectVariant,
} from './neu-select.types';
const spanish = inject(NEURAL_LOCALE, 'en').toLowerCase().startsWith('es');
const dismissGuard = inject(NEU_OVERLAY_DISMISS_GUARD, null);
const host = ref<HTMLElement>(),
  overlay = ref<HTMLElement>();
const rootElement = () => host.value!;
const _triggerId = useNeuId('neu-select-trigger-'),
  _panelId = _triggerId + '-panel';
const app = getCurrentInstance()!.appContext.app;
const paneId = computed(() => nextNeuId(app, 'cdk-overlay-'));
let disposed = false;
const props = withDefaults(
  defineProps<{
    options?: readonly T[];
    groups?: readonly G[];
    groupConfig?: NeuOptionGroupConfig<T, G> | null;
    optionLabel?: NeuOptionLabelAccessor<T> | null;
    optionValue?: (option: T) => V;
    optionDisabled?: NeuOptionDisabledAccessor<T> | null;
    compareWith?: (left: V, right: V) => boolean;
    label?: string;
    placeholder?: string;
    errorMessage?: string;
    hint?: string;
    disabled?: boolean;
    readonly?: boolean;
    required?: boolean;
    invalid?: boolean;
    hidden?: boolean;
    pending?: boolean;
    touched?: boolean;
    dirty?: boolean;
    errors?: readonly unknown[];
    id?: string | null;
    inputId?: string | null;
    name?: string;
    autocomplete?: string | null;
    autofocus?: boolean;
    tabindex?: number;
    ariaLabel?: string | null;
    ariaLabelledBy?: string | null;
    ariaDescribedBy?: string | null;
    ariaFilterLabel?: string;
    fluid?: boolean;
    variant?: NeuSelectVariant;
    floatingLabel?: boolean;
    size?: NeuSelectSize;
    searchable?: boolean;
    filterValue?: string | null;
    filterConfig?: Readonly<NeuOptionFilterConfig<T>>;
    resetFilterOnHide?: boolean;
    autofocusFilter?: boolean;
    searchPlaceholder?: string;
    loading?: boolean;
    loadingLabel?: string;
    clearable?: boolean;
    checkmark?: boolean;
    mode?: M;
    selectionOptions?: Readonly<NeuSelectSelectionOptions>;
    filterOptions?: Readonly<NeuSelectFilterOptions>;
    open?: boolean | undefined;
    virtualScroll?: boolean;
    virtualScrollVisibleItems?: number;
    virtualScrollItemSize?: number | null;
    virtualScrollBuffer?: number;
    lazy?: boolean;
    dataFirst?: number;
    totalItems?: number | null;
    scrollHeight?: string;
    focusOnHover?: boolean;
    selectOnFocus?: boolean;
    autoOptionFocus?: boolean;
    noResultsMessage?: string;
    emptyMessage?: string;
    clearAriaLabel?: string;
    selectAllLabel?: string;
    clearAllLabel?: string;
  }>(),
  {
    options: () => [],
    groups: () => [],
    groupConfig: null,
    optionLabel: null,
    optionValue: (option: T) => resolveNeuOptionValue<T, V>(option),
    optionDisabled: null,
    compareWith: Object.is,
    label: '',
    errorMessage: '',
    hint: '',
    disabled: false,
    readonly: false,
    required: false,
    invalid: false,
    hidden: false,
    pending: false,
    touched: false,
    dirty: false,
    errors: () => [],
    id: null,
    inputId: null,
    name: '',
    autocomplete: null,
    autofocus: false,
    tabindex: 0,
    ariaLabel: null,
    ariaLabelledBy: null,
    ariaDescribedBy: null,
    fluid: false,
    variant: 'outline',
    floatingLabel: false,
    size: 'md',
    searchable: false,
    filterValue: null,
    filterConfig: () => ({}),
    resetFilterOnHide: false,
    autofocusFilter: false,
    loading: false,
    clearable: false,
    checkmark: false,
    mode: () => 'single' as M,
    selectionOptions: () => ({}),
    filterOptions: () => ({}),
    open: undefined,
    virtualScroll: false,
    virtualScrollVisibleItems: 8,
    virtualScrollItemSize: null,
    virtualScrollBuffer: 3,
    lazy: false,
    dataFirst: 0,
    totalItems: null,
    scrollHeight: '240px',
    focusOnHover: true,
    selectOnFocus: false,
    autoOptionFocus: true,
  },
);
const dispatch = defineEmits<{
  openChange: [boolean];
  filterChange: [string];
  dataRequest: [NeuOptionDataRequest];
  optionActivated: [NeuOptionActivatedEvent<T, V>];
  focusEntered: [FocusEvent];
  focusLeft: [FocusEvent];
  opened: [];
  closed: [];
  cleared: [NeuSelectClearedEvent];
  touch: [];
}>();
const model = defineModel<NeuSelectionValue<V, M> | null>('value', { default: null });
const selection = shallowRef<NeuSelectionValue<V, M>>(model.value as NeuSelectionValue<V, M>);
watch(
  model,
  (v) => {
    selection.value = v as NeuSelectionValue<V, M>;
  },
  { flush: 'sync' },
);
function setSelection(v: NeuSelectionValue<V, M>) {
  selection.value = v;
  model.value = v;
}
const placeholder = computed(() => props.placeholder ?? (spanish ? 'Seleccionar...' : 'Select...'));
const ariaFilterLabel = computed(
  () => props.ariaFilterLabel ?? (spanish ? 'Filtrar opciones' : 'Filter options'),
);
const searchPlaceholder = computed(
  () => props.searchPlaceholder ?? (spanish ? 'Buscar...' : 'Search...'),
);
const loadingLabel = computed(() => props.loadingLabel ?? (spanish ? 'Cargando...' : 'Loading...'));
const noResultsMessage = computed(
  () => props.noResultsMessage ?? (spanish ? 'Sin resultados' : 'No results'),
);
const emptyMessage = computed(
  () => props.emptyMessage ?? (spanish ? 'No hay opciones disponibles' : 'No options available'),
);
const clearAriaLabel = computed(
  () => props.clearAriaLabel ?? (spanish ? 'Limpiar selección' : 'Clear selection'),
);
const selectAllLabel = computed(
  () => props.selectAllLabel ?? (spanish ? 'Seleccionar todo' : 'Select all'),
);
const clearAllLabel = computed(() => props.clearAllLabel ?? (spanish ? 'Limpiar todo' : 'Clear all'));
const selectedOptionsLabel = spanish ? 'Opciones seleccionadas' : 'Selected options';
const _viewportMargin = 0;
const _panelMaxHeight = 240;
const multiple = computed(() => props.mode === 'multiple');
const uncontrolledOpen = shallowRef(false);
const isOpen = computed(() => props.open ?? uncontrolledOpen.value);
const searchQuery = shallowRef('');
const activeIndex = shallowRef(-1);
const focused = shallowRef(false);
const virtualFirst = shallowRef(0);
const liveMessage = shallowRef('');
const lazySequencer = new InternalNeuOptionLazyRequestSequencer();
const lastLazyRequest = shallowRef<NeuOptionLazyRequest | null>(null);
let focusVisitActive = false;
const activeRowController = new InternalNeuOptionActiveRowController<T, G | string>([], {
  requestScrollOnChange: true,
});
let typeaheadLocale = props.filterConfig.locale;
let typeaheadController = createTypeaheadController();
let pendingOverlayFrameActions: Array<() => void> = [];
let focusRestorationFrameId: number | null = null;
const overlaySession = new InternalNeuConnectedOverlaySession<HTMLElement>({
  frameScheduler: {
    request: (callback) => document.defaultView?.requestAnimationFrame(callback) ?? -1,
    cancel: (frameId) => document.defaultView?.cancelAnimationFrame(frameId),
  },
  isOriginConnected: (origin) => origin.isConnected,
  onRefresh: () => runOverlayFrame(),
});
const overlayPositions = INTERNAL_NEU_CONNECTED_OVERLAY_POSITIONS.map((position) => ({
  ...position,
  // Keep the trigger and panel visually connected. The panel owns the
  // opposite border edge, so a gap would leave an apparent broken border.
  offsetY: 0,
}));
const panelPosition = shallowRef<{
  position: string | null;
  top: string | null;
  bottom: string | null;
  left: string | null;
  width: string | null;
  maxHeight: string | null;
}>({
  position: null,
  top: null,
  bottom: null,
  left: null,
  width: null,
  maxHeight: null,
});
const isPanelAbove = shallowRef(false);
const panelHorizontalOffsets = shallowRef({ start: 0, end: 0 });
const connectedOverlayPositions = computed(() => {
  const above = panelPosition.value.top === 'auto';
  const offsets = panelHorizontalOffsets.value;
  return overlayPositions
    .filter((position) => (above ? position.overlayY === 'bottom' : position.overlayY === 'top'))
    .map((position) => ({
      ...position,
      offsetX: position.originX === 'end' ? offsets.end : offsets.start,
    }));
});
const hasError = computed(() => props.invalid || props.errors.length > 0 || !!props.errorMessage);
const describedBy = computed(() => {
  if (props.ariaDescribedBy) return props.ariaDescribedBy;
  if (hasError.value) {
    return `${triggerId.value}-error`;
  }
  if (props.hint) {
    return `${triggerId.value}-hint`;
  }
  return null;
});
const hasValue = computed(() =>
  multiple.value ? currentValues().length > 0 : selection.value !== null,
);
const selectedValueIndex = computed(() => {
  if (props.compareWith !== Object.is) return null;
  const values = currentValues();
  return {
    values: new Set(values.filter((value) => !(typeof value === 'number' && value === 0))),
    positiveZero: values.some((value) => Object.is(value, 0)),
    negativeZero: values.some((value) => Object.is(value, -0)),
  };
});
const ownerId = computed(() => props.id || _triggerId.replace('-trigger', ''));
const triggerId = computed(() => props.inputId || _triggerId);
const filterEnabled = computed(() => props.filterOptions.enabled ?? props.searchable);
const currentFilter = computed(() => props.filterValue ?? searchQuery.value);
const effectiveFilterConfig = computed<Readonly<NeuOptionFilterConfig<T>>>(() => props.filterConfig);
const normalizedRows = computed<InternalNeuOptionNormalizedRow<T, G | string>[]>(() => {
  const offset = props.lazy ? props.dataFirst : 0;
  if (props.lazy && props.loading && !props.options.length && !props.groups.length) {
    return createNeuOptionLoadingRows(offset, offset + virtualWindowSize());
  }
  const config = props.groupConfig;
  if (config && props.groups.length) {
    return normalizeNeuOptionGroups(props.groups, config, {
      optionDisabledAccessor: props.optionDisabled,
      logicalOffset: offset,
    });
  }
  if (props.options.some((option) => resolveNeuOptionGroup(option) !== undefined))
    return normalizeNeuLegacyOptionGroups(props.options, props.optionDisabled, offset);
  return normalizeNeuOptionRows(props.options, props.optionDisabled, offset);
});
const visibleRows = computed(() =>
  filterNeuOptionRows(
    normalizedRows.value,
    currentFilter.value,
    effectiveFilterConfig.value,
    props.optionLabel,
    { includeLoadingRows: true },
  ),
);
const filteredOptions = computed(() =>
  visibleRows.value.flatMap((row) => (row.kind === 'option' ? [row.option] : [])),
);
const renderedRows = computed(() => {
  const rows = visibleRows.value;
  if (!props.virtualScroll || props.lazy) return rows.map((row, rowIndex) => ({ row, rowIndex }));
  const first = Math.min(virtualFirst.value, Math.max(0, rows.length - 1));
  const buffer = Math.max(0, props.virtualScrollBuffer);
  const start = Math.max(0, first - buffer);
  return rows
    .slice(start, start + virtualWindowSize())
    .map((row, offset) => ({ row, rowIndex: start + offset }));
});
const logicalOptionCount = computed(() =>
  props.lazy ? (props.totalItems ?? filteredOptions.value.length) : filteredOptions.value.length,
);
const activeDescendantId = computed(() => {
  if (!isOpen.value) return null;
  const id = deriveNeuOptionActiveDescendant(ownerId.value, visibleRows.value, activeIndex.value);
  const rendered = renderedRows.value.some((entry) => entry.rowIndex === activeIndex.value);
  return rendered ? id : null;
});
function previousGroup(option: T): string | undefined {
  const index = filteredOptions.value.indexOf(option);
  const previous = index > 0 ? filteredOptions.value[index - 1] : undefined;
  return previous === undefined ? undefined : optionGroup(previous);
}
const selectedLabel = computed(() => {
  if (multiple.value) {
    const labels = selectedOptions.value.map((option) => optionLabelOf(option));
    const max = props.selectionOptions.maxSelectedLabels;
    if (labels.length && (max == null || labels.length <= max)) return labels.join(', ');
    const count = currentValues().length;
    if (!count) return null;
    if (!spanish) return `${count} selected`;
    return count === 1 ? '1 opción seleccionada' : `${count} opciones seleccionadas`;
  }
  const selected = _selectedOption.value;
  if (selected !== null) return optionLabelOf(selected);
  return null;
});
const _selectedOption = computed(() => allOptions().find((option) => isOptionSelected(option)) ?? null);
const selectedOptions = computed<readonly T[]>(() =>
  allOptions().filter((option) => isOptionSelected(option)),
);
const visibleSelectedOptions = computed(() => {
  const max = props.selectionOptions.maxSelectedLabels;
  return max == null ? selectedOptions.value : selectedOptions.value.slice(0, Math.max(0, max));
});
const chipFitCount = shallowRef(Number.POSITIVE_INFINITY);
const chipMaxInlineSize = shallowRef(160);
const selectedValueCount = computed(() => currentValues().length);
const fittedSelectedOptions = computed(() => visibleSelectedOptions.value.slice(0, chipFitCount.value));
const hiddenSelectedCount = computed(() =>
  Math.max(0, selectedValueCount.value - fittedSelectedOptions.value.length),
);
const hiddenSelectedLabel = computed(() =>
  spanish
    ? `Mostrar ${hiddenSelectedCount.value} opciones seleccionadas más`
    : `Show ${hiddenSelectedCount.value} more selected options`,
);
let chipResizeObserver: ResizeObserver | null = null;
let chipLayoutFrame: number | null = null;
function observeChipLayout(): void {
  const view = document.defaultView;
  if (!view?.ResizeObserver) return;
  chipResizeObserver ??= new view.ResizeObserver(() => {
    if (chipLayoutFrame != null || disposed) return;
    chipLayoutFrame = view.requestAnimationFrame(() => {
      chipLayoutFrame = null;
      if (!disposed) measureChipLayout();
    });
  });
  chipResizeObserver.disconnect();
  const host = rootElement();
  const value = host.querySelector<HTMLElement>('.neu-select__chips');
  if (value) chipResizeObserver.observe(value);
  for (const element of host.querySelectorAll<HTMLElement>(
    '.neu-select__chip-measure-item, .neu-select__chip-measure-overflow',
  ))
    chipResizeObserver.observe(element);
}
function measureChipLayout(): void {
  const host = rootElement();
  const chips = host.querySelector<HTMLElement>('.neu-select__chips');
  if (!chips || !document.defaultView) return;
  const available = chips.clientWidth;
  // No layout in SSR/test DOMs or hidden containers; the observer retries on reveal.
  if (!available) return;
  const widths = Array.from(
    host.querySelectorAll<HTMLElement>('.neu-select__chip-measure-item'),
    (element) => element.getBoundingClientRect().width,
  );
  const summaryWidth =
    host.querySelector<HTMLElement>('.neu-select__chip-measure-overflow')?.getBoundingClientRect()
      .width ?? 0;
  const gap = Number.parseFloat(document.defaultView.getComputedStyle(chips).columnGap) || 0;
  const total = selectedValueCount.value;
  const fullWidth = widths.reduce((sum, width) => sum + width, 0) + Math.max(0, widths.length - 1) * gap;
  let fit = widths.length;
  let maxWidth = 160;
  if (widths.length < total || fullWidth > available - 1) {
    fit = 0;
    maxWidth = Math.min(160, Math.max(0, available - summaryWidth - gap - 1));
    const readableMinimum = isDisabledFinal.value || props.readonly ? 48 : 64;
    if (maxWidth >= readableMinimum) {
      let used = summaryWidth;
      for (const width of widths) {
        const next = Math.min(width, maxWidth) + gap;
        if (used + next > available - 1) break;
        used += next;
        fit++;
      }
    }
  }
  const activeChip = document.activeElement?.closest('.neu-select__chip');
  if (activeChip && Array.from(chips.querySelectorAll('.neu-select__chip')).indexOf(activeChip) >= fit) {
    focusTrigger();
  }
  if (chipFitCount.value !== fit) chipFitCount.value = fit;
  if (chipMaxInlineSize.value !== maxWidth) chipMaxInlineSize.value = maxWidth;
}
function openHiddenSelections(event: Event): void {
  event.stopPropagation();
  requestOpen(event);
}
const scopedOptions = computed(() =>
  (props.selectionOptions.toggleAllScope ?? 'filtered') === 'filtered'
    ? filteredOptions.value.filter((option) => !isOptionDisabled(option))
    : allOptions().filter((option) => !isOptionDisabled(option)),
);
const allScopedSelected = computed(
  () =>
    scopedOptions.value.length > 0 && scopedOptions.value.every((option) => isOptionSelected(option)),
);
const partiallyScopedSelected = computed(
  () => !allScopedSelected.value && scopedOptions.value.some((option) => isOptionSelected(option)),
);
const toggleAllDisabled = computed(() => {
  const limit = props.selectionOptions.selectionLimit;
  return (
    isDisabledFinal.value ||
    props.readonly ||
    props.loading ||
    !scopedOptions.value.length ||
    (limit != null &&
      currentValues().length >= Math.max(0, limit) &&
      !scopedOptions.value.some((option) => isOptionSelected(option)))
  );
});
const selectedOptionId = computed(() => {
  const selected = _selectedOption.value;
  return selected === null ? null : optionDomId(selected);
});
const resultsAnnouncement = computed(() => {
  if (!isOpen.value) {
    return '';
  }

  const total = deriveNeuOptionAnnouncementData(visibleRows.value, activeIndex.value, (option) =>
    optionLabelOf(option),
  ).resultCount;
  if (!total) {
    return noResultsMessage.value;
  }

  return availableOptionsLabel(total);
});
const effectiveVirtualScrollItemSize = computed(() => {
  const explicit = props.virtualScrollItemSize;
  if (explicit != null && Number.isFinite(explicit)) return Math.max(1, explicit);
  switch (props.size) {
    case 'sm':
      return 36;
    case 'lg':
      return 52;
    default:
      return 44;
  }
});
const virtualViewportHeight = computed(() => {
  const desiredHeight = props.virtualScrollVisibleItems * effectiveVirtualScrollItemSize.value;
  const panelMaxHeight = panelPosition.value.maxHeight;
  const searchOffset = props.searchable ? 52 : 0;

  const parsedMaxHeight = panelMaxHeight ? Number.parseFloat(panelMaxHeight) : _panelMaxHeight;
  if (Number.isNaN(parsedMaxHeight)) {
    return `${Math.min(desiredHeight, _panelMaxHeight - searchOffset)}px`;
  }

  const effectivePanelMaxHeight = Math.min(_panelMaxHeight, parsedMaxHeight);
  const availableHeight = Math.max(
    effectiveVirtualScrollItemSize.value,
    effectivePanelMaxHeight - searchOffset,
  );
  return `${Math.min(desiredHeight, availableHeight)}px`;
});
const trackByOptionValue = (_index: number, option: T) => optionValueOf(option);
let _openedScrollPosition: { x: number; y: number } | null = null;
let _scrollDismissArmed = false;
let _scrollDismissGeneration = 0;
const isDisabledFinal = computed(() => props.disabled);
function toggle(): void {
  if (isDisabledFinal.value) return;
  proposeOpen(!isOpen.value);
}
function requestOpen(originalEvent?: Event): void {
  if (isOpen.value || isDisabledFinal.value) return;
  proposeOpen(true);
}
function requestClose(originalEvent?: Event): void {
  if (!isOpen.value) return;
  if (
    originalEvent &&
    !allowsNeuOverlayDismissal(dismissGuard, {
      source: 'select',
      reason: originalEvent.type === 'keydown' ? 'escape' : 'outside-pointer',
      originalEvent,
    })
  )
    return;
  proposeOpen(false);
}
function onOverlayAttach(): void {
  cancelFocusRestorationFrame();
  const origin = effectiveTriggerElement();
  if (!overlaySession.open(origin)) return;
  syncPanelPosition();
  const view = document.defaultView;
  _openedScrollPosition = view ? { x: view.scrollX, y: view.scrollY } : null;
  _scrollDismissArmed = false;
  const scrollDismissGeneration = ++_scrollDismissGeneration;
  initializeActiveRow();
  ensureActiveRendered(activeIndex.value);
  dispatch('opened');
  if (props.lazy) emitLazyRequest('initial', virtualFirst.value);
  requestOverlayFrame(() => {
    if (props.autofocusFilter && filterEnabled.value) {
      document
        .getElementById(_panelId)
        ?.querySelector<HTMLInputElement>('.neu-select__search-input')
        ?.focus();
    }
    scrollActiveIntoView();
    if (view) {
      armScrollDismissWhenSettled(
        view,
        scrollDismissGeneration,
        { x: view.scrollX, y: view.scrollY },
        0,
      );
    }
  });
}
function armScrollDismissWhenSettled(
  view: Window,
  generation: number,
  previous: { x: number; y: number },
  stableFrames: number,
): void {
  view.requestAnimationFrame(() => {
    if (!isOpen.value || _scrollDismissGeneration !== generation) return;
    const current = { x: view.scrollX, y: view.scrollY };
    const nextStableFrames = current.x === previous.x && current.y === previous.y ? stableFrames + 1 : 0;
    _openedScrollPosition = current;
    if (nextStableFrames >= 3) {
      _scrollDismissArmed = true;
      return;
    }
    armScrollDismissWhenSettled(view, generation, current, nextStableFrames);
  });
}
function onOverlayDetach(): void {
  const intent = overlaySession.close('programmatic', false);
  _scrollDismissArmed = false;
  _scrollDismissGeneration++;
  pendingOverlayFrameActions = [];
  if (props.filterOptions.resetOnClose ?? props.resetFilterOnHide) resetFilter(false);
  else if (props.filterValue === null) searchQuery.value = '';
  applyActiveRow(activeRowController.clear());
  resetPanelPosition();
  typeaheadController.reset();
  dispatch('closed');
  // Escape closes the session before CDK detaches; consume the stored origin
  // rather than losing it when the already-closed session returns no intent.
  requestFocusRestoration(overlaySession.consumeFocusRestorationIntent() ?? intent.focusRestoration);
}
function onTriggerClick(event: MouseEvent): void {
  if (event.defaultPrevented) return;
  toggle();
}
function onInputFocus(event: FocusEvent): void {
  if (isDisabledFinal.value) return;
  focused.value = true;
  if (!focusVisitActive) {
    focusVisitActive = true;
    dispatch('focusEntered', event);
  }
}
function onInputBlur(event: FocusEvent): void {
  const related = event.relatedTarget as Node | null;
  if (
    related &&
    (rootElement().contains(related) || document.getElementById(_panelId)?.contains(related))
  )
    return;
  focused.value = false;
  focusVisitActive = false;
  dispatch('touch');
  dispatch('focusLeft', event);
}
function onCompositeFocusOut(event: FocusEvent): void {
  onInputBlur(event);
}
function onTriggerKey(event: Event): void {
  if (event.target !== event.currentTarget) {
    return;
  }
  event.preventDefault();
  (event as Event & { __neuSelectHandled?: boolean }).__neuSelectHandled = true;
  if (!isOpen.value) requestOpen(event);
}
function onTriggerActionKey(event: Event): void {
  if (event.target !== event.currentTarget) {
    return;
  }
  event.preventDefault();
  (event as Event & { __neuSelectHandled?: boolean }).__neuSelectHandled = true;
  toggle();
}
function onTriggerKeyDown(event: KeyboardEvent): void {
  if ((event as KeyboardEvent & { __neuSelectHandled?: boolean }).__neuSelectHandled) return;
  if (isDisabledFinal.value) return;
  const rows = visibleRows.value;
  if (!isOpen.value) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
      event.preventDefault();
      requestOpen(event);
      if (event.key === 'ArrowUp') applyActiveRow(activeRowController.last(), true);
    }
    return;
  }
  adoptActiveSignal();
  let next = activeRowController.activeRowIndex;
  switch (event.key) {
    case 'ArrowDown':
    case 'ArrowUp':
      moveActive(
        event,
        event.key === 'ArrowDown' ? activeRowController.next() : activeRowController.previous(),
      );
      return;
    case 'Home':
    case 'End':
      if (false && event.target instanceof HTMLInputElement) return;
      moveActive(event, event.key === 'Home' ? activeRowController.first() : activeRowController.last());
      return;
    case 'PageDown':
    case 'PageUp':
      moveActive(
        event,
        activeRowController.page(event.key === 'PageDown' ? 1 : -1, props.virtualScrollVisibleItems),
      );
      return;
    case 'Enter':
    case ' ':
      if (false && event.key === ' ' && event.target instanceof HTMLInputElement) return;
      event.preventDefault();
      if (next !== -1) {
        const row = rows[next];
        if (row?.kind === 'option') selectRow(event, row, next);
      }
      return;
    case 'Escape':
      handleOverlayKey(event);
      return;
    case 'Tab':
      handleOverlayKey(event);
      return;
  }
  if (!false && !event.metaKey && !event.ctrlKey && !event.altKey && event.key.length === 1) {
    const result = typeaheadController.type(event.key, next);
    if (result.rowIndex !== -1) {
      moveActive(event, activeRowController.activate(result.rowIndex));
    }
  }
}
function focusTrigger(): void {
  rootElement().querySelector<HTMLElement>('.neu-select__trigger')?.focus();
}
function focus(): void {
  if (!isDisabledFinal.value) focusTrigger();
}
function reset(): void {
  searchQuery.value = '';
  activeIndex.value = -1;
  virtualFirst.value = 0;
  liveMessage.value = '';
  if (isOpen.value) proposeOpen(false);
}
function proposeOpen(next: boolean): void {
  if (props.open === undefined) uncontrolledOpen.value = next;
  dispatch('openChange', next);
}
function focusOptionByIndex(event: Event, current: T, dir: 1 | -1): void {
  event.preventDefault();
  const rowIndex = visibleRows.value.findIndex((row) => row.kind === 'option' && row.option === current);
  if (rowIndex !== -1) activeRowController.activate(rowIndex);
  const result = dir === 1 ? activeRowController.next(true) : activeRowController.previous(true);
  applyActiveRow(result, true);
  if (result.row) focusOption(result.row.option);
}
function setActiveRow(rowIndex: number): void {
  applyActiveRow(activeRowController.activate(rowIndex));
}
function onOptionMouseEnter(rowIndex: number): void {
  if (props.focusOnHover) setActiveRow(rowIndex);
  if (props.selectOnFocus && !multiple.value && !props.readonly) {
    const row = visibleRows.value[rowIndex];
    if (row?.kind === 'option' && !row.disabled) selectRow(null, row, rowIndex, false);
  }
}
function selectRow(
  originalEvent: Event | null,
  row: InternalNeuOptionRow<T>,
  rowIndex: number,
  closePanel = true,
): void {
  if (isDisabledFinal.value || props.readonly || props.loading || row.disabled) return;
  applyActiveRow(activeRowController.activate(rowIndex));
  const value = optionValueOf(row.option);
  if (multiple.value) toggleMultipleValue(value, row.option, originalEvent);
  else commitValue(value as NeuSelectionValue<V, M>, row.option, originalEvent);
  if (closePanel && !multiple.value) requestClose(originalEvent ?? undefined);
}
function onOptionKeyDown(event: KeyboardEvent, row: InternalNeuOptionRow<T>, rowIndex: number): void {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    selectRow(event, row, rowIndex);
    return;
  }
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    activeRowController.activate(rowIndex);
    moveActive(
      event,
      event.key === 'ArrowDown' ? activeRowController.next() : activeRowController.previous(),
    );
  }
}
function onFilterInput(event: Event): void {
  setFilter((event.target as HTMLInputElement).value, event);
}
function setFilter(value: string, originalEvent: Event | null = null, emit = true): void {
  if (props.filterValue === null) searchQuery.value = value;
  virtualFirst.value = 0;
  applyActiveRow(activeRowController.clear());
  const visibleOptions = previewFilteredOptions(value);
  if (emit) dispatch('filterChange', value);
  liveMessage.value = availableOptionsLabel(visibleOptions.length);
  if (props.lazy) emitLazyRequest(value ? 'filter' : 'reset', 0, value);
}
function resetFilter(emit = true): void {
  setFilter('', null, emit);
}
function onPanelDismissKey(event: KeyboardEvent): void {
  if (event.key === 'Escape' || event.key === 'Tab') {
    handleOverlayKey(event);
  }
}
function onFilterKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    handleOverlayKey(event);
    return;
  }
  if (event.key === 'Enter') {
    event.preventDefault();
    requestClose(event);
    return;
  }
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    moveActive(
      event,
      event.key === 'ArrowDown' ? activeRowController.next() : activeRowController.previous(),
    );
  }
}
function onPanelScroll(event: Event): void {
  if (!props.virtualScroll) return;
  const first = Math.max(
    0,
    Math.floor((event.currentTarget as HTMLElement).scrollTop / effectiveVirtualScrollItemSize.value),
  );
  virtualFirst.value = first;
  if (props.lazy) emitLazyRequest('scroll', first);
}
function trackRow(row: InternalNeuOptionNormalizedRow<T, G | string>): string {
  return rowId(row);
}
function rowId(row: InternalNeuOptionNormalizedRow<T, G | string>): string {
  return deriveNeuOptionRowId(ownerId.value, row);
}
function optionPosition(row: InternalNeuOptionRow<T>, rowIndex: number): number {
  return (
    deriveNeuOptionAriaPosition(visibleRows.value, rowIndex, {
      logicalOffset: props.lazy ? props.dataFirst : 0,
      totalSize: logicalOptionCount.value,
    })?.posInSet ?? row.logicalIndex + 1
  );
}
const virtualTopHeight = computed(() => {
  if (!props.virtualScroll) return 0;
  const first = renderedRows.value[0]?.rowIndex ?? 0;
  return (props.lazy ? props.dataFirst : first) * effectiveVirtualScrollItemSize.value;
});
const virtualBottomHeight = computed(() => {
  if (!props.virtualScroll) return 0;
  const total = props.totalItems ?? visibleRows.value.length;
  const rendered = renderedRows.value;
  const last = props.lazy ? props.dataFirst + rendered.length : (rendered.at(-1)?.rowIndex ?? -1) + 1;
  return Math.max(0, total - last) * effectiveVirtualScrollItemSize.value;
});
function itemTemplateContext(row: InternalNeuOptionRow<T>, rowIndex: number) {
  return {
    $implicit: row.option,
    option: row.option,
    index: row.index,
    logicalIndex: row.logicalIndex,
    selected: isOptionSelected(row.option),
    disabled: row.disabled,
    active: activeIndex.value === rowIndex,
  };
}
function selectedTemplateContext() {
  const values = currentValues();
  return {
    $implicit: _selectedOption.value,
    option: _selectedOption.value,
    value: values[0] ?? null,
    options: selectedOptions.value,
    values,
    multiple: !!multiple.value,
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
    $implicit: currentFilter.value,
    value: currentFilter.value,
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
function clearValue(event: Event): void {
  event.stopPropagation?.();
  if (isDisabledFinal.value || props.readonly || !hasValue.value) return;
  commitValue(emptyModelValue(), null, event);
  dispatch('cleared', {
    source: event.type === 'keydown' ? 'keyboard' : 'pointer',
    originalEvent: event,
  });
  if (!multiple.value) requestClose(event);
}
function clear(event: Event = new Event('clear')): void {
  clearValue(event);
}
function selectOption(option: T): void {
  if (isDisabledFinal.value || props.readonly || props.loading || isOptionDisabled(option)) return;
  const value = optionValueOf(option);
  if (multiple.value) toggleMultipleValue(value, option, null);
  else commitValue(value as NeuSelectionValue<V, M>, option, null);
  if (!multiple.value) requestClose();
}
function removeSelectedOption(option: T, event: Event): void {
  event.stopPropagation();
  if (!multiple.value || isDisabledFinal.value || props.readonly) return;
  const removers = Array.from(
    rootElement().querySelectorAll<HTMLButtonElement>('.neu-select__chip-remove'),
  );
  const focused = removers.indexOf(document.activeElement as HTMLButtonElement);
  const nextFocus = focused < 0 ? null : (removers[focused + 1] ?? removers[focused - 1]);
  const value = optionValueOf(option);
  const next = currentValues().filter((candidate) => !valuesEqual(candidate, value));
  commitValue(next as NeuSelectionValue<V, M>, option, event);
  if (focused >= 0) {
    if (nextFocus) {
      nextFocus.focus();
      // When an overflow chip replaces the removed one the published repeater
      // moves the following button, ending its focus visit.
      if (focused + 1 < removers.length && selectedOptions.value.length >= removers.length)
        nextFocus.blur();
    } else focusTrigger();
  }
}
function availableOptionsLabel(count: number): string {
  if (!spanish) return count === 1 ? '1 option available' : `${count} options available`;
  return count === 1 ? '1 opción disponible' : `${count} opciones disponibles`;
}
function removeOptionLabel(option: T): string {
  return `${spanish ? 'Quitar' : 'Remove'} ${optionLabelOf(option)}`;
}
function toggleAll(event: Event): void {
  if (!multiple.value || toggleAllDisabled.value) return;
  const scopedValues: V[] = [];
  for (const option of scopedOptions.value) {
    const value = optionValueOf(option);
    if (!scopedValues.some((candidate) => valuesEqual(candidate, value))) scopedValues.push(value);
  }
  const current = currentValues();
  const limit = props.selectionOptions.selectionLimit;
  const remaining = limit == null ? scopedValues.length : Math.max(0, limit - current.length);
  // A capped partial selection must still be removable through this control.
  const clear = allScopedSelected.value || (partiallyScopedSelected.value && remaining === 0);
  const additions = scopedValues.filter(
    (value) => !current.some((candidate) => valuesEqual(candidate, value)),
  );
  const next = clear
    ? current.filter((value) => !scopedValues.some((candidate) => valuesEqual(candidate, value)))
    : [...current, ...additions.slice(0, remaining)];
  commitValue(next as NeuSelectionValue<V, M>, null, event);
  // Native checkboxes toggle before change; reconcile even when a limit keeps
  // the model/checked binding unchanged after an indeterminate activation.
  const checkbox = event.target as HTMLInputElement | null;
  if (checkbox?.type === 'checkbox') {
    checkbox.checked = allScopedSelected.value;
    checkbox.indeterminate = partiallyScopedSelected.value;
  }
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
function optionGroup(option: T): string | undefined {
  return resolveNeuOptionGroup(option);
}
function isOptionSelected(option: T): boolean {
  const index = selectedValueIndex.value;
  if (index) {
    const value = optionValueOf(option);
    if (typeof value === 'number' && value === 0) {
      return Object.is(value, -0) ? index.negativeZero : index.positiveZero;
    }
    return index.values.has(value);
  }
  return currentValues().some((value) => optionMatchesValue(option, value));
}
function optionDomId(option: T): string {
  const row = normalizedRows.value.find(
    (candidate) =>
      candidate.kind === 'option' && valuesEqual(optionValueOf(candidate.option), optionValueOf(option)),
  );
  return row ? rowId(row) : `${_panelId}-option-missing`;
}
function onDocumentClick(event: MouseEvent): void {
  const target = event.target as Element | null;
  const isInsideHost = rootElement().contains(target);
  const isInsidePanel = !!target?.closest('.neu-select__panel');
  if (!isInsideHost && !isInsidePanel) requestClose(event);
}
function onWindowResize(): void {
  if (adoptOverlaySignal()) syncPanelPosition();
  else overlaySession.refreshOnResize();
}
function onWindowScroll(): void {
  if (!isOpen.value) return;
  if (!_scrollDismissArmed) return;
  const view = document.defaultView;
  if (view && _openedScrollPosition?.x === view.scrollX && _openedScrollPosition.y === view.scrollY)
    return;
  requestClose();
}
function onWindowScrollIntent(event: Event): void {
  if (!isOpen.value) return;
  const target = event.target;
  if (target instanceof Element && target.closest('.neu-select__panel')) return;
  requestClose(event);
}
function syncPanelPosition(): void {
  if (typeof window === 'undefined') return;
  const view = document.defaultView;
  if (!view) return;
  const origin = rootElement().querySelector<HTMLElement>('.neu-select');
  if (!origin) return;

  const triggerRect = origin.getBoundingClientRect();
  const visualViewport = view.visualViewport;
  const viewportWidth = visualViewport?.width ?? view.innerWidth;
  const viewportHeight = visualViewport?.height ?? view.innerHeight;
  const viewportTop = visualViewport?.offsetTop ?? 0;
  const width = Math.min(triggerRect.width, Math.max(0, viewportWidth - 16));
  const availableAbove = Math.max(0, triggerRect.top - viewportTop - 8);
  const availableBelow = Math.max(0, viewportTop + viewportHeight - triggerRect.bottom - 8);
  const viewportLeft = visualViewport?.offsetLeft ?? 0;
  const left = Math.max(
    viewportLeft + 8,
    Math.min(triggerRect.left, viewportLeft + viewportWidth - width - 8),
  );
  panelHorizontalOffsets.value = {
    start: left - triggerRect.left,
    end: left - (triggerRect.left + triggerRect.width - width),
  };
  const openAbove = availableAbove > availableBelow;
  const maxHeight = openAbove ? availableAbove : availableBelow;

  panelPosition.value = {
    position: 'fixed',
    top: openAbove ? 'auto' : `${triggerRect.bottom}px`,
    bottom: openAbove ? `${viewportHeight - triggerRect.top}px` : 'auto',
    left: `${left}px`,
    width: `${width}px`,
    maxHeight: `${maxHeight}px`,
  };
}
function focusOption(optionOrValue: T | V): void {
  const option = allOptions().find(
    (candidate) =>
      candidate === optionOrValue || valuesEqual(optionValueOf(candidate), optionOrValue as V),
  );
  if (option === undefined) return;
  const optionId = optionDomId(option);
  const focus = () => document.getElementById(optionId)?.focus();
  if (props.virtualScroll) {
    const optionIndex = visibleRows.value.findIndex(
      (row) => row.kind === 'option' && row.option === option,
    );
    if (optionIndex >= 0) {
      const viewport = document
        .getElementById(_panelId)
        ?.querySelector<HTMLElement>('.neu-select__viewport');
      if (viewport) viewport.scrollTop = optionIndex * effectiveVirtualScrollItemSize.value;
    }
    requestOverlayFrame(focus);
    return;
  }
  focus();
}
function resetPanelPosition(): void {
  panelPosition.value = {
    position: null,
    top: null,
    bottom: null,
    left: null,
    width: null,
    maxHeight: null,
  };
  isPanelAbove.value = false;
}
const nativeValue = computed(() => {
  const value = selection.value;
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
});
function virtualWindowSize(): number {
  const viewport = Math.max(1, props.virtualScrollVisibleItems);
  const buffer = Math.max(0, props.virtualScrollBuffer);
  return viewport + buffer * 2;
}
function allOptions(): readonly T[] {
  const config = props.groupConfig;
  if (!config || !props.groups.length) return props.options;
  return normalizeNeuOptionGroups(props.groups, config, {
    optionDisabledAccessor: props.optionDisabled,
  }).flatMap((row) => (row.kind === 'option' ? [row.option] : []));
}
function valuesEqual(left: V, right: V): boolean {
  return props.compareWith(left, right);
}
function emptyModelValue(): NeuSelectionValue<V, M> {
  return (multiple.value ? [] : null) as NeuSelectionValue<V, M>;
}
function currentValues(): readonly V[] {
  const current = selection.value;
  if (multiple.value) return Array.isArray(current) ? (current as readonly V[]) : [];
  return current == null ? [] : [current as V];
}
function modelValuesEqual(left: NeuSelectionValue<V, M>, right: NeuSelectionValue<V, M>): boolean {
  if (multiple.value) {
    const leftValues = Array.isArray(left) ? (left as readonly V[]) : [];
    const rightValues = Array.isArray(right) ? (right as readonly V[]) : [];
    return (
      leftValues.length === rightValues.length &&
      leftValues.every((value, index) => valuesEqual(value, rightValues[index] as V))
    );
  }
  const leftValue = left as V | null;
  const rightValue = right as V | null;
  return leftValue === null
    ? rightValue === null
    : rightValue !== null && valuesEqual(leftValue, rightValue);
}
function optionMatchesValue(option: T, value: V): boolean {
  return valuesEqual(optionValueOf(option), value);
}
function previewFilteredOptions(value: string): readonly T[] {
  return filterNeuOptionRows(
    normalizedRows.value,
    value,
    effectiveFilterConfig.value,
    props.optionLabel,
  ).flatMap((row) => (row.kind === 'option' ? [row.option] : []));
}
function commitValue(
  value: NeuSelectionValue<V, M>,
  option: T | null,
  originalEvent: Event | null,
): void {
  const current = selection.value;
  if (modelValuesEqual(current, value)) return;
  setSelection(value);
  if (option && originalEvent)
    dispatch('optionActivated', {
      option,
      value: optionValueOf(option),
      source: originalEvent.type.startsWith('key') ? 'keyboard' : 'pointer',
      originalEvent,
    });
  const selectionState =
    option && !isOptionSelected(option)
      ? spanish
        ? 'opción deseleccionada'
        : 'deselected'
      : spanish
        ? 'opción seleccionada'
        : 'selected';
  liveMessage.value = !hasValue.value
    ? spanish
      ? 'Selección borrada'
      : 'Selection cleared'
    : `${option ? optionLabelOf(option) : String(value)} ${selectionState}`;
}
function toggleMultipleValue(value: V, option: T, originalEvent: Event | null): void {
  const current = currentValues();
  const selected = current.some((candidate) => valuesEqual(candidate, value));
  const limit = props.selectionOptions.selectionLimit;
  if (!selected && limit != null && current.length >= Math.max(0, limit)) return;
  const next = selected
    ? current.filter((candidate) => !valuesEqual(candidate, value))
    : [...current, value];
  commitValue(next as NeuSelectionValue<V, M>, option, originalEvent);
}
function initializeActiveRow(): void {
  const rows = visibleRows.value;
  typeaheadController.setRows(rows);
  activeRowController.setRows(rows);
  const selected = rows.findIndex((row) => row.kind === 'option' && isOptionSelected(row.option));
  const result =
    selected !== -1
      ? activeRowController.activate(selected)
      : props.autoOptionFocus
        ? activeRowController.first()
        : activeRowController.clear();
  applyActiveRow(result);
  const next = result.rowIndex;
  if (props.selectOnFocus && !multiple.value && next !== -1 && selected === -1) {
    const row = rows[next];
    if (row?.kind === 'option') selectRow(null, row, next, false);
  }
}
function moveActive(event: KeyboardEvent, result: InternalNeuOptionActiveRowResult<T, number>): void {
  event.preventDefault();
  const next = result.rowIndex;
  if (next === -1) return;
  applyActiveRow(result, true);
  ensureActiveRendered(next);
  if (props.selectOnFocus && !props.readonly) {
    const row = visibleRows.value[next];
    if (row?.kind === 'option') selectRow(event, row, next, false);
  }
  scrollActiveIntoView();
}
function ensureActiveRendered(rowIndex: number): void {
  if (!props.virtualScroll || props.lazy) return;
  const rendered = renderedRows.value;
  const first = rendered[0]?.rowIndex ?? 0;
  const last = rendered.at(-1)?.rowIndex ?? -1;
  if (rowIndex < first || rowIndex > last) virtualFirst.value = rowIndex;
}
function scrollActiveIntoView(): void {
  if (typeof window === 'undefined') return;
  const row = visibleRows.value[activeIndex.value];
  const element = row?.kind === 'option' ? document.getElementById(rowId(row)) : null;
  const list = element?.closest<HTMLElement>('.neu-select__list');
  if (!element || !list) return;

  const optionRect = element.getBoundingClientRect();
  const listRect = list.getBoundingClientRect();
  if (optionRect.top < listRect.top) {
    list.scrollTop -= listRect.top - optionRect.top;
  } else if (optionRect.bottom > listRect.bottom) {
    list.scrollTop += optionRect.bottom - listRect.bottom;
  }
}
function emitLazyRequest(
  reason: 'initial' | 'scroll' | 'filter' | 'reset',
  first: number,
  filter = currentFilter.value,
): void {
  const count = virtualWindowSize();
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
function adoptActiveSignal(): void {
  const signalIndex = activeIndex.value;
  if (signalIndex === activeRowController.activeRowIndex) return;
  if (signalIndex === -1) activeRowController.clear();
  else activeRowController.activate(signalIndex);
}
function createTypeaheadController(): InternalNeuOptionTypeaheadController<T, G | string> {
  return new InternalNeuOptionTypeaheadController<T, G | string>([], {
    labelAccessor: (option) => optionLabelOf(option),
    locale: typeaheadLocale,
  });
}
function applyActiveRow(result: InternalNeuOptionActiveRowResult<T, number>, scroll = false): void {
  activeIndex.value = result.rowIndex;
  if (scroll && result.scrollRequest) ensureActiveRendered(result.scrollRequest.rowIndex);
}
function requestOverlayFrame(action: () => void): void {
  if (typeof window === 'undefined') return;
  if (!overlaySession.isOpen) {
    action();
    return;
  }
  pendingOverlayFrameActions.push(action);
  overlaySession.requestRefresh('content');
}
function runOverlayFrame(): void {
  if (!overlaySession.isOpen) {
    pendingOverlayFrameActions = [];
    return;
  }
  syncPanelPosition();
  const actions = pendingOverlayFrameActions;
  pendingOverlayFrameActions = [];
  for (const action of actions) action();
}
function effectiveTriggerElement(): HTMLElement | null {
  return rootElement().querySelector<HTMLElement>('.neu-select__trigger');
}
function adoptOverlaySignal(): boolean {
  if (!isOpen.value || overlaySession.isOpen) return false;
  return overlaySession.open(effectiveTriggerElement());
}
function handleOverlayKey(event: KeyboardEvent): void {
  const keyIntent = overlaySession.handleKey(event.key);
  if (!keyIntent.handled) return;
  if (keyIntent.preventDefault) event.preventDefault();
  requestClose(event);
}
function requestFocusRestoration(origin: HTMLElement | null): void {
  cancelFocusRestorationFrame();
  if (!origin || typeof window === 'undefined') return;
  const view = document.defaultView;
  if (!view) return;
  let completedSynchronously = false;
  const frameId = view.requestAnimationFrame(() => {
    completedSynchronously = true;
    focusRestorationFrameId = null;
    if (origin.isConnected) origin.focus({ preventScroll: true });
  });
  focusRestorationFrameId = completedSynchronously ? null : frameId;
}
function cancelFocusRestorationFrame(): void {
  if (focusRestorationFrameId == null) return;
  document.defaultView?.cancelAnimationFrame(focusRestorationFrameId);
  focusRestorationFrameId = null;
}
function triggerKeyDown(event: KeyboardEvent) {
  if (event.key === 'ArrowUp') onTriggerKey(event);
  if (event.key === ' ') onTriggerActionKey(event);
  onTriggerKeyDown(event);
}
const detached = ref(false);
const mountedPanel = computed(() => isOpen.value && !detached.value);
function dismissPane(event: KeyboardEvent) {
  if (
    event.key === 'Escape' &&
    props.open === true &&
    mountedPanel.value &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.shiftKey &&
    !event.metaKey
  )
    detached.value = true;
}
watch(
  isOpen,
  () => {
    detached.value = false;
  },
  { flush: 'sync' },
);
const paneStyle = computed(() => {
  const { width, left, top, bottom } = panelPosition.value;
  return {
    width: width ?? undefined,
    left: left === null ? undefined : parseFloat(left) - panelHorizontalOffsets.value.start + 'px',
    transform: panelHorizontalOffsets.value.start
      ? 'translateX(' + panelHorizontalOffsets.value.start + 'px)'
      : undefined,
    ...(top === 'auto' ? { bottom: bottom ?? undefined } : { top: top ?? undefined }),
  };
});
watch(
  panelPosition,
  (p) => {
    isPanelAbove.value = p.top === 'auto';
  },
  { flush: 'sync' },
);
watch([visibleRows, isOpen], ([rows, open]) => {
  if (open) {
    typeaheadController.setRows(rows);
    applyActiveRow(activeRowController.setRows(rows));
  }
});
watch(
  [
    visibleSelectedOptions,
    () => props.selectionOptions,
    multiple,
    () => props.disabled,
    () => props.readonly,
  ],
  () => {
    observeChipLayout();
    measureChipLayout();
  },
  { flush: 'post' },
);
watch(
  mountedPanel,
  (open) => {
    if (open) {
      overlay.value?.showPopover?.();
      onOverlayAttach();
    } else onOverlayDetach();
  },
  { flush: 'post' },
);
onMounted(() => {
  observeChipLayout();
  measureChipLayout();
  if (isOpen.value) {
    overlay.value?.showPopover?.();
    onOverlayAttach();
  }
  document.addEventListener('keydown', dismissPane);
  window.addEventListener('resize', onWindowResize);
  window.addEventListener('scroll', onWindowScroll);
  window.addEventListener('wheel', onWindowScrollIntent);
  window.addEventListener('touchmove', onWindowScrollIntent);
});
onBeforeUnmount(() => {
  disposed = true;
  document.removeEventListener('keydown', dismissPane);
  window.removeEventListener('resize', onWindowResize);
  window.removeEventListener('scroll', onWindowScroll);
  window.removeEventListener('wheel', onWindowScrollIntent);
  window.removeEventListener('touchmove', onWindowScrollIntent);
  chipResizeObserver?.disconnect();
  if (chipLayoutFrame != null) window.cancelAnimationFrame(chipLayoutFrame);
  pendingOverlayFrameActions = [];
  cancelFocusRestorationFrame();
  activeRowController.dispose();
  typeaheadController.dispose();
  overlaySession.dispose();
});
defineExpose({
  restoreValue: (v: NeuSelectionValue<V, M>) => {
    selection.value = v;
  },
  multiple,
  isOpen,
  searchQuery,
  activeIndex,
  focused,
  virtualFirst,
  liveMessage,
  overlayPositions,
  panelPosition,
  isPanelAbove,
  hasError,
  describedBy,
  hasValue,
  ownerId,
  triggerId,
  filterEnabled,
  currentFilter,
  effectiveFilterConfig,
  normalizedRows,
  visibleRows,
  filteredOptions,
  renderedRows,
  logicalOptionCount,
  activeDescendantId,
  previousGroup,
  selectedLabel,
  selectedOptions,
  visibleSelectedOptions,
  scopedOptions,
  allScopedSelected,
  selectedOptionId,
  resultsAnnouncement,
  effectiveVirtualScrollItemSize,
  virtualViewportHeight,
  trackByOptionValue,
  isDisabledFinal,
  toggle,
  requestOpen,
  requestClose,
  onOverlayAttach,
  onOverlayDetach,
  onTriggerClick,
  onInputFocus,
  onInputBlur,
  onCompositeFocusOut,
  onTriggerKey,
  onTriggerActionKey,
  onTriggerKeyDown,
  focusTrigger,
  focus,
  reset,
  focusOptionByIndex,
  setActiveRow,
  onOptionMouseEnter,
  selectRow,
  onOptionKeyDown,
  onFilterInput,
  setFilter,
  resetFilter,
  onFilterKeyDown,
  onPanelScroll,
  trackRow,
  rowId,
  optionPosition,
  virtualTopHeight,
  virtualBottomHeight,
  itemTemplateContext,
  selectedTemplateContext,
  groupTemplateContext,
  filterTemplateContext,
  loaderTemplateContext,
  clearValue,
  clear,
  selectOption,
  removeSelectedOption,
  toggleAll,
  optionLabelOf,
  optionValueOf,
  isOptionDisabled,
  optionGroup,
  isOptionSelected,
  optionDomId,
  onDocumentClick,
  onWindowResize,
  onWindowScroll,
  nativeValue,
});
</script>
<template>
  <neu-select ref="host" @keydown.esc="requestClose" @focusout="onCompositeFocusOut"
    ><template v-if="!floatingLabel && label"
      ><label class="neu-select__static-label" :for="triggerId" @click="focusTrigger()">{{
        label
      }}</label></template
    ><div
      cdkoverlayorigin=""
      class="neu-select"
      :class="{
        'neu-select--open': isOpen,
        'neu-select--open-above': isPanelAbove,
        'neu-select--disabled': isDisabledFinal,
        'neu-select--readonly': readonly,
        'neu-select--error': hasError || invalid,
        'neu-select--invalid': invalid,
        'neu-select--fluid': fluid,
        'neu-select--solid': variant === 'solid',
        'neu-select--has-value': hasValue,
        'neu-select--has-placeholder': !!placeholder && !hasValue,
        'neu-select--no-float': !floatingLabel,
        'neu-select--sm': size === 'sm',
        'neu-select--lg': size === 'lg',
      }"
      :style="{ '--neu-select-option-height': effectiveVirtualScrollItemSize + 'px' }"
      ><div
        class="neu-select__trigger"
        role="combobox"
        aria-haspopup="listbox"
        :id="triggerId"
        :tabindex="isDisabledFinal ? '-1' : tabindex"
        :aria-expanded="isOpen ? 'true' : 'false'"
        :aria-controls="_panelId ?? undefined"
        :aria-disabled="(isDisabledFinal ? 'true' : undefined) ?? undefined"
        :aria-readonly="(readonly ? 'true' : undefined) ?? undefined"
        :aria-required="(required ? 'true' : undefined) ?? undefined"
        :aria-invalid="(hasError || invalid ? 'true' : undefined) ?? undefined"
        :aria-describedby="describedBy ?? undefined"
        :aria-activedescendant="activeDescendantId ?? undefined"
        :aria-label="(ariaLabel || (ariaLabelledBy ? null : label || placeholder || null)) ?? undefined"
        :aria-labelledby="ariaLabelledBy ?? undefined"
        @click="onTriggerClick($event)"
        @focus="onInputFocus($event)"
        @blur="onInputBlur($event)"
        @keydown="triggerKeyDown($event)"
        ><template v-if="floatingLabel && label"
          ><span class="neu-select__label">{{ label }}</span></template
        ><span class="neu-select__value"
          ><template v-if="multiple && selectionOptions.chips && selectedOptions.length"
            ><span class="neu-select__chips" role="list" :aria-label="selectedOptionsLabel ?? undefined"
              ><template v-for="(option, $index) in fittedSelectedOptions" :key="optionDomId(option)"
                ><span
                  class="neu-select__chip"
                  role="listitem"
                  tabindex="-1"
                  :style="{
                    'max-inline-size': chipMaxInlineSize == null ? undefined : chipMaxInlineSize + 'px',
                  }"
                  ><span class="neu-select__chip-label">{{ optionLabelOf(option) }}</span
                  ><template v-if="!disabled && !readonly"
                    ><button
                      type="button"
                      class="neu-select__chip-remove"
                      :aria-label="removeOptionLabel(option) ?? undefined"
                      @click="removeSelectedOption(option, $event)"
                      @keydown.enter="$event.stopPropagation()"
                      @keydown.space="$event.stopPropagation()"
                      >{{ ' × ' }}</button
                    ></template
                  ></span
                ></template
              ><template v-if="hiddenSelectedCount > 0"
                ><span role="listitem" class="neu-select__chip-overflow-item"
                  ><button
                    type="button"
                    class="neu-select__chip-overflow"
                    aria-haspopup="listbox"
                    :aria-label="hiddenSelectedLabel ?? undefined"
                    :aria-expanded="isOpen ?? undefined"
                    :aria-controls="_panelId ?? undefined"
                    :disabled="isDisabledFinal"
                    @click="openHiddenSelections($event)"
                    @keydown.enter="$event.stopPropagation()"
                    @keydown.space="$event.stopPropagation()"
                    >{{ ' +' }}{{ hiddenSelectedCount }}{{ ' ' }}</button
                  ></span
                ></template
              ></span
            ><span class="neu-select__chip-measurements" aria-hidden="true"
              ><template v-for="(option, $index) in visibleSelectedOptions" :key="optionDomId(option)"
                ><span class="neu-select__chip-measure-item"
                  ><span class="neu-select__chip-measure-label">{{ optionLabelOf(option) }}</span
                  ><template v-if="!isDisabledFinal && !readonly"
                    ><span class="neu-select__chip-measure-remove">×</span></template
                  ></span
                ></template
              ><span class="neu-select__chip-measure-overflow"
                >{{ '+' }}{{ selectedValueCount }}</span
              ></span
            ></template
          ><template v-else-if="selectedLabel"
            ><template v-if="$slots.selected"
              ><slot name="selected" v-bind="selectedTemplateContext()" /></template
            ><template v-else>{{ ' ' }}{{ selectedLabel }}{{ ' ' }}</template></template
          ><template v-else
            ><span class="neu-select__placeholder">{{ placeholder }}</span></template
          ></span
        ><template v-if="clearable && hasValue && !isDisabledFinal && !readonly && !loading"
          ><button
            class="neu-select__clear"
            type="button"
            :aria-label="clearAriaLabel ?? undefined"
            @click="clearValue($event)"
            ><template v-if="$slots.clearIcon"
              ><slot name="clearIcon" v-bind="{ $implicit: true, active: true }" /></template
            ><template v-else
              ><svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.5"
                stroke-linecap="round"
                aria-hidden="true"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" /></svg></template></button></template
        ><template v-if="loading && $slots.loadingIcon"><slot name="loadingIcon" /></template
        ><template v-else-if="$slots.dropdownIcon"
          ><slot name="dropdownIcon" v-bind="{ $implicit: isOpen, active: isOpen }" /></template
        ><template v-else
          ><svg
            class="neu-select__chevron"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <polyline points="6 9 12 15 18 9" /></svg></template></div
      ><OverlayRoot v-if="mountedPanel" :origin="host">
        <div
          ref="overlay"
          popover="manual"
          class="cdk-overlay-popover cdk-overlay-connected-position-bounding-box"
          dir="ltr"
          style="inset: 0 auto auto 0; height: 100%; width: 100%"
        >
          <div
            class="cdk-overlay-backdrop cdk-overlay-transparent-backdrop cdk-overlay-backdrop-showing"
            @click="requestClose($event)" />
          <div :id="paneId" class="cdk-overlay-pane" :style="paneStyle"
            ><div
              class="neu-select__panel"
              :id="_panelId"
              :class="{
                'neu-select__panel--above': isPanelAbove,
                'neu-select__panel--virtual': virtualScroll,
              }"
              :style="{
                width: panelPosition.width ?? undefined,
                'max-height': panelPosition.maxHeight || scrollHeight,
              }"
              @keydown="onPanelDismissKey($event)"
              ><template v-if="$slots.header"
                ><div class="neu-select__header"><slot name="header" /></div></template
              ><template v-if="filterEnabled"
                ><div class="neu-select__search"
                  ><template v-if="$slots.filter"
                    ><slot name="filter" v-bind="filterTemplateContext()" /></template
                  ><template v-else
                    ><template v-if="$slots.filterIcon"><slot name="filterIcon" /></template
                    ><input
                      class="neu-select__search-input"
                      type="search"
                      :aria-label="ariaFilterLabel ?? undefined"
                      :placeholder="searchPlaceholder"
                      v-live-value="currentFilter"
                      :disabled="isDisabledFinal"
                      @input="onFilterInput($event)"
                      @keydown="onFilterKeyDown($event)"
                      @click="$event.stopPropagation()" /></template></div></template
              ><template v-if="multiple && selectionOptions.toggleAll"
                ><label
                  class="neu-select__toggle-all"
                  :class="{
                    'neu-select__option--selected': allScopedSelected,
                    'neu-select__option--disabled': toggleAllDisabled,
                    'neu-select__toggle-all--disabled': toggleAllDisabled,
                  }"
                  ><input
                    type="checkbox"
                    class="neu-select__toggle-all-input"
                    v-checked="allScopedSelected"
                    :indeterminate="partiallyScopedSelected"
                    :aria-checked="
                      partiallyScopedSelected ? 'mixed' : allScopedSelected ? 'true' : 'false'
                    "
                    :disabled="toggleAllDisabled"
                    @change="toggleAll($event)"
                  /><span
                    class="neu-select__option-checkbox"
                    aria-hidden="true"
                    :class="{
                      'neu-select__option-checkbox--checked': allScopedSelected,
                      'neu-select__option-checkbox--mixed': partiallyScopedSelected,
                    }"
                    ><svg class="neu-select__option-checkbox-check" viewBox="0 0 12 10" fill="none">
                      <path
                        class="neu-select__option-checkbox-mark"
                        d="M1 5L4.5 8.5L11 1"
                        :class="{ 'neu-select__option-checkbox-mark--visible': allScopedSelected }"
                      />
                      <path
                        class="neu-select__option-checkbox-mark"
                        d="M2 5H10"
                        :class="{
                          'neu-select__option-checkbox-mark--visible': partiallyScopedSelected,
                        }"
                      /></svg></span
                  ><span>{{ selectAllLabel }}</span></label
                ></template
              ><template v-if="loading && !lazy"
                ><div class="neu-select__empty" role="status">{{ loadingLabel }}</div></template
              ><div
                class="neu-select__list"
                role="listbox"
                :aria-multiselectable="(multiple ? 'true' : undefined) ?? undefined"
                :tabindex="filteredOptions.length || (loading && virtualScroll) ? 0 : -1"
                :aria-label="(ariaLabel || label || placeholder) ?? undefined"
                :aria-labelledby="ariaLabelledBy ?? undefined"
                :aria-busy="(loading ? 'true' : undefined) ?? undefined"
                :class="{ 'neu-select__viewport': virtualScroll }"
                :style="{
                  'max-height': scrollHeight,
                  height: virtualScroll ? virtualViewportHeight : undefined,
                }"
                @scroll="onPanelScroll($event)"
                ><template v-if="virtualTopHeight > 0"
                  ><div
                    class="neu-select__spacer"
                    aria-hidden="true"
                    :style="{
                      height: virtualTopHeight == null ? undefined : virtualTopHeight + 'px',
                    }" /></template
                ><template v-for="(entry, $index) in renderedRows" :key="trackRow(entry.row)"
                  ><template v-if="entry.row.kind === 'group'"
                    ><div
                      class="neu-select__group"
                      role="presentation"
                      :id="rowId(entry.row)"
                      :class="{ 'neu-select__group--disabled': entry.row.disabled }"
                      ><template v-if="$slots.group"
                        ><slot name="group" v-bind="groupTemplateContext(entry.row)" /></template
                      ><template v-else>{{ ' ' }}{{ entry.row.label }}{{ ' ' }}</template></div
                    ></template
                  ><template v-else-if="entry.row.kind === 'loading'"
                    ><div class="neu-select__loader" role="presentation" :id="rowId(entry.row)"
                      ><template v-if="$slots.loader"
                        ><slot
                          name="loader"
                          v-bind="loaderTemplateContext(entry.row.logicalIndex)" /></template
                      ><template v-else>{{ ' ' }}{{ loadingLabel }}{{ ' ' }}</template></div
                    ></template
                  ><template v-else
                    ><div
                      class="neu-select__option"
                      role="option"
                      :id="rowId(entry.row)"
                      :aria-selected="isOptionSelected(entry.row.option) ?? undefined"
                      :aria-disabled="(entry.row.disabled ? 'true' : undefined) ?? undefined"
                      :aria-posinset="optionPosition(entry.row, entry.rowIndex) ?? undefined"
                      :aria-setsize="logicalOptionCount ?? undefined"
                      :tabindex="entry.row.disabled ? undefined : '-1'"
                      :data-logical-index="entry.row.logicalIndex"
                      :class="{
                        'neu-select__option--selected': isOptionSelected(entry.row.option),
                        'neu-select__option--disabled': entry.row.disabled,
                        'neu-select__option--active': activeIndex === entry.rowIndex,
                      }"
                      @mousedown="setActiveRow(entry.rowIndex)"
                      @mouseenter="onOptionMouseEnter(entry.rowIndex)"
                      @click="selectRow($event, entry.row, entry.rowIndex)"
                      @keydown="onOptionKeyDown($event, entry.row, entry.rowIndex)"
                      ><template v-if="mode === 'multiple'"
                        ><span
                          class="neu-select__option-checkbox"
                          aria-hidden="true"
                          :class="{
                            'neu-select__option-checkbox--checked': isOptionSelected(entry.row.option),
                          }"
                          ><svg
                            class="neu-select__option-checkbox-check"
                            viewBox="0 0 12 10"
                            fill="none"
                          >
                            <path
                              class="neu-select__option-checkbox-mark"
                              d="M1 5L4.5 8.5L11 1"
                              :class="{
                                'neu-select__option-checkbox-mark--visible': isOptionSelected(
                                  entry.row.option,
                                ),
                              }"
                            /></svg></span></template
                      ><template v-else
                        ><svg
                          class="neu-select__check"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2.5"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          aria-hidden="true"
                          :style="{
                            visibility: isOptionSelected(entry.row.option) ? 'visible' : 'hidden',
                          }"
                        >
                          <polyline points="20 6 9 17 4 12" /></svg></template
                      ><template v-if="$slots.item"
                        ><slot
                          name="item"
                          v-bind="itemTemplateContext(entry.row, entry.rowIndex)" /></template
                      ><template v-else
                        >{{ ' ' }}{{ optionLabelOf(entry.row.option) }}{{ ' ' }}</template
                      ></div
                    ></template
                  ></template
                ><template v-if="virtualBottomHeight > 0"
                  ><div
                    class="neu-select__spacer"
                    aria-hidden="true"
                    :style="{
                      height: virtualBottomHeight == null ? undefined : virtualBottomHeight + 'px',
                    }" /></template></div
              ><template v-if="!loading && filteredOptions.length === 0"
                ><div class="neu-select__empty" role="status"
                  ><template v-if="currentFilter && $slots.emptyFilter"
                    ><slot name="emptyFilter" /></template
                  ><template v-else-if="!currentFilter && $slots.empty"><slot name="empty" /></template
                  ><template v-else
                    >{{ ' ' }}{{ currentFilter ? noResultsMessage : emptyMessage }}{{ ' ' }}</template
                  ></div
                ></template
              ><template v-if="$slots.footer"
                ><div class="neu-select__footer"
                  ><slot name="footer" /></div></template></div></div></div></OverlayRoot
      ><div class="neu-select__sr-status" aria-live="polite" aria-atomic="true"
        >{{ ' ' }}{{ liveMessage || resultsAnnouncement }}{{ ' ' }}</div
      ></div
    ><template v-if="name"
      ><input
        class="neu-select__native"
        type="hidden"
        :name="name"
        :value="nativeValue"
        :disabled="isDisabledFinal" /></template
    ><template v-if="hasError"
      ><p class="neu-select__error" role="alert" :id="triggerId + '-error'"
        >{{ ' ' }}{{ errorMessage }}{{ ' ' }}</p
      ></template
    ><template v-else-if="hint"
      ><p class="neu-select__hint" :id="triggerId + '-hint'">{{ hint }}</p></template
    ></neu-select
  >
</template>
<style lang="scss" src="./neu-select.component.scss"></style>
