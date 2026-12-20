<script setup lang="ts" generic="T extends object, K extends NeuTableKey, F extends string">
import { Comment, defineAsyncComponent, h, isVNode, type SetupContext } from 'vue';
import { useCellEditor } from './internal/editing/useCellEditor';
import type {
  NeuTableEditState,
  NeuTableEditingOptions,
  NeuTableEditChange,
  NeuTableEditCommit,
  NeuTableEditCancel,
} from './public/neu-table.types';
import { computed, shallowRef, ref, onMounted, watch } from 'vue';
import type {
  NeuTableColumn,
  NeuTableKey,
  NeuTableQuery,
  NeuTableFilterOptions,
  NeuTableSortOptions,
  NeuTableSelectionOptions,
  NeuTableSelection,
  NeuTableSelectionChange,
  NeuTableRowOptions,
  NeuTableLabels,
  NeuTableDataMode,
  NeuTableMetadata,
  NeuTableDataRequest,
} from './public/neu-table.types';
import { runNeuTableClientPipeline } from './internal/client-pipeline/neu-table-client-pipeline';
import { neuTableIdentityToken } from './internal/identity/neu-table-row-identity';
import {
  classifyNeuTableRemoteCorrelation,
  createNeuTableRemoteCoordinatorState,
  transitionNeuTableRemoteCoordinator,
} from './internal/remote/neu-table-remote-coordinator';
import {
  areNeuTableQuerySlicesEqual,
  proposeNeuTableSort,
  nextNeuTableSortDirection,
} from './internal/query-ui/neu-table-query-transitions';
import { tableRendererMessage } from './internal/semantics/neu-table-renderer-labels';
import {
  presentNeuTableBasicValue,
  readNeuTableColumnValue,
} from './internal/semantics/neu-table-basic-projections';
import {
  createNeuTableSelectionScope,
  projectNeuTableSelection,
  isNeuTableRowDisabled,
  proposeNeuTableRowSelection,
  selectionRowsFromData,
} from './internal/selection/neu-table-selection';

