<script setup lang="ts" generic="T extends object, K extends NeuTreeTableKey, F extends string">
import {
  shallowRef,
  ref,
  watch,
  computed,
  onMounted,
  onBeforeUnmount,
  nextTick,
  watchEffect,
  watchPostEffect,
  defineAsyncComponent,
  type Slot,
} from 'vue';
import { vLiveValue, vChecked } from '../../../internal/native-state';
import TreeCheckbox from './TreeCheckbox.vue';
const TreeEditor = defineAsyncComponent(() => import('./TreeEditor.vue').then((m) => m.default));
import { readNeuFieldValue } from '../shared/neu-field-value-resolver';
import { neuExactKeyToken } from '../shared/neu-exact-key';
import {
  buildNeuTreeTableEditCommit,
  createNeuTreeTableEditSession,
  reconcileNeuTreeTableEditSession,
  treeEditStateToken,
  updateNeuTreeTableEditDraft,
  validateNeuTreeTableEdit,
  type TreeEditSession,
} from '../editing/neu-tree-table-editing';
import type { TreeProjection, TreeProjectionNode } from '../hierarchy/neu-tree-table-hierarchy';
import {
  areNeuTreeTableRangesEqual,
  neuTreeTableOffsetForIndex,
  normalizeNeuTreeTableItemSize,
  projectNeuTreeTableVirtualWindow,
  type TreeVirtualViewportGeometry,
} from '../virtualization/neu-tree-table-virtualization';
import {
  proposeNeuTreeTableSort,
  readNeuTreeTableFilterValue,
  replaceNeuTreeTableFilter,
} from '../query/neu-tree-table-query';
import {
  moveNeuTreeTableFocus,
  proposeNeuTreeTableExpansion,
  reconcileNeuTreeTableFocus,
  snapshotNeuTreeTableFocus,
  type TreeFocusSnapshot,
} from '../interaction/neu-tree-table-interaction';
import type {
  TreeSelectionIntent,
  TreeSelectionModel,
  TreeSelectionNodeState,
} from '../selection/neu-tree-table-selection';
import type {
  NeuTreeRelationStatus,
  NeuTreeTableAppearance,
  NeuTreeTableCellContext,
  NeuTreeTableColumn,
  NeuTreeTableEditCancel,
  NeuTreeTableEditChange,
  NeuTreeTableEditCommit,
  NeuTreeTableEditingOptions,
  NeuTreeTableEditorContext,
  NeuTreeTableEditState,
  NeuTreeTableExpandedKeysChange,
  NeuTreeTableFilterOptions,
  NeuTreeTableFocusTarget,
  NeuTreeTableHeaderContext,
  NeuTreeTableHierarchyOptions,
  NeuTreeTableInteractionOptions,
  NeuTreeTableKey,
  NeuTreeTableLabels,
  NeuTreeTableLayoutState,
  NeuTreeTableNodeContext,
  NeuTreeTableRowOptions,
  NeuTreeTableRowAction,
  NeuTreeTableSelectionOptions,
  NeuTreeTableQuery,
  NeuTreeTableRangeChange,
  NeuTreeTableSortOptions,
  NeuTreeTableScrollTarget,
  NeuTreeTableStateContext,
  NeuTreeTableVirtualizationOptions,
} from '../../public/neu-tree-table.types';

interface TreeVirtualAnchor {
  readonly token: string;
  readonly intraItemOffset: number;
}

interface PublishedTreeVirtualRange {
  readonly visible: NeuTreeTableRangeChange['visible'];
  readonly render: NeuTreeTableRangeChange['render'];
  readonly projectionRevision: number;
}

