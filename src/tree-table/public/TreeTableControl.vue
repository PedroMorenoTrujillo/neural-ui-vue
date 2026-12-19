<script lang="ts">
const EMPTY_HIERARCHY = {
  hierarchyRevision: 0,
  queryRevision: 0,
  roots: {
    status: 'loaded',
    keys: [],
    relationRevision: 0,
    appliedRequestId: null,
    total: 0,
    completeness: 'complete',
  },
  children: [],
} as const;
</script>
<script setup lang="ts" generic="T extends object, K extends NeuTreeTableKey, F extends string">
import { type Slot, type Slots, computed, ref, watchEffect, onBeforeUnmount } from 'vue';
import TreeRenderer from '../internal/renderer/TreeRenderer.vue';
import {
  normalizeNeuTreeTableHierarchy,
  projectNormalizedNeuTreeTableHierarchy,
  type TreeDiagnostic,
} from '../internal/hierarchy/neu-tree-table-hierarchy';
import { buildNeuTreeTableQueryProjection } from '../internal/query/neu-tree-table-query';
import {
  createNeuTreeTableRemoteState,
  destroyNeuTreeTableRemote,
  reduceNeuTreeTableRemote,
  retryNeuTreeTableRemote,
  type TreeRemoteCoordinatorState,
  type TreeRemoteSnapshot,
} from '../internal/remote/neu-tree-table-remote';
import {
  buildNeuTreeTableSelectionModel,
  proposeNeuTreeTableSelection,
  type TreeSelectionIntent,
} from '../internal/selection/neu-tree-table-selection';
import type {
  NeuTreeTableAppearance,
  NeuTreeTableCellContext,
  NeuTreeTableColumn,
  NeuTreeTableDataMode,
  NeuTreeTableDataRequest,
  NeuTreeTableEditCancel,
  NeuTreeTableEditChange,
  NeuTreeTableEditCommit,
  NeuTreeTableEditorContext,
  NeuTreeTableEditingOptions,
  NeuTreeTableEditState,
  NeuTreeTableExpandedKeysChange,
  NeuTreeTableExportOptions,
  NeuTreeTableExportOutcome,
  NeuTreeTableExportRequest,
  NeuTreeTableFeatureError,
  NeuTreeTableFilterOptions,
  NeuTreeTableFocusTarget,
  NeuTreeTableHeaderContext,
  NeuTreeTableHierarchy,
  NeuTreeTableHierarchyOptions,
  NeuTreeTableInteractionOptions,
  NeuTreeTableKey,
  NeuTreeTableLabels,
  NeuTreeTableLayoutChange,
  NeuTreeTableLayoutState,
  NeuTreeTableNodeContext,
  NeuTreeTablePaginationOptions,
  NeuTreeTableQuery,
  NeuTreeTableRangeChange,
  NeuTreeTableRetryTarget,
  NeuTreeTableRowAction,
  NeuTreeTableRowOptions,
  NeuTreeTableScrollTarget,
  NeuTreeTableSelection,
  NeuTreeTableSelectionChange,
  NeuTreeTableSelectionOptions,
  NeuTreeTableSortOptions,
  NeuTreeTableStateContext,
  NeuTreeTableVirtualizationOptions,
} from './neu-tree-table.types';

interface HierarchyDiagnostic<K extends NeuTreeTableKey> {
  readonly code: NeuTreeTableFeatureError extends infer ErrorType
    ? ErrorType extends { readonly feature: 'hierarchy'; readonly code: infer Code }
      ? Code
      : never
    : never;
  readonly fingerprint: string;
  readonly error: unknown;
  readonly key?: K;
}