const props = withDefaults(
  defineProps<{
    virtualizationOptions?: NeuTableVirtualizationOptions;
    grouping?: NeuTableGroupingState<F> | null;
    groupingOptions?: NeuTableGroupingOptions<T, F>;
    interactionOptions?: NeuTableInteractionOptions;
    columnOptions?: NeuTableColumnOptions;
    layout?: NeuTableLayoutState;
    paginationOptions?: NeuTablePaginationOptions;
    appearance?: NeuTableAppearance;
    rowTrackBy?: NeuRowTrackBy<T>;
    expansionOptions?: NeuTableExpansionOptions<T>;
    expandedKeys?: readonly K[];
    editState?: NeuTableEditState<K>;
    editingOptions?: NeuTableEditingOptions<T, K, F>;
    dataMode?: NeuTableDataMode;
    metadata?: NeuTableMetadata;
    data?: readonly T[];
    columns?: readonly NeuTableColumn<T, F>[];
    rowKey: (row: T) => K;
    query?: NeuTableQuery<F>;
    sortOptions?: NeuTableSortOptions;
    filterOptions?: NeuTableFilterOptions<T, F>;
    rowOptions?: NeuTableRowOptions<T, K>;
    selection?: NeuTableSelection<K, F>;
    selectionOptions?: NeuTableSelectionOptions<T>;
    labels?: NeuTableLabels;
  }>(),
  {
    virtualizationOptions: () => ({ enabled: false }) as const,
    interactionOptions: () =>
      ({ navigation: 'native', wrapFocus: false, announceChanges: false }) as const,
    grouping: null,
    groupingOptions: () => ({ mode: 'subheader', scope: 'loaded' }) as const,
    columnOptions: () => ({}),
    layout: () => ({ order: [], hidden: [], widths: {}, pinnedStart: [], pinnedEnd: [] }),
    paginationOptions: () =>
      ({
        enabled: false,
        pageSizeOptions: [],
        position: 'bottom',
        report: 'none',
        showPageJump: false,
      }) as const,
    appearance: () =>
      ({
        density: 'normal',
        borders: 'rows',
        striped: false,
        stickyHeader: false,
        responsive: 'contained-scroll',
      }) as const,
    expansionOptions: () => ({ enabled: false, toggleOnRowClick: false }),
    expandedKeys: () => [],
    editState: () => ({ kind: 'none' }) as const,
    editingOptions: () => ({ mode: 'none' }) as const,
    dataMode: 'client',
    metadata: () => ({
      totalItems: null,
      loading: false,
      error: null,
      queryRevision: 0,
      appliedRequestId: null,
    }),
    data: () => [],
    columns: () => [],
    query: () => ({ page: 0, pageSize: 25, search: '', sort: [], filters: null }),
    selection: () => ({ kind: 'keys', keys: [] }) as const,
    selectionOptions: () => ({ mode: 'none' }) as const,
    rowOptions: () => ({ reorderable: false }),
    sortOptions: () =>
      ({ mode: 'single', removable: true, defaultDirection: 'asc', resetPageOnChange: true }) as const,
    filterOptions: () =>
      ({ surfaces: [], globalFields: [], predicates: {}, debounceMs: 0, commit: 'immediate' }) as const,
    labels: () => ({
      ariaLabel: 'Data table',
      empty: 'No data',
      loading: 'Loading',
      error: 'Unable to load data',
      retry: 'Retry',
      selection: 'Selection',
      pagination: 'Pagination',
    }),
  },
);
const emit = defineEmits<{
  rangeChange: [NeuTableRangeChange];
  layoutChange: [NeuTableLayoutChange];
  groupingChange: [NeuTableGroupingChange<F>];
  exportRequest: [NeuTableExportRequest<F>];
  pasteResult: [NeuTablePasteResult<T, K, F>];
  featureError: [NeuTableFeatureError];
  expandedKeysChange: [NeuTableExpandedKeysChange<K>];
  rowAction: [NeuTableRowAction<T, K>];
  rowReorder: [NeuTableRowMove<K>];
  editStateChange: [NeuTableEditChange<K>];
  editCommit: [NeuTableEditCommit<T, K, F>];
  editCancel: [NeuTableEditCancel<T, K>];
  selectionChange: [NeuTableSelectionChange<T, K, F>];
  dataRequest: [NeuTableDataRequest<F>];
  queryChange: [NeuTableQuery<F>];
}>();
import { useColumnFilters } from './internal/query-ui/useColumnFilters';
import { nextTick } from 'vue';
import {
  normalizeNeuTableColumns,
  projectNeuTableLayout,
  proposeNeuTableMove,
  proposeNeuTableVisibility,
  proposeNeuTablePin,
  proposeNeuTableReorder,
  normalizeNeuTableResize,
  proposeNeuTableResize,
} from './internal/layout/neu-table-layout';
import { resolveNeuTableColumnWidth } from './internal/semantics/neu-table-basic-projections';
import type {
  NeuTableLayoutChange,
  NeuTableLayoutState,
  NeuTableColumnOptions,
} from './public/neu-table.types';
const allColumns = computed(() => normalizeNeuTableColumns(props.columns, false));
const layoutProjection = computed(() => projectNeuTableLayout(allColumns.value, props.layout));
const visibleColumns = computed(() => layoutProjection.value.columns);
const resizePreview = shallowRef<{ id: string; width: string } | null>(null);
function width(column: NeuTableColumn<T, F>) {
  return resizePreview.value?.id === column.id
    ? resizePreview.value.width
    : resolveNeuTableColumnWidth(column, props.layout);
}
const pinned = (id: string) => layoutProjection.value.pinById.get(id) ?? null;
function columnAttributes(column: NeuTableColumn<T, F>, header = false) {
  const pin = pinned(column.id);
  const styles: Record<string, string> = {};
  if (pin) {
    const columns = visibleColumns.value,
      i = columns.indexOf(column);
    const sizes = (pin === 'start' ? columns.slice(0, i) : columns.slice(i + 1))
      .filter((c) => pinned(c.id) === pin)
      .map((c) => width(c) ?? c.minWidth ?? '0px');
    styles['inset-inline-' + pin] = sizes.length ? 'calc(' + sizes.join(' + ') + ')' : '0px';
  }
  if (column.align) styles.textAlign = column.align;
  if (header) {
    const w = width(column);
    if (w) styles.inlineSize = w;
    if (column.minWidth) styles.minInlineSize = column.minWidth;
    if (column.maxWidth) styles.maxInlineSize = column.maxWidth;
  }
  return { 'data-column-pin': pin, ...(Object.keys(styles).length ? { style: styles } : {}) };
}
const proposeLayout = (change: NeuTableLayoutChange | null) => {
  if (change) emit('layoutChange', change);
};
function columnControls(column: NeuTableColumn<T, F>) {
  const id = column.id;
  return {
    options: props.columnOptions,
    move: (delta: 1 | -1) => {
      proposeLayout(proposeNeuTableMove(allColumns.value, props.layout, id, delta));
      nextTick(() =>
        [...(host.value?.querySelectorAll<HTMLElement>('[data-layout-focus]') ?? [])]
          .find((el) => el.dataset.layoutFocus === 'move:' + id + ':' + delta)
          ?.focus(),
      );
    },
    pin: () =>
      proposeLayout(
        proposeNeuTablePin(
          props.layout,
          id,
          pinned(id) === null ? 'start' : pinned(id) === 'start' ? 'end' : null,
        ),
      ),
    hide: () => proposeLayout(proposeNeuTableVisibility(props.layout, id, false)),
    preview: (size: number) => {
      const w = normalizeNeuTableResize(column, size);
      if (w !== null) resizePreview.value = { id, width: w };
    },
    finish: (commit: boolean) => {
      const current = resizePreview.value;
      if (current?.id !== id) return;
      resizePreview.value = null;
      if (commit) proposeLayout(proposeNeuTableResize(props.layout, column, parseFloat(current.width)));
    },
    resize: (size: number) => proposeLayout(proposeNeuTableResize(props.layout, column, size)),
  };
}
let dragColumn: string | null = null;
function dropColumn(id: string) {
  const source = dragColumn;
  dragColumn = null;
  if (source !== null) proposeLayout(proposeNeuTableReorder(allColumns.value, props.layout, source, id));
}
import { proposeNeuTableFilters } from './internal/query-ui/neu-table-query-transitions';
const AdvancedFilter = defineAsyncComponent(() =>
  import('./internal/query-ui/AdvancedFilter.vue').then((m) => m.default),
);
const builderOpen = ref(false);
const builderButton = ref<HTMLButtonElement>();
const hasBuilder = computed(
  () => props.filterOptions.surfaces.includes('builder') && allColumns.value.some((c) => !!c.filter),
);
function closeBuilder() {
  builderOpen.value = false;
  nextTick(() => builderButton.value?.focus());
}
function applyFilters(filters: NonNullable<NeuTableQuery<F>['filters']>) {
  const next = proposeNeuTableFilters({
    query: props.query,
    filters,
    sortOptions: props.sortOptions,
    filterOptions: props.filterOptions,
  });
  if (next) emit('queryChange', next);
}
const columnFilters = useColumnFilters<T, F>(props, (query) => emit('queryChange', query));
const browserActive = ref(false);
const retryToken = ref(0);
const coordinator = shallowRef(createNeuTableRemoteCoordinatorState<F>());
onMounted(() => (browserActive.value = true));
const correlation = computed(() =>
  classifyNeuTableRemoteCorrelation(coordinator.value, props.metadata, virtual.request.value),
);
const stale: import('vue').ComputedRef<boolean> = computed(
  () => props.dataMode === 'remote' && correlation.value.startsWith('stale-'),
);
const staleQuery = computed(() => stale.value && correlation.value !== 'stale-range');
const presentedData = computed(() => (stale.value ? [] : props.data));
const state = computed(() =>
  !staleQuery.value && props.metadata.loading
    ? 'loading'
    : !staleQuery.value && props.metadata.error !== null
      ? 'error'
      : rows.value.length === 0
        ? 'empty'
        : null,
);
const ActiveEditor = defineAsyncComponent(() =>
  import('./internal/editing/ActiveEditor.vue').then((module) => module.default),
);
const host = ref<HTMLElement>();

