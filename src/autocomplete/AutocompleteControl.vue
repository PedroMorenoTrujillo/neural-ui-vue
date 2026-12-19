<script
  setup
  lang="ts"
  generic="
    T = NeuAutocompleteOption,
    V = NeuOptionValue<T>,
    F extends NeuAutocompleteMode = 'strict',
    G = unknown
  "
>
import {
  shallowRef,
  inject,
  ref,
  computed,
  watch,
  getCurrentInstance,
  onMounted,
  onBeforeUnmount,
  watchPostEffect,
  nextTick,
} from 'vue';
import { useNeuId, nextNeuId } from '../internal/id';
import { NEURAL_LOCALE } from '../foundation/locale';
import { vLiveValue } from '../internal/native-state';
import ConnectedPanel from '../internal/ConnectedPanel.vue';
import {
  type NeuOptionAccessor,
  type NeuOptionDisabledAccessor,
  type NeuOptionFilterConfig,
  type NeuOptionGroupConfig,
  type NeuOptionLabelAccessor,
  type NeuOptionLazyRequest,
  type NeuOptionActivatedEvent,
  type NeuOptionValue,
  type NeuOptionValueAccessor,
  neuOptionValuesEqual,
  resolveNeuOptionDisabled,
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
} from '../internal/neu-option-foundation';
import {
  InternalNeuConnectedOverlaySession,
  InternalNeuOptionActiveRowController,
  deriveNeuOptionActiveDescendant,
  deriveNeuOptionAnnouncementData,
  type InternalNeuConnectedOverlayCloseReason,
  type InternalNeuConnectedOverlayCloseIntent,
} from '../internal/neu-option-interaction-foundations';
import type {
  NeuAutocompleteClearEvent,
  NeuAutocompleteCompleteEvent,
  NeuAutocompleteDropdownClickEvent,
  NeuAutocompleteDropdownMode,
  NeuAutocompleteGroupContext,
  NeuAutocompleteIconContext,
  NeuAutocompleteItemContext,
  NeuAutocompleteLoaderContext,
  NeuAutocompleteMode,
  NeuAutocompleteOption,
  NeuAutocompleteOverlayEvent,
  NeuAutocompleteSuggestionsRequest,
  NeuAutocompleteSize,
  NeuAutocompleteValue,
  NeuAutocompleteVariant,
} from './neu-autocomplete.types';
type OverlayReason = NeuAutocompleteOverlayEvent['reason'];
const props = withDefaults(
  defineProps<{
    options?: readonly T[];
    suggestions?: readonly T[] | null;
    groups?: readonly G[];
    groupSuggestions?: readonly G[] | null;
    groupConfig?: NeuOptionGroupConfig<T, G> | null;
    optionLabel?: NeuOptionLabelAccessor<T> | null;
    optionValue?: NeuOptionValueAccessor<T, V> | null;
    optionDisabled?: NeuOptionDisabledAccessor<T> | null;
    compareWith?: (left: V, right: V) => boolean;
    minQueryLength?: number;
    delay?: number;
    completeOnFocus?: boolean;
    dropdown?: boolean;
    dropdownMode?: NeuAutocompleteDropdownMode;
    mode?: F;
    filterConfig?: Readonly<NeuOptionFilterConfig<T>>;
    autoHighlight?: boolean;
    autoOptionFocus?: boolean;
    selectOnFocus?: boolean;
    focusOnHover?: boolean;
    readonly?: boolean;
    disabled?: boolean;
    loading?: boolean;
    id?: string | null;
    inputId?: string | null;
    name?: string;
    type?: string;
    autocomplete?: string;
    autofocus?: boolean;
    tabindex?: number;
    required?: boolean;
    invalid?: boolean;
    hidden?: boolean;
    pending?: boolean;
    touched?: boolean;
    dirty?: boolean;
    errors?: readonly unknown[];
    inputSize?: number | null;
    minLength?: number | undefined;
    maxLength?: number | undefined;
    pattern?: readonly RegExp[];
    ariaLabel?: string | null;
    ariaLabelledBy?: string | null;
    ariaDescribedBy?: string | null;
    placeholder?: string;
    label?: string;
    hint?: string;
    errorMessage?: string;
    emptyLabel?: string;
    showEmptyMessage?: boolean;
    loadingLabel?: string;
    searchMessage?: string | null;
    emptySelectionMessage?: string;
    selectionMessage?: string;
    dropdownAriaLabel?: string;
    clearAriaLabel?: string;
    listAriaLabel?: string;
    clearable?: boolean;
    floatingLabel?: boolean;
    size?: NeuAutocompleteSize;
    variant?: NeuAutocompleteVariant;
    fluid?: boolean;
    scrollHeight?: string;
    virtualScroll?: boolean;
    virtualScrollVisibleItems?: number;
    virtualScrollItemSize?: number | null;
    virtualScrollBuffer?: number;
    lazy?: boolean;
    dataFirst?: number;
    totalItems?: number | null;
  }>(),
  {
    options: () => [],
    suggestions: null,
    groups: () => [],
    groupSuggestions: null,
    groupConfig: null,
    optionLabel: null,
    optionValue: null,
    optionDisabled: null,
    compareWith: Object.is,
    minQueryLength: 0,
    delay: 300,
    completeOnFocus: false,
    dropdown: false,
    dropdownMode: 'blank',
    mode: () => 'strict' as F,
    filterConfig: () => ({}),
    autoHighlight: false,
    autoOptionFocus: false,
    selectOnFocus: false,
    focusOnHover: true,
    readonly: false,
    disabled: false,
    loading: false,
    id: null,
    inputId: null,
    name: '',
    type: 'text',
    autocomplete: 'off',
    autofocus: false,
    tabindex: 0,
    required: false,
    invalid: false,
    hidden: false,
    pending: false,
    touched: false,
    dirty: false,
    errors: () => [],
    inputSize: null,
    minLength: undefined,
    maxLength: undefined,
    pattern: () => [],
    ariaLabel: null,
    ariaLabelledBy: null,
    ariaDescribedBy: null,
    placeholder: '',
    label: '',
    hint: '',
    errorMessage: '',
    emptyLabel: 'No results',
    showEmptyMessage: true,
    loadingLabel: 'Loading...',
    searchMessage: null,
    emptySelectionMessage: 'No selected item',
    selectionMessage: '{0} item selected',
    dropdownAriaLabel: 'Show suggestions',
    clearAriaLabel: 'Clear value',
    listAriaLabel: 'Suggestions',
    clearable: true,
    floatingLabel: false,
    size: 'md',
    variant: 'outline',
    fluid: false,
    scrollHeight: '240px',
    virtualScroll: false,
    virtualScrollVisibleItems: 8,
    virtualScrollItemSize: null,
    virtualScrollBuffer: 3,
    lazy: false,
    dataFirst: 0,
    totalItems: null,
  },
);
const dispatch = defineEmits<{
  suggestionsRequest: [NeuAutocompleteSuggestionsRequest];
  optionActivated: [NeuOptionActivatedEvent<T, V>];
  focusEntered: [FocusEvent];
  focusLeft: [FocusEvent];
  dropdownClick: [NeuAutocompleteDropdownClickEvent];
  cleared: [NeuAutocompleteClearEvent<V, F>];
  inputKeydown: [KeyboardEvent];
  keyUp: [KeyboardEvent];
  opened: [];
  closed: [];
  queryChange: [string];
  touch: [];
}>();
const host = ref<HTMLElement>();
const inputEl = ref<HTMLInputElement>();
const origin = ref<HTMLElement>();
const panel = ref<InstanceType<typeof ConnectedPanel>>();
const generatedId = useNeuId('neu-autocomplete-');
const app = getCurrentInstance()!.appContext.app;
const paneId = ref('');
const locale = inject(NEURAL_LOCALE, 'en-US');
const compositionMode =
  typeof navigator === 'undefined' || !/android (\d+)/.test(navigator.userAgent.toLocaleLowerCase());