function projectionRevision(value: string): number {
  let hash = 2_166_136_261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return hash >>> 0;
}
const browser = typeof window !== 'undefined';
const rootEl = ref<HTMLElement>();
const viewportEl = ref<HTMLElement>();
import { getCurrentInstance } from 'vue';
import { nextNeuId } from '../../../internal/id';
const app = getCurrentInstance()!.appContext.app;
// Allocate as rows are rendered, even when the keyed DOM diff mounts insertions in reverse.
const checkboxes = new Map<string, string>();
function checkboxId(key: string) {
  let id = checkboxes.get(key);
  if (!id) {
    id = nextNeuId(app, 'neu-checkbox-');
    checkboxes.set(key, id);
  }
  return id;
}
const editorRevision = ref(0);
function afterRender(task: () => void) {
  let cancelled = false;
  nextTick(() => {
    if (!cancelled) task();
  });
  return {
    destroy() {
      cancelled = true;
    },
  };
}
const props = withDefaults(
  defineProps<{
    projection: TreeProjection<T, K>;
    expandedKeys: readonly K[];
    selectionModel: TreeSelectionModel<T, K>;
    selectionOptions: NeuTreeTableSelectionOptions<T>;
    virtualizationOptions: NeuTreeTableVirtualizationOptions;
    editState: NeuTreeTableEditState<K>;
    editingOptions: NeuTreeTableEditingOptions<T, K, F>;
    interactionOptions: NeuTreeTableInteractionOptions;
    query: NeuTreeTableQuery<F>;
    sortOptions: NeuTreeTableSortOptions;
    filterOptions: NeuTreeTableFilterOptions<T, F>;
    columns: readonly NeuTreeTableColumn<T, F>[];
    layout: NeuTreeTableLayoutState;
    hierarchyOptions: NeuTreeTableHierarchyOptions;
    treeColumnValid: boolean;
    rootStatus: NeuTreeRelationStatus;
    rootError?: unknown;
    rowOptions: NeuTreeTableRowOptions<T>;
    appearance: NeuTreeTableAppearance;
    labels: NeuTreeTableLabels;
    captionTemplate?: Slot<unknown> | undefined;
    toolbarTemplate?: Slot<unknown> | undefined;
    summaryTemplate?: Slot<unknown> | undefined;
    emptyTemplate?: Slot<unknown> | undefined;
    loadingTemplate?: Slot<NeuTreeTableStateContext> | undefined;
    errorTemplate?: Slot<NeuTreeTableStateContext> | undefined;
    nodeTemplate?: Slot<NeuTreeTableNodeContext<T, K>> | undefined;
    headerTemplates: ReadonlyMap<string, Slot<NeuTreeTableHeaderContext<T, F>>>;
    cellTemplates: ReadonlyMap<string, Slot<NeuTreeTableCellContext<T, K, F>>>;
    editorTemplates: ReadonlyMap<string, Slot<NeuTreeTableEditorContext<T, K, F>>>;
    footerTemplates: ReadonlyMap<string, Slot<NeuTreeTableHeaderContext<T, F>>>;
  }>(),
  {},
);
const dispatch = defineEmits<{
  expandedKeysProposal: [NeuTreeTableExpandedKeysChange<K>];
  selectionIntent: [TreeSelectionIntent<K>];
  queryProposal: [NeuTreeTableQuery<F>];
  retryRequested: [];
  rangeChanged: [NeuTreeTableRangeChange];
  rowActionIntent: [NeuTreeTableRowAction<T, K>];
  editStateProposal: [NeuTreeTableEditChange<K>];
  editCommitted: [NeuTreeTableEditCommit<T, K, F>];
  editCancelled: [NeuTreeTableEditCancel<T, K>];
}>();
const currentKey = shallowRef<K | null>(null);
const anchorState = shallowRef<K | null>(null);
let focusedSnapshot: TreeFocusSnapshot<K> | null = null;
let pendingFocus: { destroy: () => void } | null = null;
const pendingEditorFocus = shallowRef<{
  readonly token: string;
  readonly columnId: string;
  readonly origin: Element;
} | null>(null);
let searchTimer: ReturnType<typeof setTimeout> | null = null;
let rowActionTimer: ReturnType<typeof setTimeout> | null = null;
const filterTimers = new Map<F, ReturnType<typeof setTimeout>>();
const draftSearch = shallowRef<{ readonly value: string; readonly base: string } | null>(null);
const draftFilters = shallowRef<ReadonlyMap<F, { readonly value: string; readonly base: unknown }>>(
  new Map(),
);
const geometryState = shallowRef<TreeVirtualViewportGeometry>({
  measured: false,
  scrollTop: 0,
  viewportSize: 0,
});
let lastPublishedRange: PublishedTreeVirtualRange | null = null;
let scrollAnchor: TreeVirtualAnchor | null = null;
let lastReconciledProjectionRevision: number | null = null;
const draftSession = shallowRef<TreeEditSession<T, K, F> | null>(null);
let closedEditToken: string | null = null;
const projectionFingerprint = computed(() =>
  props.projection.visible
    .map((node) => `${node.token}|${node.path.map(neuExactKeyToken).join('/')}`)
    .join(';'),
);
const virtualProjectionRevision = computed(() =>
  projectionRevision(`${props.projection.projectionRevision}|${projectionFingerprint.value}`),
);
const rangeWindow = computed(() =>
  projectNeuTreeTableVirtualWindow({
    geometry: geometryState.value,
    total: props.projection.visible.length,
    virtualization: props.virtualizationOptions,
  }),
);
const rows = computed(() => {
  const projection = props.projection.visible;
  const window = rangeWindow.value;
  return projection.slice(window.render.start, window.render.end);
});
const spacerBefore = computed(() => rangeWindow.value.before);
const spacerAfter = computed(() => rangeWindow.value.after);
const logicalRowCount = computed(() => props.projection.visible.length);
const virtualRowSize = computed(() =>
  props.virtualizationOptions.enabled ? rangeWindow.value.itemSize : null,
);
const rovingToken = computed(() => {
  const key = currentKey.value;
  if (key !== null) {
    const token = neuExactKeyToken(key);
    if (rows.value.some((node) => node.token === token)) return token;
  }
  return rows.value[0]?.token ?? null;
});
const containerTabIndex = computed(() => (logicalRowCount.value === 0 ? 0 : -1));
watchPostEffect(() => {
  const target = pendingEditorFocus.value;
  if (target === null) return;
  // The first built-in editor mounts after its deferred chunk resolves.
  editorRevision.value;
  const document = rootEl.value!.ownerDocument;
  if (
    document.activeElement !== target.origin &&
    (target.origin.isConnected || document.activeElement !== document.body)
  ) {
    pendingEditorFocus.value = null;
    return;
  }

  const node = props.projection.nodesByToken.get(target.token);
  const row = node ? rowElement(node) : null;
  const cells = row?.querySelectorAll<HTMLElement>('td[data-column-id]') ?? [];
  const cell = [...cells].find((candidate) => candidate.dataset['columnId'] === target.columnId);
  const editor = cell?.querySelector<HTMLElement>('[data-tree-editor]');
  if (editor) {
    pendingEditorFocus.value = null;
    editor.focus({ preventScroll: true });
  }
});
watchEffect((onCleanup) => {
  const virtualization = props.virtualizationOptions;
  const viewport = viewportEl.value;
  if (typeof window === 'undefined' || !virtualization.enabled || viewport === undefined) {
    (() => {
      geometryState.value = { measured: false, scrollTop: 0, viewportSize: 0 };
      lastPublishedRange = null;
      scrollAnchor = null;
    })();
    return;
  }

  const browser = viewport.ownerDocument.defaultView;
  if (browser === null) return;
  let frame: number | null = null;
  let reason: NeuTreeTableRangeChange['reason'] = 'resize';
  const publish = () => {
    frame = null;
    updateViewport(
      {
        measured: viewport.clientHeight > 0,
        scrollTop: viewport.scrollTop,
        viewportSize: viewport.clientHeight,
      },
      reason,
    );
  };
  const schedule = (nextReason: NeuTreeTableRangeChange['reason']) => {
    reason = nextReason;
    if (frame === null) frame = browser.requestAnimationFrame(publish);
  };
  const onScroll = () => schedule('scroll');
  viewport.addEventListener('scroll', onScroll, { passive: true });
  const ResizeObserverConstructor = browser.ResizeObserver;
  const observer =
    ResizeObserverConstructor === undefined
      ? null
      : new ResizeObserverConstructor(() => schedule('resize'));
  observer?.observe(viewport);
  schedule('resize');

  onCleanup(() => {
    viewport.removeEventListener('scroll', onScroll);
    observer?.disconnect();
    if (frame !== null) browser.cancelAnimationFrame(frame);
  });
});
const columnCount = computed(() => Math.max(1, props.columns.length));
const ariaMultiselectable = computed(() => {
  const mode = props.selectionOptions.mode;
  return mode === 'multiple' || mode === 'checkbox' ? true : null;
});
const hasFooter = computed(() => props.footerTemplates.size > 0 || props.summaryTemplate !== undefined);
const showSearch = computed(() => props.filterOptions.globalFields.length > 0);
const showFilterRow = computed(
  () =>
    props.filterOptions.surfaces.includes('row') &&
    props.columns.some((column) => column.filter !== undefined),
);
const stateContext: NeuTreeTableStateContext = {
  retry: () => dispatch('retryRequested'),
};
const emptySelectionState: TreeSelectionNodeState = {
  selected: false,
  checked: false,
  indeterminate: false,
  disabled: true,
  selectableCount: 0,
  selectedCount: 0,
  complete: true,
};
function searchValue(): string {
  const draft = draftSearch.value;
  return draft?.base === props.query.search ? draft.value : props.query.search;
}
function filterValue(column: NeuTreeTableColumn<T, F>): string {
  const field = column.filter?.field;
  if (!field) return '';
  const applied = readNeuTreeTableFilterValue(props.query.filters, field);
  const draft = draftFilters.value.get(field);
  if (draft !== undefined && Object.is(draft.base, applied)) return draft.value;
  return typeof applied === 'string' || typeof applied === 'number' ? String(applied) : '';
}
function ariaSort(column: NeuTreeTableColumn<T, F>): 'ascending' | 'descending' | 'none' | null {
  const field = column.sort?.field;
  if (!field) return null;
  const entry = props.query.sort.find((candidate) => candidate.field === field);
  return entry?.direction === 'asc' ? 'ascending' : entry?.direction === 'desc' ? 'descending' : 'none';
}
function sortPriority(column: NeuTreeTableColumn<T, F>): number | null {
  const field = column.sort?.field;
  if (!field) return null;
  const index = props.query.sort.findIndex((candidate) => candidate.field === field);
  return index < 0 ? null : index + 1;
}
function onSort(column: NeuTreeTableColumn<T, F>): void {
  if (!column.sort) return;
  dispatch('queryProposal', proposeNeuTreeTableSort(props.query, column.sort.field, props.sortOptions));
}
function onSearchInput(event: Event): void {
  const target = event.target as HTMLInputElement;
  const value = target.value;
  const base = props.query.search;
  draftSearch.value = { value, base };
  if (props.filterOptions.commit === 'immediate') scheduleSearch(value, target, base);
}
function onSearchCommit(event: Event): void {
  if (props.filterOptions.commit !== 'explicit') return;
  const target = event.target as HTMLInputElement;
  const draft = draftSearch.value;
  commitSearch(target.value, target, draft?.base ?? props.query.search);
}
function onFilterInput(column: NeuTreeTableColumn<T, F>, event: Event): void {
  const field = column.filter?.field;
  if (!field) return;
  const target = event.target as HTMLInputElement;
  const value = target.value;
  const base = readNeuTreeTableFilterValue(props.query.filters, field);
  {
    const next = new Map(draftFilters.value);
    next.set(field, { value, base });
    draftFilters.value = next;
  }
  if (props.filterOptions.commit === 'immediate') {
    scheduleFilter(column, value, target, base);
  }
}
let committingFilter = false;
function onFilterCommit(column: NeuTreeTableColumn<T, F>, event: Event): void {
  if (props.filterOptions.commit !== 'explicit' || !column.filter) return;
  const target = event.target as HTMLInputElement;
  const draft = draftFilters.value.get(column.filter.field);
  committingFilter = true;
  requestAnimationFrame(() => {
    committingFilter = false;
  });
  commitFilter(
    column,
    target.value,
    target,
    draft?.base ?? readNeuTreeTableFilterValue(props.query.filters, column.filter.field),
  );
}
function scheduleSearch(value: string, target: HTMLInputElement, base: string): void {
  if (searchTimer !== null) clearTimeout(searchTimer);
  const delay = Math.max(0, props.filterOptions.debounceMs);
  if (delay === 0) {
    commitSearch(value, target, base);
    return;
  }
  searchTimer = setTimeout(() => {
    searchTimer = null;
    commitSearch(value, target, base);
  }, delay);
}
function scheduleFilter(
  column: NeuTreeTableColumn<T, F>,
  value: string,
  target: HTMLInputElement,
  base: unknown,
): void {
  const field = column.filter?.field;
  if (!field) return;
  const existing = filterTimers.get(field);
  if (existing !== undefined) clearTimeout(existing);
  const delay = Math.max(0, props.filterOptions.debounceMs);
  if (delay === 0) {
    commitFilter(column, value, target, base);
    return;
  }
  filterTimers.set(
    field,
    setTimeout(() => {
      filterTimers.delete(field);
      commitFilter(column, value, target, base);
    }, delay),
  );
}
function commitSearch(search: string, target: HTMLInputElement, base: string): void {
  draftSearch.value = null;
  if (props.query.search !== base) {
    target.value = props.query.search;
    return;
  }
  if (search === props.query.search) return;
  dispatch('queryProposal', { ...props.query, page: 0, search });
  target.value = props.query.search;
}
function commitFilter(
  column: NeuTreeTableColumn<T, F>,
  value: string,
  target: HTMLInputElement,
  base: unknown,
): void {
  const filter = column.filter;
  if (!filter) return;
  {
    const next = new Map(draftFilters.value);
    next.delete(filter.field);
    draftFilters.value = next;
  }
  const current = readNeuTreeTableFilterValue(props.query.filters, filter.field);
  if (!Object.is(current, base)) {
    target.value = typeof current === 'string' || typeof current === 'number' ? String(current) : '';
    return;
  }
  const nextValue = value === '' ? undefined : value;
  if (current === nextValue) return;
  const nextConstraint =
    nextValue === undefined
      ? null
      : ({
          kind: 'condition',
          field: filter.field,
          rule: filter.defaultRule,
          value: nextValue,
        } as const);
  dispatch('queryProposal', {
    ...props.query,
    page: 0,
    filters: replaceNeuTreeTableFilter(props.query.filters, filter.field, nextConstraint),
  });
  const applied = readNeuTreeTableFilterValue(props.query.filters, filter.field);
  target.value = typeof applied === 'string' || typeof applied === 'number' ? String(applied) : '';
}
function headerTemplate(columnId: string): Slot<NeuTreeTableHeaderContext<T, F>> | null {
  return props.headerTemplates.get(columnId) ?? null;
}
function cellTemplate(columnId: string): Slot<NeuTreeTableCellContext<T, K, F>> | null {
  return props.cellTemplates.get(columnId) ?? null;
}
function editorTemplate(columnId: string): Slot<NeuTreeTableEditorContext<T, K, F>> | null {
  return props.editorTemplates.get(columnId) ?? null;
}
function footerTemplate(columnId: string): Slot<NeuTreeTableHeaderContext<T, F>> | null {
  return props.footerTemplates.get(columnId) ?? null;
}
function isTreeColumn(column: NeuTreeTableColumn<T, F>): boolean {
  return props.treeColumnValid && column.id === props.hierarchyOptions.treeColumnId;
}
function headerContext(
  column: NeuTreeTableColumn<T, F>,
  columnIndex: number,
): NeuTreeTableHeaderContext<T, F> {
  return { column, columnIndex };
}
function nodeContext(node: TreeProjectionNode<T, K>): NeuTreeTableNodeContext<T, K> {
  const selection = selectionState(node);
  return {
    $implicit: node.value,
    value: node.value,
    key: node.key,
    parentKey: node.parentKey,
    depth: node.depth,
    siblingIndex: node.siblingIndex,
    siblingCount: node.siblingCount,
    path: node.path,
    expanded: node.expanded,
    selected: selection.selected,
    indeterminate: selection.indeterminate,
    disabled: selection.disabled,
    childStatus: node.relation.status,
    toggleExpansion: () => proposeExpansion(node, 'toggle'),
    toggleSelection: () => proposeSelection(node, 'checkbox'),
  };
}
function cellContext(
  node: TreeProjectionNode<T, K>,
  column: NeuTreeTableColumn<T, F>,
  columnIndex: number,
): NeuTreeTableCellContext<T, K, F> {
  return {
    ...nodeContext(node),
    column,
    columnIndex,
    logicalIndex: node.logicalVisibleIndex,
  };
}
function isEditing(node: TreeProjectionNode<T, K>, column: NeuTreeTableColumn<T, F>): boolean {
  const session = draftSession.value;
  if (session === null || session.token !== treeEditStateToken(props.editState)) return false;
  if (neuExactKeyToken(session.state.key) !== node.token) return false;
  return session.state.kind === 'row' || session.state.columnId === column.id;
}
function editorContext(
  node: TreeProjectionNode<T, K>,
  column: NeuTreeTableColumn<T, F>,
  columnIndex: number,
): NeuTreeTableEditorContext<T, K, F> {
  const session = draftSession.value;
  const entry = session?.entries.get(column.id);
  return {
    ...cellContext(node, column, columnIndex),
    field: entry?.field ?? null,
    draftValue: entry?.value,
    update: (value) => updateEditDraft(column.id, value),
    commit: () => commitEdit(column.id),
    cancel: () => cancelEdit('gesture'),
  };
}
function editorId(node: TreeProjectionNode<T, K>, column: NeuTreeTableColumn<T, F>): string {
  return `neu-tree-editor-${projectionRevision(`${node.token}|${column.id}`).toString(36)}`;
}
function editDraftValue(columnId: string): unknown {
  return draftSession.value?.entries.get(columnId)?.value;
}
function editError(): string | null {
  return draftSession.value?.validationError ?? null;
}
function updateEditDraft(columnId: string, value: unknown): void {
  const session = draftSession.value;
  if (session !== null) draftSession.value = updateNeuTreeTableEditDraft(session, columnId, value);
}
function commitEdit(columnId: string | null): void {
  const session = draftSession.value;
  if (session === null) return;
  const validation = validateNeuTreeTableEdit(session, props.editingOptions, columnId);
  draftSession.value = validation.session;
  if (!validation.valid) return;
  dispatch('editCommitted', buildNeuTreeTableEditCommit(validation.session, props.columns));
  closeEditSession('commit');
}
function cancelEdit(reason: 'escape' | 'gesture'): void {
  const session = draftSession.value;
  if (session === null) return;
  dispatch('editCancelled', { key: session.state.key, value: session.value, reason });
  closeEditSession('cancel');
}
function present(value: T, column: NeuTreeTableColumn<T, F>): string | number | null {
  const projected = readNeuFieldValue(value, column);
  if (projected === null || projected === undefined) return null;
  if (typeof projected === 'string' || typeof projected === 'number') return projected;
  if (typeof projected === 'boolean' || typeof projected === 'bigint') return String(projected);
  return null;
}
function columnWidth(column: NeuTreeTableColumn<T, F>): string | undefined {
  return props.layout.widths[column.id] ?? column.width;
}
function columnAttrs(column: NeuTreeTableColumn<T, F>) {
  const width = columnWidth(column);
  if (!width && !column.minWidth && !column.maxWidth && !column.align) return {};
  return {
    style: {
      'inline-size': width,
      'min-inline-size': column.minWidth,
      'max-inline-size': column.maxWidth,
      'text-align': column.align,
    },
  };
}
function rowClass(node: TreeProjectionNode<T, K>): string | readonly string[] | null {
  return props.rowOptions.className?.(node.value) ?? null;
}
function selectionState(node: TreeProjectionNode<T, K>): TreeSelectionNodeState {
  return props.selectionModel.byToken.get(node.token) ?? emptySelectionState;
}
function selectionIndicator(node: TreeProjectionNode<T, K>): 'checkbox' | 'radio' | null {
  const options = props.selectionOptions;
  if (options.mode === 'none' || options.indicator === 'none') return null;
  return options.indicator;
}
function showToggleAll(column: NeuTreeTableColumn<T, F>): boolean {
  const options = props.selectionOptions;
  return (
    isTreeColumn(column) &&
    (options.mode === 'multiple' || options.mode === 'checkbox') &&
    options.indicator === 'checkbox'
  );
}
function onBodyFocus(event: FocusEvent): void {
  const node = nodeFromEvent(event);
  if (node) rememberFocus(node);
}
function onTableClick(event: MouseEvent): void {
  const target = event.target as HTMLElement | null;
  const sortButton = target?.closest<HTMLButtonElement>('button[data-sort-column]');
  if (sortButton) {
    const column = props.columns.find((candidate) => candidate.id === sortButton.dataset['sortColumn']);
    if (column) onSort(column);
    return;
  }
  const node = nodeFromEvent(event);
  if (!node) return;
  if (target?.closest('button.neu-tree-table2__expander')) {
    proposeExpansion(node, 'toggle');
    return;
  }
  // Neural checkboxes emit through their dedicated adapter. Only radios use
  // native input delegation here.
  const indicator = target?.closest<HTMLInputElement>('input[type="radio"][data-selection-indicator]');
  if (indicator) {
    proposeSelection(node, 'radio', event);
    indicator.checked = selectionState(node).selected;
    return;
  }
  if (isInteractiveTarget(target)) return;
  focusNode(node);
  scheduleClickAction(node);
  const options = props.selectionOptions;
  if (options.mode !== 'none' && options.selectOnRowClick) {
    proposeSelection(node, 'row', event);
  }
}
function onCheckboxToggle(node: TreeProjectionNode<T, K>, event: MouseEvent): void {
  proposeSelection(node, 'checkbox', event);
}
function onToggleAll(): void {
  dispatch('selectionIntent', { kind: 'toggle-all', source: 'toggle-all' });
}
function onTableDoubleClick(event: MouseEvent): void {
  const target = event.target as HTMLElement | null;
  const node = nodeFromEvent(event);
  if (!node || isInteractiveTarget(target)) return;
  if (rowActionTimer !== null) {
    clearTimeout(rowActionTimer);
    rowActionTimer = null;
  }
  dispatch('rowActionIntent', { key: node.key, value: node.value, source: 'double-click' });
  proposeEditStart(node, columnFromEvent(event), 'gesture');
}
function onTableContextMenu(event: MouseEvent): void {
  if (!props.interactionOptions.contextMenuAction) return;
  const target = event.target as HTMLElement | null;
  const node = nodeFromEvent(event);
  if (!node || isInteractiveTarget(target)) return;
  event.preventDefault();
  focusNode(node);
  dispatch('rowActionIntent', { key: node.key, value: node.value, source: 'context-menu' });
}
function onBodyKeydown(event: KeyboardEvent): void {
  const node = nodeFromEvent(event);
  if (!node || isInteractiveTarget(event.target as HTMLElement | null)) return;
  if (event.key === 'Enter' || event.key === 'F2') {
    const started = proposeEditStart(node, columnFromEvent(event), 'keyboard');
    if (!started && event.key === 'Enter') {
      dispatch('rowActionIntent', { key: node.key, value: node.value, source: 'keyboard' });
    }
    if (started || event.key === 'Enter') event.preventDefault();
    return;
  }
  const rtl = rowDirection(event.target) === 'rtl';
  const logicalForward = rtl ? 'ArrowLeft' : 'ArrowRight';
  const logicalBackward = rtl ? 'ArrowRight' : 'ArrowLeft';
  let target: TreeProjectionNode<T, K> | null = null;

  if (event.key === 'ArrowDown') target = moveNeuTreeTableFocus(props.projection, node, 'next');
  else if (event.key === 'ArrowUp') {
    target = moveNeuTreeTableFocus(props.projection, node, 'previous');
  } else if (event.key === 'Home') target = moveNeuTreeTableFocus(props.projection, node, 'first');
  else if (event.key === 'End') target = moveNeuTreeTableFocus(props.projection, node, 'last');
  else if (event.key === logicalForward) {
    if (node.expandable && !node.expanded) proposeExpansion(node, 'keyboard');
    else if (node.expanded) {
      target = moveNeuTreeTableFocus(props.projection, node, 'first-child');
    }
  } else if (event.key === logicalBackward) {
    if (node.expandable && node.expanded) proposeExpansion(node, 'keyboard');
    else target = moveNeuTreeTableFocus(props.projection, node, 'parent');
  } else if (event.key === ' ' && props.selectionOptions.mode !== 'none') {
    proposeSelection(node, 'keyboard', event);
  } else {
    return;
  }

  event.preventDefault();
  if (target) focusNode(target);
}
function scrollToTarget(target: NeuTreeTableScrollTarget<K>): void {
  const viewport = viewportEl.value;
  if (viewport === undefined) return;
  const projection = props.projection;
  let offset: number | null = null;
  if (target.kind === 'offset') {
    offset = Number.isFinite(target.offset) ? Math.max(0, target.offset) : null;
  } else {
    const index =
      target.kind === 'index'
        ? target.index
        : (projection.nodesByToken.get(neuExactKeyToken(target.key))?.logicalVisibleIndex ?? null);
    if (index === null || !Number.isInteger(index) || index < 0 || index >= projection.visible.length) {
      return;
    }
    offset = neuTreeTableOffsetForIndex(index, rangeWindow.value.itemSize);
  }
  if (offset === null) return;
  offset = Math.min(
    offset,
    Math.max(0, props.projection.visible.length * rangeWindow.value.itemSize - viewport.clientHeight),
  );
  if (target.behavior === 'smooth') {
    viewport.scrollTo({ top: offset, behavior: 'smooth' });
    return;
  }
  viewport.scrollTop = offset;
  updateViewport(
    {
      measured: viewport.clientHeight > 0,
      scrollTop: offset,
      viewportSize: viewport.clientHeight,
    },
    'programmatic',
  );
}
function focusTarget(target: NeuTreeTableFocusTarget<K>): void {
  const projection = props.projection;
  let node: TreeProjectionNode<T, K> | null = null;
  if (target.kind === 'first') node = projection.visible[0] ?? null;
  else if (target.kind === 'last') {
    node = projection.visible[projection.visible.length - 1] ?? null;
  } else if ('key' in target) {
    node = projection.nodesByToken.get(neuExactKeyToken(target.key)) ?? null;
  }
  if (node) focusNode(node);
  else if (projection.visible.length === 0) scheduleFocus({ kind: 'container' });
}
function proposeExpansion(
  node: TreeProjectionNode<T, K>,
  source: NeuTreeTableExpandedKeysChange<K>['source'],
): void {
  if (!node.expandable) return;
  dispatch(
    'expandedKeysProposal',
    proposeNeuTreeTableExpansion(props.expandedKeys, node.key, node.appliedExpanded, source),
  );
}
function proposeSelection(
  node: TreeProjectionNode<T, K>,
  source: 'row' | 'radio' | 'checkbox' | 'keyboard',
  event?: MouseEvent | KeyboardEvent,
): void {
  const anchorKey = anchorState.value;
  dispatch('selectionIntent', {
    kind: 'node',
    key: node.key,
    source,
    anchorKey,
    shiftKey: event?.shiftKey ?? false,
    platformModifier: (event?.ctrlKey ?? false) || (event?.metaKey ?? false),
  });
  if (!(event?.shiftKey ?? false)) anchorState.value = node.key;
}
function proposeEditStart(
  node: TreeProjectionNode<T, K>,
  column: NeuTreeTableColumn<T, F> | null,
  source: 'gesture' | 'keyboard',
): boolean {
  const options = props.editingOptions;
  if (options.mode === 'none') return false;
  if (options.mode === 'cell') {
    if (column?.edit === undefined) return false;
    dispatch('editStateProposal', {
      next: { kind: 'cell', key: node.key, columnId: column.id },
      source,
    });
    return true;
  }
  if (!props.columns.some((candidate) => candidate.edit !== undefined)) return false;
  dispatch('editStateProposal', { next: { kind: 'row', key: node.key }, source });
  return true;
}
function scheduleClickAction(node: TreeProjectionNode<T, K>): void {
  if (rowActionTimer !== null) clearTimeout(rowActionTimer);
  rowActionTimer = setTimeout(() => {
    rowActionTimer = null;
    dispatch('rowActionIntent', { key: node.key, value: node.value, source: 'click' });
  }, 200);
}
function reconcileEditing(): void {
  const state = props.editState;
  const token = treeEditStateToken(state);
  if (state.kind === 'none' || token === null || props.editingOptions.mode === 'none') {
    closedEditToken = null;
    draftSession.value = null;
    pendingEditorFocus.value = null;
    return;
  }
  if (closedEditToken === token) return;
  const node = props.projection.nodesByToken.get(neuExactKeyToken(state.key));
  if (node === undefined) {
    const current = draftSession.value;
    const indexed = props.projection.normalized.nodes.get(neuExactKeyToken(state.key));
    const value = current?.value ?? indexed?.value;
    if (value !== undefined) dispatch('editCancelled', { key: state.key, value, reason: 'hidden' });
    dispatch('editStateProposal', { next: { kind: 'none' }, source: 'hidden' });
    closedEditToken = token;
    draftSession.value = null;
    pendingEditorFocus.value = null;
    return;
  }
  const current = draftSession.value;
  if (current?.token === token) {
    const reconciled = reconcileNeuTreeTableEditSession(current, node.value, props.columns);
    if (reconciled !== current) draftSession.value = reconciled;
    return;
  }
  const created = createNeuTreeTableEditSession(state, node.value, props.columns);
  draftSession.value = created;
  pendingEditorFocus.value = null;
  if (browser && created !== null) {
    const columnId = state.kind === 'cell' ? state.columnId : created.entries.keys().next().value;
    const host = rootEl.value!;
    const origin = host.ownerDocument.activeElement;
    if (typeof columnId === 'string' && origin !== null && host.contains(origin)) {
      pendingEditorFocus.value = { token: node.token, columnId, origin };
    }
  }
}
function closeEditSession(source: 'commit' | 'cancel'): void {
  const session = draftSession.value;
  if (session === null) return;
  closedEditToken = session.token;
  draftSession.value = null;
  pendingEditorFocus.value = null;
  dispatch('editStateProposal', { next: { kind: 'none' }, source });
  scheduleFocus({ kind: 'row', token: neuExactKeyToken(session.state.key) });
}
function rememberFocus(node: TreeProjectionNode<T, K>): void {
  currentKey.value = node.key;
  focusedSnapshot = snapshotNeuTreeTableFocus(node);
}
function focusNode(node: TreeProjectionNode<T, K>): void {
  cancelPendingFocus();
  rememberFocus(node);
  const row = rowElement(node);
  if (row) {
    row.focus({ preventScroll: true });
    return;
  }
  if (!props.virtualizationOptions.enabled) return;
  const viewport = viewportEl.value;
  const offset = neuTreeTableOffsetForIndex(node.logicalVisibleIndex, rangeWindow.value.itemSize);
  if (viewport === undefined || offset === null) return;
  viewport.scrollTop = offset;
  updateViewport(
    {
      measured: viewport.clientHeight > 0,
      scrollTop: offset,
      viewportSize: viewport.clientHeight,
    },
    'programmatic',
  );
  scheduleFocus({ kind: 'row', token: node.token });
}
function updateViewport(
  geometry: TreeVirtualViewportGeometry,
  reason: NeuTreeTableRangeChange['reason'],
): void {
  if (!props.virtualizationOptions.enabled || !geometry.measured) return;
  const current = geometryState.value;
  if (
    current.measured !== geometry.measured ||
    current.scrollTop !== geometry.scrollTop ||
    current.viewportSize !== geometry.viewportSize
  ) {
    geometryState.value = geometry;
  }
  captureVirtualAnchor();
  publishVirtualRange(reason);
}
function captureVirtualAnchor(): void {
  const window = rangeWindow.value;
  const anchor = props.projection.visible[window.visible.start];
  scrollAnchor = anchor
    ? {
        token: anchor.token,
        intraItemOffset: Math.max(
          0,
          geometryState.value.scrollTop - window.visible.start * window.itemSize,
        ),
      }
    : null;
}
function publishVirtualRange(reason: NeuTreeTableRangeChange['reason']): void {
  const virtualization = props.virtualizationOptions;
  if (!virtualization.enabled || !geometryState.value.measured) return;
  const window = rangeWindow.value;
  const next: PublishedTreeVirtualRange = {
    visible: window.visible,
    render: window.render,
    projectionRevision: virtualProjectionRevision.value,
  };
  if (
    lastPublishedRange !== null &&
    lastPublishedRange.projectionRevision === next.projectionRevision &&
    areNeuTreeTableRangesEqual(lastPublishedRange.visible, next.visible) &&
    areNeuTreeTableRangesEqual(lastPublishedRange.render, next.render)
  ) {
    return;
  }
  lastPublishedRange = next;
  dispatch('rangeChanged', { ...next, reason });
}
function reconcileVirtualProjection(): void {
  const revision = virtualProjectionRevision.value;
  if (lastReconciledProjectionRevision === revision) return;
  lastReconciledProjectionRevision = revision;
  const virtualization = props.virtualizationOptions;
  if (!virtualization.enabled || !geometryState.value.measured) return;
  const viewport = viewportEl.value;
  if (viewport === undefined) return;
  const itemSize = normalizeNeuTreeTableItemSize(virtualization.itemSize);
  const anchor = scrollAnchor;
  const retained = anchor ? props.projection.nodesByToken.get(anchor.token) : null;
  const maxOffset = Math.max(0, props.projection.visible.length * itemSize - viewport.clientHeight);
  const nextOffset = Math.min(
    maxOffset,
    retained ? retained.logicalVisibleIndex * itemSize + anchor!.intraItemOffset : viewport.scrollTop,
  );
  if (viewport.scrollTop !== nextOffset) viewport.scrollTop = nextOffset;
  updateViewport(
    {
      measured: viewport.clientHeight > 0,
      scrollTop: nextOffset,
      viewportSize: viewport.clientHeight,
    },
    'hierarchy',
  );
}
function reconcileFocus(): void {
  cancelPendingFocus();
  const projection = props.projection;
  const table = tableElement();
  const active = rootEl.value!.ownerDocument.activeElement;
  const focusWasInside = active !== null && rootEl.value!.contains(active);
  const focusWasContainer = active === table;

  if (projection.visible.length === 0) {
    currentKey.value = null;
    focusedSnapshot = null;
    if (focusWasInside && !focusWasContainer) scheduleFocus({ kind: 'container' });
    return;
  }

  const focusedKey = currentKey.value;
  if (focusedKey === null) {
    if (focusWasContainer) {
      const first = projection.visible[0];
      if (first) {
        rememberFocus(first);
        scheduleFocus({ kind: 'row', token: first.token });
      }
    }
    return;
  }

  const retained = projection.nodesByToken.get(neuExactKeyToken(focusedKey));
  if (retained) {
    focusedSnapshot = snapshotNeuTreeTableFocus(retained);
    return;
  }

  const resolution = focusedSnapshot
    ? reconcileNeuTreeTableFocus(projection, focusedSnapshot)
    : { kind: 'row' as const, node: projection.visible[0] as TreeProjectionNode<T, K> };
  if (resolution.kind === 'container') {
    currentKey.value = null;
    focusedSnapshot = null;
    if (focusWasInside) scheduleFocus(resolution);
    return;
  }
  rememberFocus(resolution.node);
  if (focusWasInside) scheduleFocus({ kind: 'row', token: resolution.node.token });
}
function scheduleFocus(
  target: { readonly kind: 'container' } | { readonly kind: 'row'; readonly token: string },
): void {
  if (!browser) return;
  pendingFocus = afterRender(() => {
    pendingFocus = null;
    if (target.kind === 'container') tableElement()?.focus({ preventScroll: true });
    else {
      const node = props.projection.nodesByToken.get(target.token);
      if (node) rowElement(node)?.focus({ preventScroll: true });
    }
  });
}
function cancelPendingFocus(): void {
  pendingFocus?.destroy();
  pendingFocus = null;
}
function tableElement(): HTMLTableElement | null {
  return rootEl.value!.querySelector<HTMLTableElement>('table[role="treegrid"]');
}
function rowElement(node: TreeProjectionNode<T, K>): HTMLTableRowElement | null {
  return (
    [...(tableElement()?.querySelectorAll<HTMLTableRowElement>('tr[data-node-key]') ?? [])].find(
      (candidate) => candidate.dataset['nodeKey'] === node.token,
    ) ?? null
  );
}
function isInteractiveTarget(target: HTMLElement | null): boolean {
  const interactive =
    target?.closest?.(
      'button,input,textarea,select,a[href],[contenteditable]:not([contenteditable="false"]),[role="button"],[role="link"]',
    ) ?? null;
  return interactive !== null;
}
function nodeFromEvent(event: Event): TreeProjectionNode<T, K> | null {
  const target = event.target as HTMLElement | null;
  const row = target?.closest<HTMLTableRowElement>('tr[data-node-key]') ?? null;
  if (!row || !rootEl.value!.contains(row)) return null;
  const index = Number(row.dataset['logicalIndex']);
  if (!Number.isInteger(index) || index < 0) return null;
  const node = props.projection.visible[index] ?? null;
  return node?.token === row.dataset['nodeKey'] ? node : null;
}
function columnFromEvent(event: Event): NeuTreeTableColumn<T, F> | null {
  const target = event.target as HTMLElement | null;
  const cell = target?.closest<HTMLElement>('td[data-column-id]') ?? null;
  if (cell === null || !rootEl.value!.contains(cell)) return null;
  return props.columns.find((column) => column.id === cell.dataset['columnId']) ?? null;
}
function rowDirection(target: EventTarget | null): 'ltr' | 'rtl' {
  const row = target as HTMLElement | null;
  const declaredDirection = row?.closest<HTMLElement>('[dir]')?.getAttribute('dir');
  if (declaredDirection === 'rtl') return 'rtl';
  if (declaredDirection === 'ltr') return 'ltr';
  return row?.ownerDocument.defaultView?.getComputedStyle(row).direction === 'rtl' ? 'rtl' : 'ltr';
}
function reconcile() {
  reconcileVirtualProjection();
  reconcileEditing();
  if (rootEl.value) {
    if (committingFilter)
      requestAnimationFrame(() => {
        if (rootEl.value) reconcileFocus();
      });
    else reconcileFocus();
  }
}
watch(
  [
    projectionFingerprint,
    () => props.projection,
    () => props.columns,
    () => props.editState,
    () => props.editingOptions,
  ],
  reconcile,
);
onMounted(reconcile);
onBeforeUnmount(() => {
  cancelPendingFocus();
  if (searchTimer !== null) clearTimeout(searchTimer);
  if (rowActionTimer !== null) clearTimeout(rowActionTimer);
  for (const timer of filterTimers.values()) clearTimeout(timer);
  filterTimers.clear();
  draftSession.value = null;
});
defineExpose({ scrollToTarget, focusTarget });
</script>
<template>
  <neu-tree-table-private-renderer ref="rootEl" data-neu-tree-table-renderer="basic"
    ><template v-if="toolbarTemplate"
      ><div class="neu-tree-table2__toolbar"><slot name="toolbar" /></div></template
    ><template v-if="showSearch"
      ><div class="neu-tree-table2__query-bar"
        ><input
          type="search"
          class="neu-tree-table2__search"
          aria-label="Search"
          v-live-value="searchValue()"
          @input="onSearchInput($event)"
          @change="onSearchCommit($event)" /></div></template
    ><div
      class="neu-tree-table2__viewport"
      :data-density="appearance.density"
      :data-borders="appearance.borders"
      :data-responsive="appearance.responsive"
      :class="{
        'neu-tree-table2__viewport--striped': appearance.striped,
        'neu-tree-table2__viewport--sticky-header': appearance.stickyHeader,
        'neu-tree-table2__viewport--virtual': virtualizationOptions.enabled,
      }"
      ref="viewportEl"
      ><table
        class="neu-tree-table2__table"
        role="treegrid"
        :aria-label="labels.ariaLabel"
        :aria-multiselectable="ariaMultiselectable ?? undefined"
        :aria-rowcount="virtualizationOptions.enabled ? logicalRowCount : undefined"
        :tabindex="containerTabIndex"
        @click="onTableClick($event)"
        @dblclick="onTableDoubleClick($event)"
        @contextmenu="onTableContextMenu($event)"
        ><template v-if="captionTemplate"
          ><caption><slot name="caption" /></caption></template
        ><thead
          ><tr role="row"
            ><template v-for="(column, columnIndex) in columns" :key="column.id"
              ><th
                role="columnheader"
                scope="col"
                :data-column-id="column.id"
                :aria-sort="ariaSort(column) ?? undefined"
                v-bind="columnAttrs(column)"
                ><template v-if="showToggleAll(column)"
                  ><TreeCheckbox
                    :controlId="checkboxId('header')"
                    :release="() => checkboxes.delete('header')"
                    :header="true"
                    :ariaLabel="labels.selection"
                    :checked="selectionModel.header.checked"
                    :indeterminate="selectionModel.header.indeterminate"
                    :disabled="selectionModel.header.disabled"
                    @activate="onToggleAll()" /></template
                ><template v-if="column.sort"
                  ><button
                    type="button"
                    class="neu-tree-table2__sort"
                    :data-sort-priority="sortPriority(column)"
                    :data-sort-column="column.id"
                    ><template v-if="headerTemplate(column.id)"
                      ><slot
                        :name="'header-' + column.id"
                        v-bind="headerContext(column, columnIndex)" /></template
                    ><template v-else>{{ ' ' }}{{ column.header }}{{ ' ' }}</template></button
                  ></template
                ><template v-else-if="headerTemplate(column.id)"
                  ><slot
                    :name="'header-' + column.id"
                    v-bind="headerContext(column, columnIndex)" /></template
                ><template v-else>{{ ' ' }}{{ column.header }}{{ ' ' }}</template></th
              ></template
            ></tr
          ><template v-if="showFilterRow"
            ><tr role="row" class="neu-tree-table2__filter-row"
              ><template v-for="(column, $index) in columns" :key="column.id"
                ><th role="columnheader" scope="col" :data-filter-column-id="column.id"
                  ><template v-if="column.filter"
                    ><input
                      type="text"
                      class="neu-tree-table2__filter"
                      :aria-label="'Filter ' + column.header"
                      v-live-value="filterValue(column)"
                      @input="onFilterInput(column, $event)"
                      @change="
                        onFilterCommit(column, $event)
                      " /></template></th></template></tr></template></thead
        ><tbody @focusin="onBodyFocus($event)" @keydown="onBodyKeydown($event)"
          ><template v-if="logicalRowCount === 0 && rootStatus === 'loading'"
            ><tr role="row" class="neu-tree-table2__state-row" data-state="loading"
              ><td role="gridcell" :colspan="columnCount"
                ><template v-if="loadingTemplate"><slot name="loading" v-bind="stateContext" /></template
                ><template v-else>{{ ' ' }}{{ labels.loading }}{{ ' ' }}</template></td
              ></tr
            ></template
          ><template v-else-if="logicalRowCount === 0 && rootStatus === 'error'"
            ><tr role="row" class="neu-tree-table2__state-row" data-state="error"
              ><td role="gridcell" :colspan="columnCount"
                ><template v-if="errorTemplate"><slot name="error" v-bind="stateContext" /></template
                ><template v-else>{{ ' ' }}{{ labels.error }}{{ ' ' }}</template></td
              ></tr
            ></template
          ><template v-else-if="logicalRowCount === 0"
            ><tr role="row" class="neu-tree-table2__state-row" data-state="empty"
              ><td role="gridcell" :colspan="columnCount"
                ><template v-if="emptyTemplate"><slot name="empty" /></template
                ><template v-else>{{ ' ' }}{{ labels.empty }}{{ ' ' }}</template></td
              ></tr
            ></template
          ><template v-else
            ><template v-if="virtualizationOptions.enabled && spacerBefore > 0"
              ><tr
                role="presentation"
                class="neu-tree-table2__virtual-spacer"
                data-virtual-spacer="before"
                aria-hidden="true"
                ><td
                  role="presentation"
                  :colspan="columnCount"
                  :style="{
                    'block-size': spacerBefore == null ? undefined : spacerBefore + 'px',
                  }" /></tr></template
            ><template v-for="(node, $index) in rows" :key="node.token"
              ><tr
                role="row"
                v-bind="{
                  ...(rowClass(node) ? { class: rowClass(node) } : {}),
                  ...(virtualRowSize == null ? {} : { style: { blockSize: virtualRowSize + 'px' } }),
                }"
                :data-node-key="node.token"
                :data-logical-index="node.logicalVisibleIndex"
                :aria-rowindex="virtualizationOptions.enabled ? node.logicalVisibleIndex + 1 : undefined"
                :tabindex="node.token === rovingToken ? 0 : -1"
                :aria-level="node.depth + 1"
                :aria-expanded="node.expandable ? node.expanded : undefined"
                :aria-selected="
                  selectionOptions.mode === 'none' ? undefined : selectionState(node).selected
                "
                :aria-posinset="node.siblingIndex + 1"
                :aria-setsize="node.siblingCount ?? undefined"
                ><template v-for="(column, columnIndex) in columns" :key="column.id"
                  ><td
                    role="gridcell"
                    :data-column-id="column.id"
                    :data-column-header="column.header"
                    v-bind="columnAttrs(column)"
                    ><template v-if="isEditing(node, column)"
                      ><template v-if="editorTemplate(column.id)"
                        ><slot
                          :name="'editor-' + column.id"
                          v-bind="editorContext(node, column, columnIndex)" /></template
                      ><template v-else
                        ><TreeEditor
                          :editorId="editorId(node, column)"
                          :label="column.header"
                          :value="editDraftValue(column.id)"
                          :error="editError()"
                          :setValue="editorContext(node, column, columnIndex).update"
                          :commit="editorContext(node, column, columnIndex).commit"
                          :cancel="editorContext(node, column, columnIndex).cancel"
                          @vue:mounted="editorRevision++" /></template></template
                    ><template v-else-if="isTreeColumn(column)"
                      ><div
                        class="neu-tree-table2__tree-cell"
                        :style="{
                          'padding-inline-start':
                            node.depth * hierarchyOptions.indentSize == null
                              ? undefined
                              : node.depth * hierarchyOptions.indentSize + 'px',
                        }"
                        ><template v-if="node.expandable"
                          ><button
                            type="button"
                            class="neu-tree-table2__expander"
                            tabindex="-1"
                            :aria-label="node.expanded ? labels.collapse : labels.expand"
                            :aria-expanded="node.expanded"
                            ><svg
                              aria-hidden="true"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            >
                              <path
                                :d="node.expanded ? 'm6 9 6 6 6-6' : 'm9 6 6 6-6 6'"
                              /></svg></button></template
                        ><template v-if="selectionIndicator(node)"
                          ><template v-if="selectionIndicator(node) === 'checkbox'"
                            ><TreeCheckbox
                              :controlId="checkboxId(node.token)"
                              :release="() => checkboxes.delete(node.token)"
                              :ariaLabel="labels.selection"
                              :checked="selectionState(node).selected"
                              :indeterminate="selectionState(node).indeterminate"
                              :disabled="selectionState(node).disabled"
                              @activate="onCheckboxToggle(node, $event)" /></template
                          ><template v-else
                            ><label
                              class="neu-tree-table2__selection-indicator neu-radio"
                              :class="{
                                'neu-radio--checked': selectionState(node).selected,
                                'neu-radio--disabled': selectionState(node).disabled,
                              }"
                              @click="$event.stopPropagation()"
                              ><input
                                class="neu-radio__input"
                                data-selection-indicator=""
                                tabindex="-1"
                                :type="selectionIndicator(node)!"
                                :aria-label="labels.selection"
                                :aria-checked="selectionState(node).selected"
                                v-checked="selectionState(node).selected"
                                :disabled="selectionState(node).disabled"
                                @click="onTableClick($event)" /><span
                                class="neu-radio__circle"
                                aria-hidden="true"
                                :class="{ 'neu-radio__circle--checked': selectionState(node).selected }"
                                ><span class="neu-radio__dot" /></span></label></template></template
                        ><span class="neu-tree-table2__node-content"
                          ><template v-if="nodeTemplate"
                            ><slot name="node" v-bind="nodeContext(node)" /></template
                          ><template v-else-if="cellTemplate(column.id)"
                            ><slot
                              :name="'cell-' + column.id"
                              v-bind="cellContext(node, column, columnIndex)" /></template
                          ><template v-else
                            >{{ ' ' }}{{ present(node.value, column) }}{{ ' ' }}</template
                          ></span
                        ></div
                      ></template
                    ><template v-else-if="cellTemplate(column.id)"
                      ><slot
                        :name="'cell-' + column.id"
                        v-bind="cellContext(node, column, columnIndex)" /></template
                    ><template v-else>{{ ' ' }}{{ present(node.value, column) }}{{ ' ' }}</template></td
                  ></template
                ></tr
              ></template
            ><template v-if="virtualizationOptions.enabled && spacerAfter > 0"
              ><tr
                role="presentation"
                class="neu-tree-table2__virtual-spacer"
                data-virtual-spacer="after"
                aria-hidden="true"
                ><td
                  role="presentation"
                  :colspan="columnCount"
                  :style="{
                    'block-size': spacerAfter == null ? undefined : spacerAfter + 'px',
                  }" /></tr></template></template></tbody
        ><template v-if="hasFooter"
          ><tfoot
            ><template v-if="footerTemplates.size > 0"
              ><tr role="row"
                ><template v-for="(column, columnIndex) in columns" :key="column.id"
                  ><td role="gridcell" :data-column-id="column.id"
                    ><template v-if="footerTemplate(column.id)"
                      ><slot
                        :name="'footer-' + column.id"
                        v-bind="
                          headerContext(column, columnIndex)
                        " /></template></td></template></tr></template
            ><template v-if="summaryTemplate"
              ><tr role="row"
                ><td role="gridcell" :colspan="columnCount"
                  ><slot name="summary" /></td></tr></template></tfoot></template></table></div
  ></neu-tree-table-private-renderer>
</template>
<style scoped lang="scss" src="./neu-tree-table-renderer.component.scss"></style>