const pipeline = computed(() =>
  runNeuTableClientPipeline({
    data: presentedData.value,
    columns: allColumns.value,
    rowKey: props.rowKey,
    query: props.query,
    dataMode: props.dataMode,
    rowOptions: props.rowOptions,
    sortOptions: props.sortOptions,
    filterOptions: props.filterOptions,
    paginationOptions: props.virtualizationOptions.enabled
      ? { ...props.paginationOptions, enabled: false }
      : props.paginationOptions,
  }),
);
import type {
  NeuTableAppearance,
  NeuTableExpansionOptions,
  NeuTableExpandedKeysChange,
  NeuRowTrackBy,
  NeuTableRowAction,
  NeuTableRowMove,
} from './public/neu-table.types';
import { projectNeuTableRows } from './internal/identity/neu-table-row-identity';
import { vChecked } from '../internal/native-state';
import { proposeNeuTableToggleAll } from './internal/selection/neu-table-selection';
import TableCheckbox from './internal/query-ui/TableCheckbox.vue';
import { useTableViewport } from './internal/virtualization/useTableViewport';
import type { NeuTableRangeChange, NeuTableVirtualizationOptions } from './public/neu-table.types';
const virtual = useTableViewport<T, K, F>(props, pipeline, host, (change) =>
  emit('rangeChange', change),
);
const { viewport, spacers, scrollTo } = virtual;
const virtualSize = computed(() => virtual.projection.value?.itemSize);
const expansionActive = computed(
  () => props.expansionOptions.enabled && !props.virtualizationOptions.enabled,
);
function focusCell(target: { key: K; columnId: string }) {
  return (
    visibleColumns.value.some((c) => c.id === target.columnId) &&
    virtual.focus(target.key, target.columnId)
  );
}
watch(
  () => ({
    browserActive: browserActive.value,
    dataMode: props.dataMode,
    metadata: props.metadata,
    query: props.query,
    retryToken: retryToken.value,
    virtualizationEnabled: props.virtualizationOptions.enabled,
    requiredRange: virtual.request.value,
  }),
  (input) => {
    const result = transitionNeuTableRemoteCoordinator(coordinator.value, input, (left, right) =>
      areNeuTableQuerySlicesEqual(left, right, props.sortOptions, props.filterOptions.equals),
    );
    coordinator.value = result.state;
    if (result.request) emit('dataRequest', result.request);
  },
  { immediate: true },
);

const { editor, editorFor, activate, cancel, commit } = useCellEditor(
  props,
  presentedData,
  host,
  emit,
  focusCell,
);
const rows = computed(() => {
  let normalIndex = virtual.windowRows.value.start;
  return projectNeuTableRows(
    [
      ...pipeline.value.partition.start,
      ...virtual.windowRows.value.rows,
      ...pipeline.value.partition.end,
    ],
    props.rowKey,
    props.rowTrackBy,
    props.rowOptions.pin,
    false,
  ).map((r) => (r.pin === null ? { ...r, index: normalIndex++ } : r));
});
const loadedRows = computed(() => selectionRowsFromData(presentedData.value, props.rowKey));
const headerRows = computed(() =>
  props.selectionOptions.mode === 'multiple' && props.selectionOptions.toggleAllScope === 'loaded'
    ? loadedRows.value
    : rows.value,
);
const indicator = computed(() =>
  props.selectionOptions.mode === 'none' ? 'none' : props.selectionOptions.indicator,
);
import { useSlots } from 'vue';
const slots = useSlots();
const hasFooters = () => Object.keys(slots).some((k) => k.startsWith('footer-'));
const rowEditColumn = computed(() =>
  props.editingOptions.mode === 'row'
    ? visibleColumns.value.find((c) => c.edit !== undefined)
    : undefined,
);
function cellContext(row: T, key: K, index: number, column: NeuTableColumn<T, F>) {
  return {
    row,
    $implicit: row,
    key,
    index,
    column,
    columnId: column.id,
    selected: projection.value.isSelected(key),
    expanded: expanded(key),
    disabled: isNeuTableRowDisabled(row, props.selectionOptions, props.rowOptions),
    value: readNeuTableColumnValue(row, column),
  };
}
const columnCount = computed(() =>
  Math.max(
    1,
    visibleColumns.value.length +
      Number(!!rowEditColumn.value) +
      Number(indicator.value !== 'none') +
      Number(expansionActive.value),
  ),
);
const expandedTokens = computed(() => new Set(props.expandedKeys.map(neuTableIdentityToken)));
const expanded = (key: K) =>
  expansionActive.value && expandedTokens.value.has(neuTableIdentityToken(key));
const expandable = (row: T) =>
  expansionActive.value && props.expansionOptions.isExpandable?.(row) !== false;
const detailId = (key: K) =>
  'neu-table-detail-' + neuTableIdentityToken(key).replace(/[^a-zA-Z0-9_-]/g, '_');