const value = defineModel<NeuAutocompleteValue<V, F> | null>('value', { default: null });
const model = shallowRef<NeuAutocompleteValue<V, F> | null>(value.value);
watch(
  value,
  (v) => {
    model.value = v;
  },
  { flush: 'sync' },
);
function updateValue(v: NeuAutocompleteValue<V, F> | null) {
  model.value = v;
  value.value = v;
}
const activeRowController = new InternalNeuOptionActiveRowController<T, G | string, T>([], {
  rowKey: (row) => row.option,
  keysEqual: (left, right) => optionsEqual(left, right),
  requestScrollOnChange: true,
});
const overlaySession = new InternalNeuConnectedOverlaySession<HTMLInputElement>({
  frameScheduler: {
    request: (callback) => requestFrame(callback),
    cancel: (frameId) => cancelFrame(frameId),
  },
  onRefresh: () => syncOverlayWidth(),
  isOriginConnected: (origin) => origin.isConnected,
});
let activeScrollFrameId: number | null = null;
const _query = shallowRef('');
const displayText = computed(() => _query.value);
const matchedOption = shallowRef<T | null>(null);
const customTextValue = shallowRef<string | null>(null);
const _isOpen = shallowRef(false);
const _activeIndex = shallowRef(-1);
const _focused = shallowRef(false);
const overlayWidth = shallowRef<number | null>(null);
const panelAbove = shallowRef(false);
const virtualFirst = shallowRef(0);
const filterQuery = shallowRef('');
const allowEmptyQuery = shallowRef(false);
const requestPending = shallowRef(false);
const lazySequencer = new InternalNeuOptionLazyRequestSequencer();
let lastLazySignature = '';
let completionTimer: ReturnType<typeof setTimeout> | null = null;
let completionRequestId = 0;
let suppressNextExternalValueSync = false;
let focusSessionTouched = false;
let composing = false;
let compositionCommit: string | null = null;
const viewportMargin = 16;
const isDisabledFinal = computed(() => props.disabled);
const effectiveMinQueryLength = computed(() => Math.max(0, Math.max(1, props.minQueryLength)));
const consumerOwnedSuggestions = computed(
  () => props.suggestions !== null || props.groupSuggestions !== null,
);
const sourceOptions = computed(() => props.suggestions ?? props.options);
const sourceGroups = computed(() => props.groupSuggestions ?? props.groups);
const effectiveGroupConfig = computed<NeuOptionGroupConfig<T, G>>(
  () =>
    props.groupConfig ?? {
      labelAccessor: 'label' as NeuOptionAccessor<G, unknown>,
      childrenAccessor: 'items' as NeuOptionAccessor<G, readonly T[]>,
    },
);
const allOptions = computed<readonly T[]>(() => {
  if (sourceGroups.value.length) {
    const config = effectiveGroupConfig.value;
    return sourceGroups.value.flatMap((group) => {
      const accessor = config.childrenAccessor;
      if (typeof accessor === 'function') return accessor(group) ?? [];
      const segments = String(accessor).split('.');
      let value: unknown = group;
      for (const segment of segments) {
        if (typeof value !== 'object' || value === null) return [];
        value = (value as Record<string, unknown>)[segment];
      }
      return Array.isArray(value) ? (value as readonly T[]) : [];
    });
  }
  return sourceOptions.value;
});
const effectiveFilterConfig = computed<Readonly<NeuOptionFilterConfig<T>>>(() => ({
  matchMode: 'contains',
  strategy: consumerOwnedSuggestions.value ? 'server' : 'client',
  ...props.filterConfig,
}));
const normalizedRows = computed<InternalNeuOptionNormalizedRow<T, G | string>[]>(() => {
  const offset = props.lazy ? props.dataFirst : 0;
  if (props.loading) {
    return createNeuOptionLoadingRows(
      offset,
      offset + (props.lazy || props.virtualScroll ? virtualWindowSize() : 1),
    );
  }
  if (sourceGroups.value.length) {
    return normalizeNeuOptionGroups(sourceGroups.value, effectiveGroupConfig.value, {
      optionDisabledAccessor: props.optionDisabled,
      logicalOffset: offset,
    });
  }
  return normalizeNeuLegacyOptionGroups(sourceOptions.value, props.optionDisabled, offset);
});
const visibleRows = computed<InternalNeuOptionNormalizedRow<T, G | string>[]>(() => {
  if (effectiveFilterConfig.value.strategy === 'server') return normalizedRows.value;
  if (!filterQuery.value && !allowEmptyQuery.value) return [];
  return filterNeuOptionRows(
    normalizedRows.value,
    filterQuery.value,
    effectiveFilterConfig.value,
    props.optionLabel,
    { includeLoadingRows: true },
  );
});
const _filtered = computed(() =>
  visibleRows.value.flatMap((row) => (row.kind === 'option' ? [row.option] : [])),
);
const visibleOptionCount = computed(() => _filtered.value.length);
const renderedRows = computed(() => {
  const rows = visibleRows.value;
  if (!props.virtualScroll || props.lazy) return rows.map((row, rowIndex) => ({ row, rowIndex }));
  const first = Math.min(virtualFirst.value, Math.max(0, rows.length - 1));
  const buffer = Math.max(0, props.virtualScrollBuffer);
  const start = Math.max(0, first - buffer);
  const count = virtualWindowSize() + buffer * 2;
  return rows.slice(start, start + count).map((row, offset) => ({ row, rowIndex: start + offset }));
});
const logicalOptionCount = computed(() =>
  props.lazy ? (props.totalItems ?? visibleOptionCount.value) : visibleOptionCount.value,
);
const announcementData = computed(() =>
  deriveNeuOptionAnnouncementData(visibleRows.value, _activeIndex.value, props.optionLabel, {
    totalSize: logicalOptionCount.value,
  }),
);
const activeDescendantId = computed(() => {
  if (!_isOpen.value) return null;
  const index = _activeIndex.value;
  const rendered = renderedRows.value.some((entry) => entry.rowIndex === index);
  return rendered ? deriveNeuOptionActiveDescendant(ownerId.value, visibleRows.value, index) : null;
});
const fallbackId = computed(() => {
  const stableSeed = props.name || props.label || props.placeholder || 'field';
  const slug =
    stableSeed
      .normalize('NFKD')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'field';
  return `${generatedId}-${slug}`;
});
const ownerId = computed(() => props.id || props.inputId || fallbackId.value);
const inputElementId = computed(() => props.inputId || props.id || `${fallbackId.value}-input`);
const listId = computed(() => `${ownerId.value}-list`);
const hasError = computed(() => props.invalid || !!props.errorMessage);
const describedBy = computed(() => {
  if (props.ariaDescribedBy) return props.ariaDescribedBy;
  if (hasError.value) return `${inputElementId.value}-error`;
  if (props.hint) return `${inputElementId.value}-hint`;
  return null;
});
const resultsAnnouncement = computed(() => {
  if (!_isOpen.value) return '';
  const metadata = announcementData.value;
  const total = metadata.resultCount;
  if (metadata.empty) return props.emptyLabel;
  if (metadata.loading && !total) return props.loadingLabel;
  if (props.searchMessage) return props.searchMessage!.replaceAll('{0}', String(total));
  if (/^es(?:-|$)/i.test(locale)) {
    return total === 1 ? '1 resultado disponible' : `${total} resultados disponibles`;
  }
  return total === 1 ? '1 result available' : `${total} results available`;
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
      return 40;
  }
});
const virtualViewportHeight = computed(
  () => `${virtualWindowSize() * effectiveVirtualScrollItemSize.value}px`,
);
const virtualTopHeight = computed(() => {
  if (!props.virtualScroll) return 0;
  if (props.lazy) return Math.max(0, props.dataFirst) * effectiveVirtualScrollItemSize.value;
  return (renderedRows.value[0]?.rowIndex ?? 0) * effectiveVirtualScrollItemSize.value;
});
const virtualBottomHeight = computed(() => {
  if (!props.virtualScroll) return 0;
  if (props.lazy) {
    const remaining = Math.max(0, logicalOptionCount.value - props.dataFirst - visibleOptionCount.value);
    return remaining * effectiveVirtualScrollItemSize.value;
  }
  const lastRendered = renderedRows.value.at(-1)?.rowIndex ?? -1;
  return Math.max(0, visibleRows.value.length - lastRendered - 1) * effectiveVirtualScrollItemSize.value;
});
const trackByOption = (index: number, option: T) => {
  const value = optionValueOf(option);
  if (value !== null && value !== undefined) return value;
  return optionLabelOf(option) || index;
};
const _viewport = () => {
  const list = findListElement();
  if (!list) return undefined;
  return {
    checkViewportSize: () => undefined,
    scrollToIndex: (index: number) => {
      list.scrollTop = index * effectiveVirtualScrollItemSize.value;
    },
  };
};
function dispose(): void {
  cancelComposition();
  cancelCompletion();
  cancelActiveScroll();
  _isOpen.value = false;
  activeRowController.dispose();
  overlaySession.dispose();
}
function onInput(event: Event): void {
  if (isDisabledFinal.value || props.readonly) return;
  const target = event.target as HTMLInputElement;
  const text = props.maxLength == null ? target.value : target.value.slice(0, props.maxLength!);
  if (target.value !== text) target.value = text;
  _query.value = text;
  if (compositionMode && composing) return;
  if (compositionCommit === text) {
    compositionCommit = null;
    return;
  }
  compositionCommit = null;
  onQueryChange(text, event);
}
function onCompositionStart(): void {
  if (!compositionMode || isDisabledFinal.value || props.readonly) return;
  composing = true;
  compositionCommit = null;
}
function onCompositionEnd(event: Event): void {
  if (!compositionMode || !composing) return;
  composing = false;
  if (isDisabledFinal.value || props.readonly) {
    compositionCommit = null;
    return;
  }
  const target = event.target as HTMLInputElement;
  const text = props.maxLength == null ? target.value : target.value.slice(0, props.maxLength!);
  if (target.value !== text) target.value = text;
  compositionCommit = text;
  onQueryChange(text, event);
}
function onQueryChange(query: string, originalEvent: Event | null = null): void {
  if (isDisabledFinal.value || props.readonly) return;
  const previousText = _query.value;
  const previousValue = model.value;
  _query.value = query;
  filterQuery.value = query;
  allowEmptyQuery.value = false;
  matchedOption.value = null;
  setActiveIndex(-1);
  dispatch('queryChange', query);

  const nextValue = props.mode === 'strict' || query === '' ? null : query;
  customTextValue.value = props.mode === 'strict' || query === '' ? null : query;
  if (!Object.is(previousValue, nextValue)) {
    suppressNextExternalValueSync = props.mode === 'strict';
    updateValue(nextValue as NeuAutocompleteValue<V, F>);
  }

  if (!query) {
    cancelCompletion();
    close(originalEvent, 'clear');
    if (previousText || previousValue !== null) {
      dispatch('cleared', { originalEvent, previousValue, previousText, reason: 'input' });
    }
    return;
  }
  if (query.length < effectiveMinQueryLength.value) {
    cancelCompletion();
    close(originalEvent, 'completion');
    return;
  }
  if (!consumerOwnedSuggestions.value) open(originalEvent, 'completion');
  scheduleCompletion(originalEvent, query, 'input', true);
}
function _onFocus(event: FocusEvent = new FocusEvent('focus')): void {
  if (isDisabledFinal.value) return;
  _focused.value = true;
  focusSessionTouched = false;
  dispatch('focusEntered', event);
  if (props.completeOnFocus) {
    filterQuery.value = _query.value;
    scheduleCompletion(event, _query.value, 'focus', false);
    return;
  }
  if (_query.value.length >= effectiveMinQueryLength.value && visibleOptionCount.value) {
    open(event, 'focus');
  }
}
function _onBlur(event: FocusEvent = new FocusEvent('blur')): void {
  const next = event.relatedTarget as Node | null;
  if (next && (host.value!.contains(next) || isInsidePanel(next))) return;
  cancelComposition();
  _focused.value = false;
  commitForceSelection(event);
  if (!focusSessionTouched) {
    focusSessionTouched = true;
    dispatch('touch');
  }
  close(event, 'tab');
  dispatch('focusLeft', event);
}
function handleDropdownClick(event: MouseEvent): void {
  if (isDisabledFinal.value || props.loading) return;
  if (_isOpen.value) {
    close(event, 'dropdown', true);
    dispatch('dropdownClick', {
      originalEvent: event,
      query: _query.value,
      mode: props.dropdownMode,
    });
    return;
  }
  focus();
  const query = props.dropdownMode === 'blank' ? '' : _query.value;
  filterQuery.value = query;
  allowEmptyQuery.value = query === '';
  scheduleCompletion(event, query, 'dropdown', false);
  dispatch('dropdownClick', { originalEvent: event, query, mode: props.dropdownMode });
}
function openAll(event: Event | null = null): void {
  filterQuery.value = '';
  allowEmptyQuery.value = true;
  scheduleCompletion(event, '', 'dropdown', false);
}
function onKeyDown(event: KeyboardEvent): void {
  if (isDisabledFinal.value) {
    event.preventDefault();
    return;
  }
  dispatch('inputKeydown', event);
  switch (event.key) {
    case 'ArrowDown':
      if (!_isOpen.value && visibleOptionCount.value === 0) return;
      event.preventDefault();
      if (!_isOpen.value) open(event, 'keyboard');
      moveActive(1, event);
      break;
    case 'ArrowUp':
      if (!_isOpen.value && visibleOptionCount.value === 0) return;
      event.preventDefault();
      if (event.altKey) close(event, 'keyboard', _focused.value);
      else {
        if (!_isOpen.value) open(event, 'keyboard');
        moveActive(-1, event);
      }
      break;
    case 'Home': {
      const target = event.currentTarget as HTMLInputElement | null;
      target?.setSelectionRange(0, event.shiftKey ? target.value.length : 0);
      setActiveIndex(-1);
      event.preventDefault();
      break;
    }
    case 'End': {
      const target = event.currentTarget as HTMLInputElement | null;
      const end = target?.value.length ?? 0;
      target?.setSelectionRange(event.shiftKey ? 0 : end, end);
      setActiveIndex(-1);
      event.preventDefault();
      break;
    }
    case 'PageDown':
      if (_isOpen.value) {
        event.preventDefault();
        prepareActiveRowController();
        setActiveFromKeyboard(activeRowController.page(1, virtualWindowSize()), event);
      }
      break;
    case 'PageUp':
      if (_isOpen.value) {
        event.preventDefault();
        prepareActiveRowController();
        setActiveFromKeyboard(activeRowController.page(-1, virtualWindowSize()), event);
      }
      break;
    case 'Enter':
      if (_isOpen.value) {
        event.preventDefault();
        const row = visibleRows.value[_activeIndex.value];
        if (row?.kind === 'option' && !row.disabled) selectRow(event, row);
        else if (props.mode === 'strict') commitForceSelection(event);
      }
      break;
    case 'Escape':
      if (_isOpen.value) {
        prepareOverlaySession();
        const intent = overlaySession.handleKey(event.key);
        if (intent.preventDefault) event.preventDefault();
        event.stopPropagation();
        if (intent.close) finishOverlayClose(intent.close, event, 'escape', _focused.value);
      }
      break;
    case 'Tab': {
      prepareOverlaySession();
      const row = visibleRows.value[_activeIndex.value];
      if (_isOpen.value && row?.kind === 'option' && !row.disabled) selectRow(event, row, false);
      const intent = overlaySession.handleKey(event.key);
      if (intent.close) finishOverlayClose(intent.close, event, 'tab', false);
      break;
    }
  }
}
function onOptionPointerDown(event: MouseEvent, row: InternalNeuOptionRow<T>, rowIndex: number): void {
  event.preventDefault();
  setActiveIndex(rowIndex);
  selectRow(event, row);
}
function onOptionMouseEnter(event: MouseEvent, rowIndex: number): void {
  if (props.focusOnHover) {
    activeRowController.setRows(visibleRows.value);
    setActiveFromKeyboard(activeRowController.activate(rowIndex), event);
  }
}
function selectOption(option: T, originalEvent: Event | null = null): void {
  const row = normalizedRows.value.find(
    (candidate): candidate is InternalNeuOptionRow<T> =>
      candidate.kind === 'option' && optionsEqual(candidate.option, option),
  );
  if (row && !row.disabled) selectRow(originalEvent, row);
}
function selectRow(originalEvent: Event | null, row: InternalNeuOptionRow<T>, shouldClose = true): void {
  if (isDisabledFinal.value || props.readonly || props.loading || row.disabled) return;
  const option = row.option;
  const value = optionValueOf(option);
  const label = optionLabelOf(option);
  const changed = !neuOptionValuesEqual(model.value, value) || !isOptionSelected(option);
  _query.value = label;
  filterQuery.value = label;
  allowEmptyQuery.value = false;
  matchedOption.value = option;
  customTextValue.value = null;
  updateValue(value);
  if (changed && originalEvent) {
    dispatch('optionActivated', {
      originalEvent,
      option,
      value,
      source: originalEvent.type.startsWith('key') ? 'keyboard' : 'pointer',
    });
  }
  if (shouldClose) close(originalEvent, 'selection', _focused.value);
}
function clear(
  originalEvent: Event | null = null,
  reason: 'button' | 'force-selection' | 'programmatic' = 'programmatic',
): void {
  if (isDisabledFinal.value || props.readonly) return;
  const previousValue = model.value;
  const previousText = _query.value;
  if (previousValue === null && previousText === '' && matchedOption.value === null) return;
  cancelCompletion();
  _query.value = '';
  filterQuery.value = '';
  allowEmptyQuery.value = false;
  matchedOption.value = null;
  customTextValue.value = null;
  updateValue(null);
  setActiveIndex(-1);
  if (previousText) dispatch('queryChange', '');
  dispatch('cleared', { originalEvent, previousValue, previousText, reason });
  close(originalEvent, 'clear');
}
function open(originalEvent: Event | null = null, reason: OverlayReason = 'programmatic'): void {
  if (isDisabledFinal.value) return;
  syncOverlayWidth();
  if (!_isOpen.value) {
    overlaySession.open(inputEl.value ?? null);
    _isOpen.value = overlaySession.isOpen;
    dispatch('opened');
    overlaySession.requestRefresh('open');
  }
  applyInitialFocus(false);
  if (props.lazy && (reason === 'programmatic' || reason === 'keyboard')) {
    emitLazyRequest('initial', props.dataFirst);
  }
}
function close(
  originalEvent: Event | null = null,
  reason: OverlayReason = 'programmatic',
  restoreFocus = false,
): void {
  prepareOverlaySession();
  requestPending.value = false;
  setActiveIndex(-1);
  const intent = overlaySession.close(overlayCloseReason(reason), restoreFocus);
  finishOverlayClose(intent, originalEvent, reason, restoreFocus);
}
function _closePanel(): void {
  close(null, 'programmatic');
}
function focus(): void {
  if (!isDisabledFinal.value && typeof window !== 'undefined') inputEl.value?.focus();
}
function reset(): void {
  cancelComposition();
  cancelCompletion();
  _query.value = '';
  filterQuery.value = '';
  allowEmptyQuery.value = false;
  matchedOption.value = null;
  customTextValue.value = null;
  close(null, 'programmatic');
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
function isOptionSelected(option: T): boolean {
  const selected = matchedOption.value;
  return selected !== null && optionsEqual(selected, option);
}
function optionsEqual(left: T, right: T): boolean {
  return props.compareWith(optionValueOf(left), optionValueOf(right));
}
function rowId(row: InternalNeuOptionNormalizedRow<T, G | string>): string {
  return deriveNeuOptionRowId(ownerId.value, row);
}
function _optionId(index: number): string {
  const row = visibleRows.value[index];
  return row ? rowId(row) : `${ownerId.value}-option-${index}`;
}
function trackRow(row: InternalNeuOptionNormalizedRow<T, G | string>): string {
  return rowId(row);
}
function itemTemplateContext(
  row: InternalNeuOptionRow<T>,
  rowIndex: number,
): NeuAutocompleteItemContext<T, V> {
  return {
    $implicit: row.option,
    option: row.option,
    index: row.index,
    logicalIndex: row.logicalIndex,
    selected: isOptionSelected(row.option),
    disabled: row.disabled,
    active: _activeIndex.value === rowIndex,
    label: optionLabelOf(row.option),
    value: optionValueOf(row.option),
  };
}
function groupTemplateContext(
  row: Extract<InternalNeuOptionNormalizedRow<T, G | string>, { kind: 'group' }>,
): NeuAutocompleteGroupContext<G | string> {
  return {
    $implicit: row.group,
    group: row.group,
    index: row.groupIndex,
    label: row.label,
    disabled: row.disabled,
  };
}
function loaderTemplateContext(logicalIndex: number): NeuAutocompleteLoaderContext {
  const window = normalizeNeuOptionLazyWindow(props.dataFirst, props.dataFirst + virtualWindowSize());
  return { $implicit: logicalIndex, logicalIndex, ...window };
}
function iconTemplateContext(active: boolean): NeuAutocompleteIconContext {
  return { $implicit: active, active };
}
function onPanelScroll(event: Event): void {
  if (!props.virtualScroll) return;
  const target = event.target as HTMLElement;
  const first = Math.max(0, Math.floor(target.scrollTop / effectiveVirtualScrollItemSize.value));
  virtualFirst.value = first;
  if (props.lazy) emitLazyRequest('scroll', first);
}
function onDocClick(event: MouseEvent): void {
  const target = event.target as Node | null;
  if (!target) return;
  prepareOverlaySession();
  const intent = overlaySession.handleOutsideInteraction(
    host.value!.contains(target),
    isInsidePanel(target),
  );
  if (intent) finishOverlayClose(intent, event, 'outside', false);
}
function onWindowResize(): void {
  overlaySession.refreshOnResize();
}
function _scrollActiveOptionIntoView(): void {
  const index = _activeIndex.value;
  if (index < 0) return;
  if (props.virtualScroll) {
    const viewport = _viewport() as
      | {
          scrollToIndex(index: number, behavior?: ScrollBehavior): void;
          checkViewportSize(): void;
        }
      | undefined;
    viewport?.scrollToIndex(index, 'auto');
    viewport?.checkViewportSize();
    return;
  }
  scrollActiveOptionIntoView();
}
function _syncOverlayWidth(): void {
  syncOverlayWidth();
}
function _moveActiveIndex(step: 1 | -1): void {
  prepareActiveRowController();
  applyActiveResult(step === 1 ? activeRowController.next() : activeRowController.previous());
}
function prepareActiveRowController(): void {
  const rows = visibleRows.value;
  activeRowController.setRows(rows);
  const rowIndex = _activeIndex.value;
  const row = rows[rowIndex];
  const result =
    row?.kind === 'option' && !row.disabled
      ? activeRowController.activate(rowIndex)
      : activeRowController.clear();
  applyActiveResult(result);
}
function applyActiveResult(
  result: ReturnType<InternalNeuOptionActiveRowController<T, G | string, T>['activate']>,
  scroll = false,
): void {
  _activeIndex.value = result.rowIndex;
  if (result.rowIndex === -1) cancelActiveScroll();
  if (scroll && _isOpen.value && result.scrollRequest) scrollActiveOptionIntoView();
}
function finishOverlayClose(
  intent: InternalNeuConnectedOverlayCloseIntent<HTMLInputElement>,
  originalEvent: Event | null,
  reason: OverlayReason,
  restoreFocus = false,
): void {
  requestPending.value = false;
  cancelActiveScroll();
  setActiveIndex(-1);
  if (intent.closed) {
    _isOpen.value = false;
    dispatch('closed');
  }
  const origin = overlaySession.consumeFocusRestorationIntent();
  if (restoreFocus && origin && !isDisabledFinal.value) origin.focus();
}
function prepareOverlaySession(): void {
  if (_isOpen.value && !overlaySession.isOpen) {
    overlaySession.open(inputEl.value ?? null);
  } else if (!_isOpen.value && overlaySession.isOpen) {
    overlaySession.close('programmatic', false);
  }
}
function overlayCloseReason(reason: OverlayReason): InternalNeuConnectedOverlayCloseReason {
  switch (reason) {
    case 'escape':
    case 'tab':
    case 'outside':
    case 'selection':
      return reason;
    default:
      return isDisabledFinal.value ? 'disabled' : 'programmatic';
  }
}
function requestFrame(callback: () => void): number {
  if (!(typeof window !== 'undefined')) return -1;
  const view = document.defaultView;
  if (!view?.requestAnimationFrame) return view?.setTimeout(callback, 0) ?? -1;
  return view.requestAnimationFrame(callback);
}
function cancelFrame(frameId: number): void {
  if (frameId < 0 || !(typeof window !== 'undefined')) return;
  const view = document.defaultView;
  if (view?.cancelAnimationFrame) view.cancelAnimationFrame(frameId);
  else view?.clearTimeout(frameId);
}
function cancelActiveScroll(): void {
  if (activeScrollFrameId == null) return;
  cancelFrame(activeScrollFrameId);
  activeScrollFrameId = null;
}
function scheduleCompletion(
  originalEvent: Event | null,
  query: string,
  source: NeuAutocompleteCompleteEvent['source'],
  delayed: boolean,
): void {
  cancelCompletion();
  requestPending.value = consumerOwnedSuggestions.value;
  const emit = () => {
    completionTimer = null;
    completionRequestId += 1;
    if (!props.lazy) {
      dispatch('suggestionsRequest', {
        query,
        source,
        requestId: completionRequestId,
        queryRevision: completionRequestId,
        reason: 'query',
      });
    }
    if (!consumerOwnedSuggestions.value) {
      requestPending.value = false;
      open(originalEvent, source === 'dropdown' ? 'dropdown' : 'completion');
      applyInitialFocus(props.autoHighlight);
    }
    if (props.lazy) emitLazyRequest('filter', props.dataFirst);
  };
  const timeout = delayed ? Math.max(0, props.delay) : 0;
  if (timeout === 0) emit();
  else completionTimer = setTimeout(emit, timeout);
}
function cancelCompletion(): void {
  if (completionTimer !== null) {
    clearTimeout(completionTimer);
    completionTimer = null;
  }
  requestPending.value = false;
}
function cancelComposition(): void {
  composing = false;
  compositionCommit = null;
}
function commitForceSelection(originalEvent: Event | null): void {
  if (props.mode !== 'strict' || isDisabledFinal.value || props.readonly) return;
  const query = _query.value;
  if (!query) return;
  const match = allOptions.value.find(
    (option) =>
      !isOptionDisabled(option) &&
      optionLabelOf(option).localeCompare(query, effectiveFilterConfig.value.locale, {
        sensitivity: 'accent',
      }) === 0,
  );
  if (match) {
    const row = visibleRows.value.find(
      (candidate): candidate is InternalNeuOptionRow<T> =>
        candidate.kind === 'option' && optionsEqual(candidate.option, match),
    );
    if (row) selectRow(originalEvent, row, false);
    return;
  }
  clear(originalEvent, 'force-selection');
}
function moveActive(step: 1 | -1, event: KeyboardEvent): void {
  prepareActiveRowController();
  setActiveFromKeyboard(step === 1 ? activeRowController.next() : activeRowController.previous(), event);
}
function setActiveFromKeyboard(
  result: ReturnType<InternalNeuOptionActiveRowController<T, G | string, T>['activate']>,
  event: Event,
): void {
  applyActiveResult(result, true);
  const row = result.row;
  if (props.selectOnFocus && row?.kind === 'option' && !row.disabled) selectRow(event, row, false);
}
function setActiveIndex(index: number): void {
  activeRowController.setRows(visibleRows.value);
  applyActiveResult(index === -1 ? activeRowController.clear() : activeRowController.activate(index));
}
function applyInitialFocus(preferFirst: boolean): void {
  if (!_isOpen.value) return;
  let index = -1;
  if (!preferFirst && props.autoOptionFocus) {
    index = visibleRows.value.findIndex(
      (row) => row.kind === 'option' && !row.disabled && isOptionSelected(row.option),
    );
  }
  activeRowController.setRows(visibleRows.value);
  const result =
    index !== -1
      ? activeRowController.activate(index)
      : preferFirst || props.autoOptionFocus
        ? activeRowController.first()
        : activeRowController.clear();
  applyActiveResult(result, true);
}
function scrollActiveOptionIntoView(): void {
  const index = _activeIndex.value;
  if (index < 0 || !(typeof window !== 'undefined')) return;
  if (props.virtualScroll) {
    virtualFirst.value = index;
    _viewport()?.scrollToIndex(index);
    return;
  }
  cancelActiveScroll();
  activeScrollFrameId = requestFrame(() => {
    activeScrollFrameId = null;
    if (!_isOpen.value) return;
    const option =
      host.value!.querySelector<HTMLElement>(`#${_optionId(index)}`) ??
      document.getElementById(_optionId(index));
    option?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  });
}
function syncOverlayWidth(): void {
  if (!(typeof window !== 'undefined')) return;
  const trigger = host.value!.querySelector<HTMLElement>('.neu-autocomplete__input-wrap');
  if (!trigger) return;
  if (typeof trigger.getBoundingClientRect !== 'function') return;
  overlayWidth.value = Math.max(
    0,
    Math.min(trigger.getBoundingClientRect().width, window.innerWidth - viewportMargin * 2),
  );
}
function virtualWindowSize(): number {
  return Math.max(1, props.virtualScrollVisibleItems);
}
function emitLazyRequest(reason: NeuOptionLazyRequest['reason'], first: number): void {
  const request = createNeuOptionLazyRequest(
    normalizeNeuOptionLazyWindow(first, first + virtualWindowSize()),
    filterQuery.value,
    effectiveFilterConfig.value,
    reason,
    lazySequencer.next(),
    props.optionLabel,
  );
  const signature = JSON.stringify({
    first: request.first,
    end: request.end,
    filterValue: request.filterValue,
    reason: request.reason,
  });
  if (signature === lastLazySignature) return;
  lastLazySignature = signature;
  dispatch('suggestionsRequest', {
    query: _query.value,
    source: reason === 'filter' ? 'input' : 'programmatic',
    requestId: request.requestId,
    queryRevision: request.requestId,
    range: {
      render: { start: request.first, end: request.end },
      visible: { start: request.first, end: request.end },
    },
    reason: reason === 'scroll' ? 'viewport' : reason === 'filter' ? 'query' : 'initial',
  });
}
function findOptionForValue(value: V): T | undefined {
  return allOptions.value.find((option) => neuOptionValuesEqual(optionValueOf(option), value));
}
function findListElement(): HTMLElement | null {
  return (
    host.value!.querySelector<HTMLElement>('.neu-autocomplete__list') ??
    document.getElementById(listId.value)
  );
}
function isInsidePanel(node: Node): boolean {
  return node instanceof Element && !!node.closest('.neu-autocomplete__panel');
}
let valueSynced = false;
let previousValue = model.value;
watch(
  [model, allOptions],
  ([current, options]) => {
    const changed = !valueSynced || !Object.is(previousValue, current);
    valueSynced = true;
    previousValue = current;
    if (suppressNextExternalValueSync) {
      suppressNextExternalValueSync = false;
      return;
    }
    if (current === null && !changed) return;
    const selected =
      current === null
        ? undefined
        : options.find((candidate) => props.compareWith(optionValueOf(candidate), current as V));
    const label = selected ? optionLabelOf(selected) : current === null ? '' : String(current);
    _query.value = label;
    filterQuery.value = label;
    matchedOption.value = selected ?? null;
    customTextValue.value = !selected && current !== null && props.mode === 'free-text' ? label : null;
  },
  { immediate: true },
);
watchPostEffect(() => {
  const input = inputEl.value;
  if (input && input.value !== _query.value) input.value = _query.value;
});
watch(
  visibleRows,
  (rows) => {
    applyActiveResult(activeRowController.setRows(rows), true);
    const current = matchedOption.value;
    if (current !== null)
      matchedOption.value = allOptions.value.find((option) => optionsEqual(option, current)) ?? null;
    else if (model.value !== null && customTextValue.value === null) {
      const replacement = findOptionForValue(model.value as V);
      if (replacement) matchedOption.value = replacement;
    }
  },
  { immediate: true },
);
watch([sourceOptions, sourceGroups], () => {
  if (requestPending.value && consumerOwnedSuggestions.value) {
    requestPending.value = false;
    open(null, 'completion');
    applyInitialFocus(props.autoHighlight);
  }
});
watch(isDisabledFinal, (disabled) => {
  if (disabled) close(null, 'programmatic');
});
watch(_isOpen, (active) => {
  if (active) paneId.value ||= nextNeuId(app, 'cdk-overlay-');
});
watch(overlayWidth, () => nextTick(() => panel.value?.position()));
onMounted(() => {
  document.addEventListener('mousedown', onDocClick);
  window.addEventListener('resize', onWindowResize);
});
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocClick);
  window.removeEventListener('resize', onWindowResize);
  dispose();
});
defineExpose({
  displayText,
  matchedOption,
  customTextValue,
  overlayWidth,
  panelAbove,
  virtualFirst,
  viewportMargin,
  isDisabledFinal,
  effectiveMinQueryLength,
  consumerOwnedSuggestions,
  sourceOptions,
  sourceGroups,
  effectiveGroupConfig,
  allOptions,
  effectiveFilterConfig,
  normalizedRows,
  visibleRows,
  visibleOptionCount,
  renderedRows,
  logicalOptionCount,
  activeDescendantId,
  fallbackId,
  ownerId,
  inputElementId,
  listId,
  hasError,
  describedBy,
  resultsAnnouncement,
  effectiveVirtualScrollItemSize,
  virtualViewportHeight,
  virtualTopHeight,
  virtualBottomHeight,
  trackByOption,
  openAll,
  selectOption,
  clear,
  open,
  close,
  focus,
  reset,
});
</script>
<template>
  <neu-autocomplete
    ref="host"
    class="neu-autocomplete"
    :class="{
      'neu-autocomplete--open': _isOpen,
      'neu-autocomplete--disabled': isDisabledFinal,
      'neu-autocomplete--readonly': readonly,
      'neu-autocomplete--floating': floatingLabel,
      'neu-autocomplete--focused': _focused,
      'neu-autocomplete--has-value': !!_query,
      'neu-autocomplete--sm': size === 'sm',
      'neu-autocomplete--lg': size === 'lg',
      'neu-autocomplete--solid': variant === 'solid',
      'neu-autocomplete--fluid': fluid,
    }"
    :style="{ '--neu-autocomplete-option-height': effectiveVirtualScrollItemSize + 'px' }"
    ><template v-if="!floatingLabel && label"
      ><label class="neu-autocomplete__label" :for="inputElementId">{{ label }}</label></template
    ><div
      cdkoverlayorigin=""
      class="neu-autocomplete__input-wrap"
      :class="{
        'neu-autocomplete__input-wrap--focused': _focused,
        'neu-autocomplete__input-wrap--has-value': !!_query,
      }"
      ref="origin"
      ><input
        class="neu-autocomplete__input"
        role="combobox"
        aria-autocomplete="list"
        aria-haspopup="listbox"
        :id="inputElementId"
        :name="name || ''"
        :type="type"
        :autocomplete="autocomplete"
        :autofocus="autofocus"
        :tabIndex="tabindex"
        :required="required"
        :readOnly="readonly"
        :disabled="isDisabledFinal"
        :placeholder="floatingLabel ? ' ' : placeholder || undefined"
        :size="inputSize ?? undefined"
        :minlength="minLength"
        :maxlength="maxLength"
        :aria-label="ariaLabel || (!ariaLabelledBy ? label || placeholder : undefined)"
        :aria-labelledby="ariaLabelledBy ?? undefined"
        :aria-describedby="describedBy ?? undefined"
        :aria-expanded="_isOpen"
        :aria-controls="_isOpen ? listId : undefined"
        :aria-activedescendant="activeDescendantId ?? undefined"
        :aria-invalid="hasError ? 'true' : undefined"
        :aria-required="required ? 'true' : undefined"
        :aria-readonly="readonly ? 'true' : undefined"
        :aria-busy="loading ? 'true' : undefined"
        v-live-value="_query"
        @select="$event.stopPropagation()"
        @compositionstart="onCompositionStart()"
        @compositionend="onCompositionEnd($event)"
        @input="onInput($event)"
        @focus="_onFocus($event)"
        @blur="_onBlur($event)"
        @keydown="onKeyDown($event)"
        @keyup="dispatch('keyUp', $event)"
        ref="inputEl" /><template v-if="floatingLabel && label"
        ><label class="neu-autocomplete__floating-label" :for="inputElementId">{{
          label
        }}</label></template
      ><template v-if="loading"
        ><span class="neu-autocomplete__loading-icon" aria-hidden="true"
          ><template v-if="$slots.loadingIcon"><slot name="loadingIcon" /></template
          ><template v-else><span class="neu-autocomplete__spinner" /></template></span></template
      ><template v-if="_query && clearable && !isDisabledFinal && !readonly && !loading"
        ><button
          type="button"
          class="neu-autocomplete__clear"
          tabindex="-1"
          :aria-label="clearAriaLabel"
          @mousedown="$event.preventDefault()"
          @click="clear($event, 'button')"
          ><template v-if="$slots.clearIcon"
            ><slot name="clearIcon" v-bind="iconTemplateContext(true)" /></template
          ><template v-else>{{ ' × ' }}</template></button
        ></template
      ><template v-if="dropdown"
        ><button
          type="button"
          class="neu-autocomplete__dropdown"
          tabindex="-1"
          :aria-label="dropdownAriaLabel"
          :disabled="isDisabledFinal || loading"
          @mousedown="$event.preventDefault()"
          @click="handleDropdownClick($event)"
          ><template v-if="$slots.dropdownIcon"
            ><slot name="dropdownIcon" v-bind="iconTemplateContext(_isOpen)" /></template
          ><template v-else
            ><svg
              class="neu-autocomplete__chevron"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <polyline points="6 9 12 15 18 9" /></svg></template></button></template></div
    ><div class="neu-autocomplete__sr-status" aria-live="polite" aria-atomic="true"
      >{{ ' ' }}{{ resultsAnnouncement }}{{ ' ' }}</div
    ><ConnectedPanel
      ref="panel"
      v-if="_isOpen && origin"
      :origin="origin"
      :margin="viewportMargin"
      :gap="4"
      align="start"
      :backdrop="false"
      :pane-id="paneId"
      @placed="panelAbove = $event"
      ><div
        class="neu-autocomplete__panel"
        :class="{ 'neu-autocomplete__panel--above': panelAbove }"
        :style="{ width: overlayWidth == null ? undefined : overlayWidth + 'px' }"
        ><template v-if="$slots.header"
          ><div class="neu-autocomplete__header"><slot name="header" /></div></template
        ><div
          class="neu-autocomplete__list"
          role="listbox"
          :id="listId"
          :aria-label="listAriaLabel"
          :aria-labelledby="ariaLabelledBy ?? undefined"
          :aria-busy="loading ? 'true' : undefined"
          :class="{ 'neu-autocomplete__list--virtual': virtualScroll }"
          :style="{
            'max-height': scrollHeight,
            height: virtualScroll ? virtualViewportHeight : undefined,
          }"
          @scroll="onPanelScroll($event)"
          ><template v-if="virtualTopHeight > 0"
            ><div
              class="neu-autocomplete__spacer"
              aria-hidden="true"
              :style="{
                height: virtualTopHeight == null ? undefined : virtualTopHeight + 'px',
              }" /></template
          ><template v-for="entry in renderedRows" :key="trackRow(entry.row)"
            ><template v-if="entry.row.kind === 'group'"
              ><div
                class="neu-autocomplete__group"
                role="presentation"
                :id="rowId(entry.row)"
                :class="{ 'neu-autocomplete__group--disabled': entry.row.disabled }"
                ><template v-if="$slots.group"
                  ><slot name="group" v-bind="groupTemplateContext(entry.row)" /></template
                ><template v-else>{{ ' ' }}{{ entry.row.label }}{{ ' ' }}</template></div
              ></template
            ><template v-else-if="entry.row.kind === 'loading'"
              ><div class="neu-autocomplete__loader" role="presentation" :id="rowId(entry.row)"
                ><template v-if="$slots.loader"
                  ><slot
                    name="loader"
                    v-bind="loaderTemplateContext(entry.row.logicalIndex)" /></template
                ><template v-else>{{ ' ' }}{{ loadingLabel }}{{ ' ' }}</template></div
              ></template
            ><template v-else
              ><div
                class="neu-autocomplete__option"
                role="option"
                :id="rowId(entry.row)"
                :aria-selected="isOptionSelected(entry.row.option)"
                :aria-disabled="entry.row.disabled ? 'true' : undefined"
                :aria-posinset="entry.row.logicalIndex + 1"
                :aria-setsize="logicalOptionCount"
                :data-logical-index="entry.row.logicalIndex"
                :class="{
                  'neu-autocomplete__option--active': _activeIndex === entry.rowIndex,
                  'neu-autocomplete__option--selected': isOptionSelected(entry.row.option),
                  'neu-autocomplete__option--disabled': entry.row.disabled,
                }"
                @mousedown="onOptionPointerDown($event, entry.row, entry.rowIndex)"
                @mouseenter="onOptionMouseEnter($event, entry.rowIndex)"
                ><template v-if="$slots.item"
                  ><slot name="item" v-bind="itemTemplateContext(entry.row, entry.rowIndex)" /></template
                ><template v-else>{{ ' ' }}{{ optionLabelOf(entry.row.option) }}{{ ' ' }}</template></div
              ></template
            ></template
          ><template v-if="virtualBottomHeight > 0"
            ><div
              class="neu-autocomplete__spacer"
              aria-hidden="true"
              :style="{
                height: virtualBottomHeight == null ? undefined : virtualBottomHeight + 'px',
              }" /></template></div
        ><template v-if="!loading && visibleOptionCount === 0 && showEmptyMessage"
          ><div class="neu-autocomplete__empty" role="status"
            ><template v-if="$slots.empty"><slot name="empty" /></template
            ><template v-else>{{ ' ' }}{{ emptyLabel }}{{ ' ' }}</template></div
          ></template
        ><template v-if="$slots.footer"
          ><div class="neu-autocomplete__footer"
            ><slot name="footer" /></div></template></div></ConnectedPanel
    ><template v-if="hasError"
      ><p class="neu-autocomplete__error" role="alert" :id="inputElementId + '-error'"
        >{{ ' ' }}{{ errorMessage }}{{ ' ' }}</p
      ></template
    ><template v-else-if="hint"
      ><p class="neu-autocomplete__hint" :id="inputElementId + '-hint'">{{ hint }}</p></template
    ></neu-autocomplete
  >
</template>
<style lang="scss" src="./neu-autocomplete.component.scss"></style>