const publicSlots = defineSlots<{
  caption?: Slot;
  toolbar?: Slot;
  summary?: Slot;
  empty?: Slot;
  loading?: Slot<NeuTreeTableStateContext>;
  error?: Slot<NeuTreeTableStateContext>;
  node?: Slot<NeuTreeTableNodeContext<T, K>>;
  [name: `header-${string}`]: Slot<NeuTreeTableHeaderContext<T, F>> | undefined;
  [name: `footer-${string}`]: Slot<NeuTreeTableHeaderContext<T, F>> | undefined;
  [name: `cell-${string}`]: Slot<NeuTreeTableCellContext<T, K, F>> | undefined;
  [name: `editor-${string}`]: Slot<NeuTreeTableEditorContext<T, K, F>> | undefined;
}>();
// Forward column slots by their runtime names, including consumer-defined column IDs.
const slots: Slots = publicSlots;
const browser = typeof window !== 'undefined';
const renderer = ref<{
  scrollToTarget: (t: NeuTreeTableScrollTarget<K>) => void;
  focusTarget: (t: NeuTreeTableFocusTarget<K>) => void;
}>();
const props = withDefaults(
  defineProps<{
    dataMode?: NeuTreeTableDataMode;
    data?: readonly T[];
    hierarchy?: NeuTreeTableHierarchy<K>;
    query?: NeuTreeTableQuery<F>;
    columns?: readonly NeuTreeTableColumn<T, F>[];
    rowKey: (value: T) => K;
    expandedKeys?: readonly K[];
    selection?: NeuTreeTableSelection<K>;
    layout?: NeuTreeTableLayoutState;
    editState?: NeuTreeTableEditState<K>;
    sortOptions?: NeuTreeTableSortOptions;
    filterOptions?: NeuTreeTableFilterOptions<T, F>;
    paginationOptions?: NeuTreeTablePaginationOptions;
    selectionOptions?: NeuTreeTableSelectionOptions<T>;
    virtualizationOptions?: NeuTreeTableVirtualizationOptions;
    editingOptions?: NeuTreeTableEditingOptions<T, K, F>;
    hierarchyOptions: NeuTreeTableHierarchyOptions;
    rowOptions?: NeuTreeTableRowOptions<T>;
    appearance?: NeuTreeTableAppearance;
    labels?: NeuTreeTableLabels;
    interactionOptions?: NeuTreeTableInteractionOptions;
    exportOptions?: NeuTreeTableExportOptions;
  }>(),
  {
    dataMode: 'client',
    data: () => [],
    hierarchy: () => EMPTY_HIERARCHY as NeuTreeTableHierarchy<K>,
    query: () => ({
      page: 0,
      pageSize: 25,
      search: '',
      sort: [],
      filters: null,
    }),
    columns: () => [],
    expandedKeys: () => [],
    selection: () => ({
      kind: 'keys',
      keys: [],
    }),
    layout: () => ({
      order: [],
      hidden: [],
      widths: {},
      pinnedStart: [],
      pinnedEnd: [],
    }),
    editState: () => ({
      kind: 'none',
    }),
    sortOptions: () => ({
      mode: 'single',
      removable: true,
      defaultDirection: 'asc',
      resetRootPageOnChange: true,
    }),
    filterOptions: () => ({
      surfaces: [],
      globalFields: [],
      predicates: {},
      debounceMs: 0,
      commit: 'immediate',
    }),
    paginationOptions: () => ({
      enabled: false,
      pageSizeOptions: [],
      position: 'bottom',
      report: 'none',
    }),
    selectionOptions: () => ({ mode: 'none' }),
    virtualizationOptions: () => ({ enabled: false }),
    editingOptions: () => ({ mode: 'none' }),
    rowOptions: () => ({}),
    appearance: () => ({
      density: 'normal',
      borders: 'rows',
      striped: false,
      stickyHeader: false,
      responsive: 'contained-scroll',
    }),
    labels: () => ({
      ariaLabel: 'Tree table',
      empty: 'No data',
      loading: 'Loading',
      error: 'Unable to load tree data',
      retry: 'Retry',
      expand: 'Expand node',
      collapse: 'Collapse node',
      selection: 'Selection',
      pagination: 'Pagination',
    }),
    interactionOptions: () => ({
      navigation: 'row',
      wrapFocus: false,
      announceChanges: false,
      contextMenuAction: false,
    }),
    exportOptions: () => ({
      formats: [],
      defaultFilename: 'tree-table',
    }),
  },
);
const dispatch = defineEmits<{
  queryChange: [NeuTreeTableQuery<F>];
  expandedKeysChange: [NeuTreeTableExpandedKeysChange<K>];
  selectionChange: [NeuTreeTableSelectionChange<T, K>];
  layoutChange: [NeuTreeTableLayoutChange];
  editStateChange: [NeuTreeTableEditChange<K>];
  dataRequest: [NeuTreeTableDataRequest<K, F>];
  rangeChange: [NeuTreeTableRangeChange];
  rowAction: [NeuTreeTableRowAction<T, K>];
  editCommit: [NeuTreeTableEditCommit<T, K, F>];
  editCancel: [NeuTreeTableEditCancel<T, K>];
  exportRequest: [NeuTreeTableExportRequest<F>];
  featureError: [NeuTreeTableFeatureError];
}>();
function templates() {
  const map = (name: string) =>
    new Map(
      Object.keys(slots)
        .filter((k) => k.startsWith(name + '-'))
        .map((k) => [k.slice(name.length + 1), slots[k]!]),
    );
  return {
    captionTemplate: slots.caption,
    toolbarTemplate: slots.toolbar,
    summaryTemplate: slots.summary,
    emptyTemplate: slots.empty,
    loadingTemplate: slots.loading,
    errorTemplate: slots.error,
    nodeTemplate: slots.node,
    headerTemplates: map('header'),
    cellTemplates: map('cell'),
    editorTemplates: map('editor'),
    footerTemplates: map('footer'),
  };
}
let destroyed = false;
let lastDiagnosticSnapshot = '';
let remoteState: TreeRemoteCoordinatorState = createNeuTreeTableRemoteState();
const visibleColumns = computed(() => {
  const columns = props.columns;
  const byId = new Map(columns.map((column) => [column.id, column] as const));
  const hidden = new Set(props.layout.hidden);
  const ordered: NeuTreeTableColumn<T, F>[] = [];
  const included = new Set<string>();
  for (const id of props.layout.order) {
    const column = byId.get(id);
    if (!column || hidden.has(id) || included.has(id)) continue;
    included.add(id);
    ordered.push(column);
  }
  for (const column of columns) {
    if (hidden.has(column.id) || included.has(column.id)) continue;
    included.add(column.id);
    ordered.push(column);
  }
  return ordered;
});
const treeColumnValid = computed(() =>
  visibleColumns.value.some((column) => column.id === props.hierarchyOptions.treeColumnId),
);
const rootError = computed(() => {
  const roots = props.hierarchy.roots;
  return roots.status === 'error' ? roots.error : undefined;
});
const normalizedHierarchy = computed(() =>
  normalizeNeuTreeTableHierarchy(props.data, props.rowKey, props.hierarchy),
);
const queryProjection = computed(() =>
  buildNeuTreeTableQueryProjection({
    normalized: normalizedHierarchy.value,
    query: props.query,
    columns: props.columns,
    filterOptions: props.filterOptions,
    sortOptions: props.sortOptions,
    dataMode: props.dataMode,
  }),
);
const projection = computed(() =>
  projectNormalizedNeuTreeTableHierarchy(
    normalizedHierarchy.value,
    props.expandedKeys,
    queryProjection.value,
  ),
);
const selectionModel = computed(() =>
  buildNeuTreeTableSelectionModel(projection.value, props.selection, props.selectionOptions),
);
const hierarchyDiagnostics = computed<readonly HierarchyDiagnostic<K>[]>(() => {
  const diagnostics: HierarchyDiagnostic<K>[] = normalizedHierarchy.value.diagnostics.map(
    (diagnostic: TreeDiagnostic<K>) => ({
      code: diagnostic.code,
      fingerprint: diagnostic.fingerprint,
      error: diagnostic,
      key: diagnostic.key,
    }),
  );
  if (!treeColumnValid.value) {
    const treeColumnId = props.hierarchyOptions.treeColumnId;
    diagnostics.push({
      code: 'invalid-tree-column',
      fingerprint: `invalid-tree-column|${treeColumnId}`,
      error: new Error(`NeuTreeTable 2 cannot resolve treeColumnId: ${treeColumnId}`),
    });
  }
  return diagnostics;
});
watchEffect(() => {
  const diagnostics = hierarchyDiagnostics.value;
  const snapshot = [
    props.hierarchy.hierarchyRevision,
    props.hierarchy.queryRevision,
    ...diagnostics.map((diagnostic) => diagnostic.fingerprint),
  ].join(';');
  (() => {
    if (snapshot === lastDiagnosticSnapshot) return;
    lastDiagnosticSnapshot = snapshot;
    if (!browser) return;
    for (const diagnostic of diagnostics) {
      dispatch('featureError', {
        feature: 'hierarchy',
        code: diagnostic.code,
        error: diagnostic.error,
      });
    }
  })();
});
const remoteSnapshot = computed<TreeRemoteSnapshot<K, F>>(() => ({
  browser: browser,
  mode: props.dataMode,
  hierarchy: props.hierarchy,
  query: props.query,
  expandedKeys: props.expandedKeys,
  knownKeys: [...normalizedHierarchy.value.nodes.values()].map((node) => node.key),
}));
watchEffect(() => {
  const snapshot = remoteSnapshot.value;
  (() => {
    const transition = reduceNeuTreeTableRemote(remoteState, snapshot);
    remoteState = transition.state;
    for (const request of transition.requests) dispatch('dataRequest', request);
  })();
});
function onExpandedKeysProposal(change: NeuTreeTableExpandedKeysChange<K>): void {
  dispatch('expandedKeysChange', change);
}
// Two click events delivered in one frame share the same controlled selection in the source.
function selectionSnapshot() {
  return {
    model: selectionModel.value,
    selection: props.selection,
    selectionOptions: props.selectionOptions,
  };
}
let clickSelection: ReturnType<typeof selectionSnapshot> | undefined;
function onSelectionIntent(intent: TreeSelectionIntent<K>): void {
  const row = intent.kind === 'node' && intent.source === 'row';
  if (row && !clickSelection) {
    clickSelection = selectionSnapshot();
    requestAnimationFrame(() => {
      clickSelection = undefined;
    });
  }
  const change = proposeNeuTreeTableSelection({
    ...((row && clickSelection) || selectionSnapshot()),
    intent,
  });
  if (change) dispatch('selectionChange', change);
}
function onQueryProposal(query: NeuTreeTableQuery<F>): void {
  dispatch('queryChange', query);
}
function onRangeChanged(change: NeuTreeTableRangeChange): void {
  dispatch('rangeChange', change);
}
function onRowAction(action: NeuTreeTableRowAction<T, K>): void {
  dispatch('rowAction', action);
}
function onEditStateProposal(change: NeuTreeTableEditChange<K>): void {
  dispatch('editStateChange', change);
}
function onEditCommit(change: NeuTreeTableEditCommit<T, K, F>): void {
  dispatch('editCommit', change);
}
function onEditCancel(change: NeuTreeTableEditCancel<T, K>): void {
  dispatch('editCancel', change);
}
function scrollTo(target: NeuTreeTableScrollTarget<K>): void {
  renderer.value?.scrollToTarget(target);
}
function focus(target: NeuTreeTableFocusTarget<K>): void {
  renderer.value?.focusTarget(target);
}
function retryData(target: NeuTreeTableRetryTarget<K>): void {
  const transition = retryNeuTreeTableRemote(remoteState, remoteSnapshot.value, target);
  remoteState = transition.state;
  for (const request of transition.requests) dispatch('dataRequest', request);
}
async function exportData(request: NeuTreeTableExportRequest<F>): Promise<NeuTreeTableExportOutcome> {
  const snapshot = {
    browser: browser,
    active: () => !destroyed,
    mode: props.dataMode,
    request,
    options: props.exportOptions,
    columns: visibleColumns.value,
    projection: projection.value,
    normalized: normalizedHierarchy.value,
    selection: props.selection,
  } as const;
  try {
    const { executeNeuTreeTableExport } = await import('../internal/export/neu-tree-table-export');
    const execution = await executeNeuTreeTableExport(snapshot);
    if (execution.kind === 'delegated') {
      if (!destroyed) dispatch('exportRequest', request);
      return { status: 'delegated' };
    }
    return execution.outcome;
  } catch (error) {
    if (!destroyed) dispatch('featureError', { feature: 'export', error });
    return { status: 'failed', error };
  }
}
onBeforeUnmount(() => {
  destroyed = true;
  remoteState = destroyNeuTreeTableRemote(remoteState);
});
defineExpose({ scrollTo, focus, retryData, export: exportData });
</script>
<template>
  <neu-tree-table class="neu-tree-table2" data-neu-tree-table-version="2"
    ><TreeRenderer
      :projection="projection"
      :expandedKeys="expandedKeys"
      :selectionModel="selectionModel"
      :selectionOptions="selectionOptions"
      :virtualizationOptions="virtualizationOptions"
      :editState="editState"
      :editingOptions="editingOptions"
      :interactionOptions="interactionOptions"
      :query="query"
      :sortOptions="sortOptions"
      :filterOptions="filterOptions"
      :columns="visibleColumns"
      :layout="layout"
      :hierarchyOptions="hierarchyOptions"
      :treeColumnValid="treeColumnValid"
      :rootStatus="hierarchy.roots.status"
      :rootError="rootError"
      :rowOptions="rowOptions"
      :appearance="appearance"
      :labels="labels"
      @expandedKeysProposal="onExpandedKeysProposal($event)"
      @selectionIntent="onSelectionIntent($event)"
      @queryProposal="onQueryProposal($event)"
      @retryRequested="retryData({ kind: 'roots' })"
      @rangeChanged="onRangeChanged($event)"
      @rowActionIntent="onRowAction($event)"
      @editStateProposal="onEditStateProposal($event)"
      @editCommitted="onEditCommit($event)"
      @editCancelled="onEditCancel($event)"
      ref="renderer"
      v-bind="templates()"
      ><template v-for="(_, name) in publicSlots" #[name]="ctx">
        <!-- vue-tsc intersects unrelated slot scopes for a dynamic name. The renderer forwards
             the same name and context together. tests/tree-table-consumer.vue checks each API. -->
        <!-- @vue-expect-error -->
        <slot :name="name" v-bind="ctx ?? {}" /></template></TreeRenderer
  ></neu-tree-table>
</template>