function expand(row: T, key: K, event?: Event) {
  event?.stopPropagation();
  event?.preventDefault();
  if (!expandable(row)) return;
  const next = expanded(key)
    ? props.expandedKeys.filter((k) => neuTableIdentityToken(k) !== neuTableIdentityToken(key))
    : [...props.expandedKeys, key];
  emit('expandedKeysChange', { next, key, expanded: !expanded(key), source: 'toggle' });
}
function toggleAll(event: Event) {
  event.preventDefault();
  event.stopPropagation();
  const change = proposeNeuTableToggleAll({
    ...context.value,
    rows: headerRows.value,
    loadedRows: loadedRows.value,
    currentScope: createNeuTableSelectionScope(props.query, props.filterOptions),
  });
  if (change) emit('selectionChange', change);
}
function interactive(event: MouseEvent) {
  return event
    .composedPath()
    .some(
      (el) =>
        el instanceof Element &&
        el.matches('a,button,input,select,textarea,[contenteditable="true"],[data-neu-selection-stop]'),
    );
}
function rowAction(
  row: T,
  key: K,
  index: number,
  action: NeuTableRowAction<T, K>['action'],
  event: MouseEvent,
) {
  if (interactive(event)) return;
  if (!isNeuTableRowDisabled(row, props.selectionOptions, props.rowOptions)) {
    if (action === 'context-menu') event.preventDefault();
    emit('rowAction', { row, key, index, action });
  }
  if (action !== 'activate') return;
  if (props.expansionOptions.toggleOnRowClick) expand(row, key);
  if (props.selectionOptions.mode !== 'none' && props.selectionOptions.selectOnRowClick)
    select(row, key, event, 'row');
}
let dragged: { key: K; index: number } | null = null;
function drop(key: K, index: number) {
  const source = dragged;
  dragged = null;
  if (source && source.key !== key && props.rowOptions.reorderable)
    emit('rowReorder', { key: source.key, beforeKey: key, fromIndex: source.index, toIndex: index });
}
const context = computed(() => ({
  selection: props.selection,
  selectionOptions: props.selectionOptions,
  rowOptions: props.rowOptions,
  columns: allColumns.value,
  filterOptions: props.filterOptions,
}));
const projection = computed(() =>
  projectNeuTableSelection({
    ...context.value,
    rows: rows.value,
    headerRows: headerRows.value,
    currentScope: createNeuTableSelectionScope(props.query, props.filterOptions),
  }),
);
const anchor = shallowRef<K | null>(null);
function select(
  row: T,
  key: K,
  event: MouseEvent | KeyboardEvent,
  source: 'keyboard' | 'checkbox' | 'radio' | 'row',
) {
  if (source !== 'row') {
    event.preventDefault();
    event.stopPropagation();
  }
  const input = event.currentTarget;
  if (source === 'radio' && input instanceof HTMLInputElement) {
    // Native cancellation restores the pre-click state after Vue flushes.
    requestAnimationFrame(() => {
      if (input.isConnected) input.checked = projection.value.isSelected(key);
    });
  }
  const result = proposeNeuTableRowSelection({
    ...context.value,
    anchor: anchor.value,
    rangeRows: rows.value,
    loadedRows: loadedRows.value,
    intent: {
      row,
      key,
      source,
      shiftKey: event.shiftKey,
      platformModifier: event.ctrlKey || event.metaKey,
    },
  });
  anchor.value = result.anchor;
  if (result.change) emit('selectionChange', result.change);
}
function sort(field: F, event: MouseEvent) {
  const next = proposeNeuTableSort({
    field,
    query: props.query,
    sortOptions: props.sortOptions,
    additive: event.ctrlKey || event.metaKey || event.shiftKey,
  });
  if (next) emit('queryChange', next);
}
function direction(value?: string | null): 'ascending' | 'descending' | undefined {
  return value === 'asc' ? 'ascending' : value === 'desc' ? 'descending' : undefined;
}
const headers = computed(() =>
  visibleColumns.value.map((column) => {
    const index = pipeline.value.query.sort.findIndex((s) => s.field === column.sort?.field);
    const current = pipeline.value.query.sort[index]?.direction;
    const next = nextNeuTableSortDirection(current, props.sortOptions);
    const messages = props.labels.messages;
    return {
      column,
      priority: index + 1,
      aria: direction(current),
      label: tableRendererMessage(messages, 'sortAction', {
        column: column.header,
        current: tableRendererMessage(messages, direction(current) ?? 'none'),
        next: tableRendererMessage(messages, direction(next) ?? 'none'),
      }),
      path:
        current === 'asc'
          ? 'M12 19V5m-5 5 5-5 5 5'
          : current === 'desc'
            ? 'M12 5v14m-5-5 5 5 5-5'
            : 'M8 19V5m-4 4 4-4 4 4m4-4v14m-4-4 4 4 4-4',
    };
  }),
);
import QueryHost from './internal/query-ui/QueryHost.vue';
import { tableMessage } from './internal/semantics/neu-table-labels';
import {
  createNeuTablePaginationPresentation,
  proposeNeuTablePage,
  proposeNeuTablePageSize,
  proposeNeuTableSearch,
} from './internal/query-ui/neu-table-query-transitions';
import type { NeuTablePaginationOptions, NeuTablePaginatorContext } from './public/neu-table.types';
const paginator = computed<NeuTablePaginatorContext>(() => {
  const info = createNeuTablePaginationPresentation({
    query: props.query,
    total:
      props.dataMode === 'client'
        ? pipeline.value.matchedNormalCount
        : stale.value
          ? null
          : props.metadata.totalItems,
    visibleNormalCount: virtual.windowRows.value.rows.length,
  });
  return {
    ...info,
    pageSizeOptions: [
      ...new Set(props.paginationOptions.pageSizeOptions.filter((v) => Number.isInteger(v) && v > 0)),
    ],
    changePage,
    changePageSize,
  };
});
function changePage(page: number) {
  if (!Number.isFinite(page)) return;
  const count = paginator.value.pageCount;
  const bounded = Math.max(
    0,
    Math.min(Math.floor(page), count === null ? Infinity : Math.max(0, count - 1)),
  );
  const next = proposeNeuTablePage({
    query: props.query,
    page: bounded,
    sortOptions: props.sortOptions,
  });
  if (next) emit('queryChange', next);
}
function changePageSize(pageSize: number) {
  const next = proposeNeuTablePageSize({
    query: props.query,
    pageSize,
    sortOptions: props.sortOptions,
    allowedPageSizes: props.paginationOptions.pageSizeOptions,
  });
  if (next) emit('queryChange', next);
}
function changeSearch(search: string) {
  const next = proposeNeuTableSearch({ query: props.query, search, sortOptions: props.sortOptions });
  if (next) emit('queryChange', next);
}
const report = computed(() => {
  const s = paginator.value;
  const of = tableMessage(props.labels.messages, 'of');
  if (props.paginationOptions.report === 'summary')
    return (
      tableMessage(props.labels.messages, 'page') +
      ' ' +
      s.humanPage +
      (s.total === null ? '' : ' ' + of + ' ' + Math.max(1, s.pageCount ?? 1))
    );
  if (props.paginationOptions.report === 'range')
    return s.rangeStart + '–' + s.rangeEnd + (s.total === null ? '' : ' ' + of + ' ' + s.total);
  return '';
});
function retryData() {
  if (browserActive.value && props.dataMode === 'remote') retryToken.value++;
}
import { onBeforeUnmount } from 'vue';
import type {
  NeuTableExportOutcome,
  NeuTableExportRequest,
  NeuTablePasteResult,
  NeuTableFeatureError,
} from './public/neu-table.types';

let disposed = false;
let pasteGeneration = 0;
onBeforeUnmount(() => {
  disposed = true;
});

// Capture the request and its data before loading the optional serializer.
async function exportData(request: NeuTableExportRequest<F>): Promise<NeuTableExportOutcome> {
  const options = {
    request,
    dataMode: props.dataMode,
    data: presentedData.value,
    metadata: props.metadata,
    queryMatchesApplied: areNeuTableQuerySlicesEqual(
      request.query,
      props.query,
      props.sortOptions,
      props.filterOptions.equals,
    ),
    columns: visibleColumns.value,
    selection: props.selection,
    rowKey: props.rowKey,
    rowOptions: props.rowOptions,
    sortOptions: props.sortOptions,
    filterOptions: props.filterOptions,
    paginationOptions: props.paginationOptions,
    virtualizationOptions: props.virtualizationOptions,
  };
  try {
    const { executeNeuTableExport, loadNeuTableExportSerializer } =
      await import('./internal/export/neu-table-export-projection');
    return await executeNeuTableExport(
      options,
      (format) => loadNeuTableExportSerializer(format),
      () => {
        if (!disposed) emit('exportRequest', request);
      },
    );
  } catch (cause) {
    if (!disposed) emit('featureError', { feature: 'export', cause, recoverable: true });
    throw cause;
  }
}

async function pasteCells(key: K, columnId: string, event: ClipboardEvent) {
  const options = props.editingOptions;
  if (
    options.mode === 'none' ||
    !options.paste ||
    event.defaultPrevented ||
    event.target !== event.currentTarget ||
    editor.value
  )
    return;
  const text = event.clipboardData?.getData('text/plain');
  if (!text) return;
  event.preventDefault();
  const snapshot = rows.value,
    columns = visibleColumns.value,
    generation = ++pasteGeneration;
  if (props.grouping?.by.length) {
    emit('pasteResult', { ok: false, reason: 'range' });
    return;
  }
  const current = () => !disposed && generation === pasteGeneration;
  try {
    const { prepareTablePaste } = await import('./internal/editing/neu-table-paste');
    if (!current()) return;
    const result = await prepareTablePaste(snapshot, columns, key, columnId, text, options.validate);
    if (!current()) return;
    if (
      snapshot !== rows.value ||
      columns !== visibleColumns.value ||
      options !== props.editingOptions ||
      props.grouping?.by.length ||
      editor.value
    ) {
      emit('pasteResult', { ok: false, reason: 'stale' });
    } else emit('pasteResult', result);
  } catch (cause) {
    if (current()) emit('featureError', { feature: 'editing', cause, recoverable: true });
  }
}
import type {
  NeuTableGroupingOptions,
  NeuTableGroupingChange,
  NeuTableGroupingState,
  NeuTableInteractionOptions,
} from './public/neu-table.types';
import {
  projectNeuTableGrouping,
  proposeNeuTableGroupToggle,
  type NeuTableGroupNode,
} from './internal/grouping/neu-table-grouping';
import type { NeuTableRenderRow } from './internal/identity/neu-table-row-identity';
const groupingEnabled = computed(
  () => !props.virtualizationOptions.enabled && !!props.grouping?.by.length,
);
const presentation = computed(() => {
  const normal = rows.value.filter((r) => r.pin === null);
  const domain = groupingEnabled.value
    ? projectNeuTableRows(
        pipeline.value.sorted,
        props.rowKey,
        props.rowTrackBy,
        props.rowOptions.pin,
        false,
      ).filter((r) => r.pin === null)
    : normal;
  const groups = projectNeuTableGrouping({
    rows: normal,
    domainRows: domain,
    grouping: groupingEnabled.value ? props.grouping : null,
    options: props.groupingOptions,
    columns: allColumns.value,
  });
  const pinnedRows = (pin: 'start' | 'end') =>
    rows.value
      .filter((r) => r.pin === pin)
      .map((row) => ({
        kind: 'row' as const,
        row,
        track: row.track,
        rowspan: new Map<string, number>(),
      }));
  const spacer = (edge: 'before' | 'after') =>
    spacers.value[edge] > 0
      ? [{ kind: 'spacer' as const, size: spacers.value[edge], track: Symbol(edge) }]
      : [];
  return [
    ...pinnedRows('start'),
    ...spacer('before'),
    ...groups,
    ...spacer('after'),
    ...pinnedRows('end'),
  ];
});
const navigationRows = computed(() =>
  presentation.value.flatMap((n) => (n.kind === 'row' ? [n.row] : [])),
);
const focusedRow = shallowRef<K | null>(null),
  focusedColumn = ref<string | null>(null);
function rememberFocus(key: K, column?: string) {
  focusedRow.value = key;
  focusedColumn.value = column ?? null;
}
function tabIndex(key: K, column?: string, span?: ReadonlyMap<string, number>) {
  const items = navigationRows.value;
  const selected = items.some((i) => i.key === focusedRow.value) ? focusedRow.value : items[0]?.key;
  const columns = span ? rowColumns(span) : visibleColumns.value;
  const id = columns.some((c) => c.id === focusedColumn.value) ? focusedColumn.value : columns[0]?.id;
  return key === selected && (column === undefined || column === id) ? 0 : -1;
}
function rowColumns(span: ReadonlyMap<string, number>) {
  return props.groupingOptions.mode !== 'rowspan' || !groupingEnabled.value
    ? visibleColumns.value
    : visibleColumns.value.filter(
        (c) => c.field === undefined || !props.grouping?.by.includes(c.field) || span.has(c.field),
      );
}
function aggregateLabel(node: NeuTableGroupNode<T>) {
  return node.aggregates
    .map((a) => a.field + ': ' + (a.error === null ? String(a.value ?? '') : 'unavailable'))
    .join(', ');
}
// A projected header normally provides the native button name. Keep the
// default label for empty slots and decorative icons, including during SSR.
function hasGroupContent(child: unknown): boolean {
  if (Array.isArray(child)) return child.some(hasGroupContent);
  if (typeof child === 'string') return child.trim().length > 0;
  if (typeof child === 'number') return true;
  if (!isVNode(child) || child.type === Comment) return false;
  const attrs = child.props;
  if (String(attrs?.['aria-hidden']) === 'true' || attrs?.hidden === '' || attrs?.hidden) return false;
  if (attrs?.['aria-label'] || attrs?.['aria-labelledby'] || attrs?.alt) return true;
  // Let nested components expose their own rendered text to the browser.
  if (typeof child.type === 'object' || typeof child.type === 'function') return true;
  return hasGroupContent(child.children);
}
function GroupDisclosure(
  { node }: { node: NeuTableGroupNode<T> },
  { slots: projected }: SetupContext,
) {
  const header = projected.default?.();
  const toggle = groupToggle(node);
  return h(
    QueryHost,
    { toggle: hasGroupContent(header) ? { ...toggle, label: undefined } : toggle },
    header ? { default: () => header } : undefined,
  );
}
function groupToggle(node: NeuTableGroupNode<T>) {
  const label = ('Group ' + String(node.context.value ?? '')).trim();
  return {
    expanded: node.context.expanded,
    label,
    content: label,
    activate: (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      const next = proposeNeuTableGroupToggle(props.grouping, node.id);
      if (next) emit('groupingChange', next);
    },
  };
}
const announcement = computed(() =>
  tableRendererMessage(props.labels.messages, 'stateAnnouncement', {
    count: pipeline.value.matchedNormalCount,
    page: paginator.value.humanPage,
    selected: rows.value.filter((r) => projection.value.isSelected(r.key)).length,
    sort:
      pipeline.value.query.sort
        .map(
          (s) =>
            s.field +
            ' ' +
            tableRendererMessage(
              props.labels.messages,
              s.direction === 'asc' ? 'ascending' : 'descending',
            ),
        )
        .join(', ') || tableRendererMessage(props.labels.messages, 'none'),
  }),
);
watch(
  () => JSON.stringify([props.grouping?.by, props.grouping?.expandedGroupIds]),
  () => cancel('consumer'),
);
watch(visibleColumns, (columns) => {
  if (
    editor.value &&
    [...editor.value.draft.value.keys()].some((id) => !columns.some((c) => c.id === id))
  )
    cancel('consumer');
});
const navigate = (event: KeyboardEvent): void => {
  const mode = props.interactionOptions.navigation;
  if (mode === 'native' || event.target !== event.currentTarget || event.altKey || event.metaKey) return;
  const current = event.currentTarget as HTMLElement;
  const table = current.closest('table');
  if (table === null) return;
  const rows = [...table.querySelectorAll<HTMLElement>('tbody tr[data-row-key]')].filter(
    (row) => row.closest('table') === table,
  );
  const row = current.closest<HTMLElement>('tr[data-row-key]');
  if (row === null) return;
  const cells = (item: HTMLElement) => [
    ...item.querySelectorAll<HTMLElement>(':scope > td[data-column-id]'),
  ];
  let rowIndex = rows.indexOf(row);
  let columnIndex = mode === 'cells' ? cells(row).indexOf(current) : 0;
  const rtl = getComputedStyle(table).direction === 'rtl';
  switch (event.key) {
    case 'ArrowDown':
      rowIndex++;
      break;
    case 'ArrowUp':
      rowIndex--;
      break;
    case 'ArrowRight':
      if (mode !== 'cells') return;
      columnIndex += rtl ? -1 : 1;
      break;
    case 'ArrowLeft':
      if (mode !== 'cells') return;
      columnIndex += rtl ? 1 : -1;
      break;
    case 'Home':
      if (mode === 'rows' || event.ctrlKey) rowIndex = 0;
      columnIndex = 0;
      break;
    case 'End':
      if (mode === 'rows' || event.ctrlKey) rowIndex = rows.length - 1;
      columnIndex = Infinity;
      break;
    default:
      return;
  }
  event.preventDefault();
  event.stopPropagation();
  const bounded = (value: number, length: number) =>
    !Number.isFinite(value)
      ? length - 1
      : props.interactionOptions.wrapFocus
        ? ((value % length) + length) % length
        : Math.max(0, Math.min(value, length - 1));
  const targetRow = rows[bounded(rowIndex, rows.length)];
  if (targetRow === undefined) return;
  const targetCells = cells(targetRow);
  const target = mode === 'rows' ? targetRow : targetCells[bounded(columnIndex, targetCells.length)];
  target?.focus();
};
defineExpose({ focusCell, scrollTo, retryData, export: exportData });
</script>
<template>
  <neu-table ref="host" class="neu-table2" data-neu-table-version="2">
    <neu-table-basic-renderer data-neu-table-renderer="basic"
      ><span
        v-if="interactionOptions.announceChanges"
        class="neu-table2__visually-hidden"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        >{{ announcement }}</span
      >
      <div
        v-if="filterOptions.globalFields.length || hasBuilder || $slots.toolbar"
        class="neu-table2__query-toolbar"
      >
        <QueryHost
          v-if="filterOptions.globalFields.length"
          :search="query.search"
          :immediate="filterOptions.commit === 'immediate'"
          :messages="labels.messages"
          @search="changeSearch"
        />
        <div v-if="$slots.toolbar" class="neu-table2__toolbar"><slot name="toolbar" /></div>
        <div v-if="hasBuilder" class="neu-table2__builder-host">
          <button
            ref="builderButton"
            type="button"
            aria-haspopup="dialog"
            :aria-expanded="builderOpen"
            @click="builderOpen = true"
            >{{ ' ' + tableRendererMessage(labels.messages, 'advancedFilters') + ' ' }}</button
          >
          <AdvancedFilter
            v-if="builderOpen"
            :messages="labels.messages"
            :columns="allColumns"
            :filters="query.filters"
            :apply-filters="applyFilters"
            :close="closeBuilder"
          />
        </div> </div
      ><div
        v-if="columnOptions.hideable && layoutProjection.hiddenColumns.length"
        class="neu-table2__hidden-columns"
        :aria-label="tableRendererMessage(labels.messages, 'hiddenColumns')"
        ><button
          v-for="column in layoutProjection.hiddenColumns"
          :key="column.id"
          type="button"
          @click="proposeLayout(proposeNeuTableVisibility(layout, column.id, true))"
          >{{
            ' ' + tableRendererMessage(labels.messages, 'showColumn', { column: column.header }) + ' '
          }}</button
        ></div
      ><nav
        v-if="
          paginationOptions.enabled &&
          !virtualizationOptions.enabled &&
          paginationOptions.position !== 'bottom'
        "
        class="neu-table2__pagination"
        :aria-label="labels.pagination"
        ><slot name="paginator" v-bind="paginator"
          ><QueryHost
            :state="paginator"
            :options="paginationOptions"
            :report="report"
            :messages="labels.messages" /></slot
      ></nav>
      <div
        tabindex="0"
        role="region"
        ref="viewport"
        class="neu-table2__viewport"
        :aria-label="labels.ariaLabel"
        :data-density="appearance.density"
        :data-borders="appearance.borders"
        :data-responsive="appearance.responsive"
        :class="{
          'neu-table2__viewport--virtual': virtualizationOptions.enabled,
          'neu-table2__viewport--striped': appearance.striped,
          'neu-table2__viewport--sticky-header': appearance.stickyHeader,
        }"
      >
        <table
          :aria-rowcount="virtualizationOptions.enabled ? (virtual.count.value ?? undefined) : undefined"
          role="table"
          class="neu-table2__table"
          :aria-label="labels.ariaLabel"
        >
          <caption v-if="$slots.caption"><slot name="caption" /></caption
          ><thead
            ><tr>
              <th v-if="expansionActive" scope="col" class="neu-table2__expansion-column"
                ><span class="neu-table2__visually-hidden">{{
                  tableRendererMessage(labels.messages, 'expansion')
                }}</span></th
              >
              <th v-if="indicator !== 'none'" scope="col" class="neu-table2__selection-column"
                ><TableCheckbox
                  v-if="indicator === 'checkbox'"
                  :checked="projection.headerState === 'checked'"
                  :indeterminate="projection.headerState === 'indeterminate'"
                  :disabled="projection.selectableCount === 0"
                  :ariaLabel="tableRendererMessage(labels.messages, 'selectAll')"
                  @activate="toggleAll"
                  @enter="toggleAll"
                /><span v-else class="neu-table2__visually-hidden">{{ labels.selection }}</span></th
              >
              <th
                v-for="{ column, aria, label, path, priority } in headers"
                :key="column.id"
                scope="col"
                :draggable="!!columnOptions.reorderable"
                v-bind="columnAttributes(column, true)"
                @dragstart="columnOptions.reorderable && (dragColumn = column.id)"
                @dragover="columnOptions.reorderable && $event.preventDefault()"
                @drop.prevent="dropColumn(column.id)"
                @dragend="dragColumn = null"
                :aria-sort="aria"
                :data-column-id="column.id"
              >
                <div class="neu-table2__header-content">
                  <button
                    v-if="column.sort"
                    type="button"
                    class="neu-table2__sort-button"
                    :aria-label="label"
                    @click="sort(column.sort.field, $event)"
                  >
                    <span class="neu-table2__header-label"
                      ><slot :name="'header-' + column.id" :column="column" :sort="query.sort">{{
                        ' ' + column.header + ' '
                      }}</slot></span
                    >
                    <svg
                      class="neu-table2__sort-icon"
                      :data-direction="aria ?? 'none'"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.8"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <path :d="path" />
                    </svg>
                    <span
                      v-if="sortOptions.mode === 'multiple' && priority"
                      class="neu-table2__sort-priority"
                      :aria-label="'priority ' + priority"
                      >{{ ' ' + priority + ' ' }}</span
                    >
                  </button>
                  <span v-else class="neu-table2__header-label"
                    ><slot :name="'header-' + column.id" :column="column" :sort="query.sort">{{
                      ' ' + column.header + ' '
                    }}</slot></span
                  >
                  <QueryHost
                    v-if="
                      filterOptions.surfaces.includes('menu') ||
                      columnOptions.hideable ||
                      columnOptions.pinnable ||
                      columnOptions.resizable ||
                      columnOptions.reorderable
                    "
                    :column="{
                      ...columnControls(column),
                      id: column.id,
                      name: column.header,
                      filtered: columnFilters.filter(column).canClear,
                      open: columnFilters.menu.value?.id === column.id,
                      enabled: filterOptions.surfaces.includes('menu') && !!column.filter,
                      filter: columnFilters.filter(column, true),
                      show: (event: MouseEvent) => columnFilters.openMenu(column, event),
                    }"
                    :messages="labels.messages"
                  >
                    <template v-if="$slots['filter-' + column.id]" #default
                      ><slot :name="'filter-' + column.id" v-bind="columnFilters.context(column)"
                    /></template>
                  </QueryHost>
                </div> </th
              ><th v-if="rowEditColumn" scope="col" class="neu-table2__edit-column"
                ><span class="neu-table2__visually-hidden">{{
                  tableRendererMessage(labels.messages, 'edit', { column: '' })
                }}</span></th
              ></tr
            ><tr v-if="filterOptions.surfaces.includes('row')" class="neu-table2__filter-row">
              <td v-if="expansionActive" class="neu-table2__expansion-column" />
              <td v-if="indicator !== 'none'" class="neu-table2__selection-column" />
              <td v-for="column in visibleColumns" :key="column.id" :data-column-id="column.id">
                <div v-if="column.filter" class="neu-table2__row-filter">
                  <slot :name="'filter-' + column.id" v-bind="columnFilters.context(column)">
                    <QueryHost
                      :filter="columnFilters.filter(column)"
                      :messages="labels.messages"
                    /> </slot></div></td
              ><td v-if="rowEditColumn" class="neu-table2__edit-column" /></tr
          ></thead>
          <tbody>
            <tr v-if="state" class="neu-table2__state-row" :data-state="state">
              <td :colspan="columnCount"
                ><div
                  class="neu-table2__state"
                  :role="state === 'error' ? 'alert' : 'status'"
                  :aria-live="state === 'loading' ? 'polite' : undefined"
                  ><slot
                    :name="state"
                    v-bind="
                      state === 'empty'
                        ? {}
                        : { loading: metadata.loading, error: metadata.error, retry: retryData }
                    "
                    >{{ ' ' + labels[state] + ' '
                    }}<button
                      v-if="state === 'error'"
                      type="button"
                      :aria-label="labels.retry"
                      @click="retryData"
                      >{{ ' ' + labels.retry + ' ' }}</button
                    ></slot
                  ></div
                ></td
              >
            </tr>
            <template v-for="node in state ? [] : presentation" :key="node.track as PropertyKey">
              <tr v-if="node.kind === 'spacer'" class="neu-table2__virtual-spacer" aria-hidden="true"
                ><td :colspan="columnCount" :style="{ blockSize: node.size + 'px' }" /></tr
              ><tr
                v-else-if="node.kind === 'group-header'"
                class="neu-table2__group-row"
                :data-group-id="node.id"
                ><th :colspan="columnCount" scope="rowgroup"
                  ><GroupDisclosure :node="node"
                    ><template v-if="$slots.groupHeader" #default
                      ><slot name="groupHeader" v-bind="node.context" /></template></GroupDisclosure></th
              ></tr>
              <template v-else-if="node.kind === 'group-footer'"
                ><tr
                  v-if="$slots.groupFooter || node.aggregates.length"
                  class="neu-table2__group-footer"
                  :data-group-id="node.id"
                  ><td :colspan="columnCount"
                    ><slot name="groupFooter" v-bind="node.context">{{
                      ' ' + aggregateLabel(node) + ' '
                    }}</slot></td
                  ></tr
                ></template
              >
              <template v-if="node.kind === 'row'"
                ><template
                  v-for="{ row, key, index, pin } in [node.row]"
                  :key="node.track as PropertyKey"
                >
                  <tr
                    :data-logical-index="virtualizationOptions.enabled && !pin ? index : undefined"
                    :aria-rowindex="virtualizationOptions.enabled && !pin ? index + 1 : undefined"
                    :data-row-pin="pin ?? undefined"
                    :tabindex="interactionOptions.navigation === 'rows' ? tabIndex(key) : undefined"
                    @focus="rememberFocus(key)"
                    @keydown="navigate"
                    :draggable="rowOptions.reorderable ? 'true' : undefined"
                    v-bind="{
                      ...(rowOptions.className ? { class: rowOptions.className(row) } : {}),
                      ...(virtualSize && !pin ? { style: { blockSize: virtualSize + 'px' } } : {}),
                    }"
                    @dragstart="rowOptions.reorderable && (dragged = { key, index })"
                    @dragover="rowOptions.reorderable && $event.preventDefault()"
                    @drop.prevent="drop(key, index)"
                    @dragend="dragged = null"
                    @dblclick="rowAction(row, key, index, 'double-activate', $event)"
                    @contextmenu="rowAction(row, key, index, 'context-menu', $event)"
                    :data-row-key="key"
                    :data-row-token="neuTableIdentityToken(key)"
                    :data-selected="projection.isSelected(key) || undefined"
                    :aria-selected="
                      selectionOptions.mode === 'none' ? undefined : projection.isSelected(key)
                    "
                    :aria-disabled="
                      isNeuTableRowDisabled(row, selectionOptions, rowOptions) || undefined
                    "
                    @click="rowAction(row, key, index, 'activate', $event)"
                  >
                    <td v-if="expansionActive" class="neu-table2__expansion-column"
                      ><QueryHost
                        v-if="expandable(row)"
                        :toggle="{
                          expanded: expanded(key),
                          label: tableRendererMessage(
                            labels.messages,
                            expanded(key) ? 'collapseRow' : 'expandRow',
                            { key },
                          ),
                          controls: expanded(key) ? detailId(key) : undefined,
                          activate: (e: Event) => expand(row, key, e),
                        }"
                    /></td>
                    <td v-if="indicator !== 'none'" class="neu-table2__selection-column">
                      <TableCheckbox
                        v-if="indicator === 'checkbox'"
                        :checked="projection.isSelected(key)"
                        :disabled="isNeuTableRowDisabled(row, selectionOptions, rowOptions)"
                        :ariaLabel="tableRendererMessage(labels.messages, 'selectRow', { key })"
                        @activate="select(row, key, $event, 'checkbox')"
                        @enter="select(row, key, $event, 'keyboard')" />
                      <input
                        v-else
                        type="radio"
                        v-checked="projection.isSelected(key)"
                        :disabled="isNeuTableRowDisabled(row, selectionOptions, rowOptions)"
                        :aria-label="tableRendererMessage(labels.messages, 'selectRow', { key })"
                        @click="select(row, key, $event, 'radio')"
                        @keydown.enter="select(row, key, $event, 'keyboard')"
                    /></td>
                    <td
                      v-for="column in rowColumns(node.rowspan)"
                      :rowspan="column.field ? node.rowspan.get(column.field) : undefined"
                      :key="column.id"
                      :data-column-id="column.id"
                      :data-column-header="column.header"
                      v-bind="columnAttributes(column)"
                      @focus="rememberFocus(key, column.id)"
                      :tabindex="
                        interactionOptions.navigation === 'cells'
                          ? tabIndex(key, column.id, node.rowspan)
                          : virtualizationOptions.enabled
                            ? -1
                            : editingOptions.mode !== 'none' && column.edit
                              ? 0
                              : undefined
                      "
                      @click="activate($event, row, key, column)"
                      @dblclick="activate($event, row, key, column)"
                      @paste="pasteCells(key, column.id, $event)"
                      @keydown="
                        navigate($event);
                        activate($event, row, key, column);
                      "
                      ><template v-if="editorFor(key, column.id).length"
                        ><span
                          v-for="field in editorFor(key, column.id)"
                          :key="field.id"
                          class="neu-table2__editor"
                          data-neu-selection-stop=""
                        >
                          <slot
                            :name="$slots['editor-' + column.id] ? 'editor-' + column.id : 'editor'"
                            v-bind="{ ...field, ...cellContext(row, key, index, column) }"
                          >
                            <ActiveEditor
                              :label="column.header"
                              :editor-id="field.id"
                              :messages="labels.messages"
                              :value="field.valueSignal.value"
                              :errors="field.errors.value"
                              :pending="field.pending.value"
                              :commit-on-blur="
                                editingOptions.mode !== 'none' && editingOptions.commitOnBlur
                              "
                              :show-actions="editingOptions.mode !== 'row'"
                              @set-value="field.setValue"
                              @commit="field.commit"
                              @cancel="cancel"
                            />
                          </slot> </span></template
                      ><slot
                        v-else
                        :name="$slots['cell-' + column.id] ? 'cell-' + column.id : 'cell'"
                        v-bind="cellContext(row, key, index, column)"
                        >{{
                          ' ' +
                          (presentNeuTableBasicValue(readNeuTableColumnValue(row, column)) ?? '') +
                          ' '
                        }}</slot
                      ></td
                    >
                    <td v-if="rowEditColumn" class="neu-table2__edit-column" data-neu-selection-stop=""
                      ><QueryHost
                        :messages="labels.messages"
                        :edit="{
                          active:
                            editor?.state.kind === 'row' &&
                            editor.keyToken === neuTableIdentityToken(key),
                          disabled: isNeuTableRowDisabled(row, selectionOptions, rowOptions),
                          pending: editor?.pending.value ?? false,
                          label: tableRendererMessage(labels.messages, 'edit', { column: key }),
                          begin: (e: Event) => activate(e, row, key, rowEditColumn!, true),
                          commit,
                          cancel: () => cancel('consumer'),
                        }" /></td></tr
                  ><tr v-if="expanded(key)" class="neu-table2__detail-row" :id="detailId(key)"
                    ><td :colspan="columnCount"
                      ><slot
                        name="rowDetail"
                        v-bind="{
                          row,
                          $implicit: row,
                          key,
                          index,
                          selected: projection.isSelected(key),
                          expanded: expanded(key),
                          disabled: isNeuTableRowDisabled(row, selectionOptions, rowOptions),
                        }" /></td></tr></template></template></template></tbody
          ><tfoot v-if="hasFooters() || $slots.summary"
            ><tr v-if="hasFooters()"
              ><td v-if="expansionActive" class="neu-table2__expansion-column" /><td
                v-if="indicator !== 'none'"
                class="neu-table2__selection-column" /><td
                v-for="column in visibleColumns"
                :key="column.id"
                :data-column-id="column.id"
                ><slot :name="'footer-' + column.id" :column="column" :sort="query.sort" /></td
              ><td v-if="rowEditColumn" class="neu-table2__edit-column" /></tr
            ><tr v-if="$slots.summary"
              ><td :colspan="columnCount"><slot name="summary" /></td></tr
          ></tfoot>
        </table>
      </div>
      <nav
        v-if="
          paginationOptions.enabled &&
          !virtualizationOptions.enabled &&
          paginationOptions.position !== 'top'
        "
        class="neu-table2__pagination"
        :aria-label="labels.pagination"
        ><slot name="paginator" v-bind="paginator"
          ><QueryHost
            :state="paginator"
            :options="paginationOptions"
            :report="report"
            :messages="labels.messages" /></slot></nav
    ></neu-table-basic-renderer>
  </neu-table>
</template>
<style scoped lang="scss" src="./internal/renderer/neu-table-basic-renderer.component.scss"></style>
