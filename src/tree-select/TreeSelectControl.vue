<script
  setup
  lang="ts"
  generic="T = NeuTreeSelectNode, V = NeuOptionValue<T>, M extends NeuSelectionMode = 'single'"
>
import type { FlatNode } from './types';
import {
  shallowRef,
  inject,
  ref,
  computed,
  watch,
  getCurrentInstance,
  onMounted,
  onBeforeUnmount,
  shallowReactive,
  nextTick,
} from 'vue';
import { useNeuId, nextNeuId } from '../internal/id';
import { NEU_OVERLAY_DISMISS_GUARD, allowsNeuOverlayDismissal } from '../foundation/overlay-dismiss';
import { walkNeuTreeDepthFirst } from '../internal/neu-tree-traversal';
import {
  NeuTreeNavigationController,
  type NeuTreeNavigationItem,
} from '../internal/neu-tree-navigation-controller';
import { vLiveValue } from '../internal/native-state';
import ConnectedPanel from '../internal/ConnectedPanel.vue';
import {
  type NeuOptionAccessor,
  type NeuOptionDisabledAccessor,
  type NeuOptionLabelAccessor,
  type NeuOptionValue,
  type NeuOptionValueAccessor,
  type NeuSelectionMode,
  type NeuSelectionValue,
  type NeuViewportRange,
  neuOptionValuesEqual,
  readNeuOptionAccessor,
  resolveNeuOptionDisabled,
  resolveNeuOptionLabel,
  resolveNeuOptionValue,
} from '../option-api/neu-option-api';
import type {
  NeuTreeSelectNode,
  NeuTreeSelectChildrenRequest,
  NeuTreeSelectSelectionStrategy,
  NeuTreeSelectVirtualizationOptions,
} from './types';
type UnknownRecord = Record<PropertyKey, unknown>;
const NEGATIVE_ZERO_TOKEN = Symbol('neu-tree-select-negative-zero');

function selectionToken(value: unknown): unknown {
  return typeof value === 'number' && Object.is(value, -0) ? NEGATIVE_ZERO_TOKEN : value;
}

const props = withDefaults(
  defineProps<{
    nodes?: readonly T[];
    optionLabel?: NeuOptionLabelAccessor<T> | null;
    optionValue?: NeuOptionValueAccessor<T, V> | null;
    optionDisabled?: NeuOptionDisabledAccessor<T> | null;
    optionChildren?: NeuOptionAccessor<T, readonly T[]> | null;
    label?: string;
    placeholder?: string;
    emptyLabel?: string;
    searchPlaceholder?: string;
    searchable?: boolean;
    mode?: M;
    selectionStrategy?: NeuTreeSelectSelectionStrategy;
    expandedKeys?: readonly V[];
    virtualizationOptions?: Readonly<NeuTreeSelectVirtualizationOptions>;
    clearable?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    touched?: boolean;
    clearLabel?: string;
  }>(),
  {
    nodes: () => [],
    optionLabel: null,
    optionValue: null,
    optionDisabled: null,
    optionChildren: null,
    label: '',
    placeholder: 'Select...',
    emptyLabel: 'No options found',
    searchPlaceholder: 'Search...',
    searchable: true,
    mode: () => 'single' as M,
    selectionStrategy: 'independent',
    expandedKeys: () => [],
    virtualizationOptions: () => ({}),
    clearable: false,
    disabled: false,
    readonly: false,
    touched: false,
    clearLabel: 'Clear selection',
  },
);
const dispatch = defineEmits<{
  opened: [];
  closed: [];
  expandedKeysChange: [readonly V[]];
  nodeExpanded: [T];
  nodeCollapsed: [T];
  childrenRequest: [NeuTreeSelectChildrenRequest<V>];
  rangeChange: [NeuViewportRange];
  filter: [{ query: string }];
  cleared: [];
  touch: [];
}>();
const host = ref<HTMLElement>();
const trigger = ref<HTMLButtonElement>();
const panel = ref<InstanceType<typeof ConnectedPanel>>();
const triggerId = useNeuId('neu-tree-select-');
const panelId = useNeuId('neu-tree-select-panel-');
const app = getCurrentInstance()!.appContext.app;
const paneId = ref('');
const dismissGuard = inject(NEU_OVERLAY_DISMISS_GUARD, null);
const navigation = shallowReactive(new NeuTreeNavigationController());
let destroyed = false;
const value = defineModel<NeuSelectionValue<V, M> | null>('value', { default: null });
const model = shallowRef<NeuSelectionValue<V, M> | null>(value.value);
watch(
  value,
  (v) => {
    model.value = v;
  },
  { flush: 'sync' },
);
function updateValue(v: NeuSelectionValue<V, M>) {
  model.value = v;
  value.value = v;
}
function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null;
}
let panelAttached = false;
function onPanelAttached(): void {
  if (destroyed || panelAttached) return;
  panelAttached = true;
  dispatch('opened');
}
function onPanelDetached(): void {
  const wasAttached = panelAttached;
  panelAttached = false;
  if (destroyed) return;
  close();
  if (wasAttached) dispatch('closed');
}
function onFilterInput(event: Event): void {
  if (destroyed || isDisabled.value) return;
  const query = (event.target as HTMLInputElement).value;
  if (query === searchTerm.value) return;
  searchTerm.value = query;
  queryRevision.value++;
  virtualStart.value = 0;
  dispatch('filter', { query });
}
const isOpen = shallowRef(false);
const searchTerm = shallowRef('');
const virtualStart = shallowRef(0);
const panelWidth = shallowRef<number | string>('');
const queryRevision = shallowRef(0);
let nextChildrenRequestId = 1;
let focusLastOnAttach = false;
const isDisabled = computed(() => props.disabled);
const isMultiple = computed(() => props.mode === 'multiple');
const currentValues = computed<readonly V[]>(() => {
  const value = model.value;
  if (value == null) return [];
  return isMultiple.value ? ([...(value as readonly V[])] as readonly V[]) : [value as V];
});
const currentValueTokens = computed(
  () => new Set(currentValues.value.map((value) => selectionToken(value))),
);
const effectiveVirtualization = computed(() => {
  const options = props.virtualizationOptions;
  return {
    enabled: options.enabled === true,
    itemSize: Math.max(24, options.itemSize ?? 40),
    viewportHeight: Math.max(40, options.viewportHeight ?? 240),
    buffer: Math.max(0, options.buffer ?? 3),
  };
});
const allNodes = computed(() => flatten(props.nodes));
const selectedNodes = computed(() =>
  allNodes.value.filter((item) => isSelected(item.value)).map((item) => item.node),
);
const selectedLabel = computed(() => {
  const selected = selectedNodes.value;
  if (!selected.length) {
    return '';
  }
  return isMultiple.value ? `${selected.length} selected` : optionLabelOf(selected[0]);
});
const selectedNode = computed(() => selectedNodes.value[0] ?? null);
const visibleNodes = computed(() => {
  const q = searchTerm.value.trim().toLowerCase();
  const nodes = q ? allNodes.value : flattenVisible(props.nodes);
  return q ? nodes.filter((item) => item.label.toLowerCase().includes(q)) : nodes;
});
const selectionStates = computed(() => {
  const nodes = allNodes.value;
  const states = new Map<string, 'checked' | 'mixed' | 'unchecked'>();
  if (!isMultiple.value || props.selectionStrategy === 'independent') {
    for (const item of nodes) states.set(item.trackBy, isSelected(item.value) ? 'checked' : 'unchecked');
    return states;
  }
  const childrenByParent = new Map<string, FlatNode<T, V>[]>();
  for (const item of nodes) {
    if (!item.parentTrackBy || item.disabled) continue;
    const children = childrenByParent.get(item.parentTrackBy) ?? [];
    children.push(item);
    childrenByParent.set(item.parentTrackBy, children);
  }
  for (let index = nodes.length - 1; index >= 0; index -= 1) {
    const item = nodes[index];
    const selected = isSelected(item.value);
    const children = childrenByParent.get(item.trackBy) ?? [];
    if (!children.length) {
      states.set(item.trackBy, selected ? 'checked' : 'unchecked');
      continue;
    }
    const childStates = children.map((child) => states.get(child.trackBy) ?? 'unchecked');
    states.set(
      item.trackBy,
      selected && childStates.every((state) => state === 'checked')
        ? 'checked'
        : selected || childStates.some((state) => state !== 'unchecked')
          ? 'mixed'
          : 'unchecked',
    );
  }
  return states;
});
const renderedNodes = computed(() => {
  if (!effectiveVirtualization.value.enabled) return visibleNodes.value;
  const { itemSize, viewportHeight, buffer } = effectiveVirtualization.value;
  const visibleCount = Math.ceil(viewportHeight / itemSize);
  return visibleNodes.value.slice(
    virtualRenderStart.value,
    virtualRenderStart.value + visibleCount + buffer * 2,
  );
});
const virtualRenderStart = computed(() =>
  Math.max(0, virtualStart.value - effectiveVirtualization.value.buffer),
);
function toggle(): void {
  if (!isDisabled.value) {
    isOpen.value ? close() : openPanel(false);
  }
}
function focus(): void {
  if (!isDisabled.value) trigger.value?.focus({ preventScroll: true });
}
function reset(): void {
  if (searchTerm.value) queryRevision.value++;
  searchTerm.value = '';
  virtualStart.value = 0;
  navigation.setItems([]);
  close();
}
function close(): void {
  if (!isOpen.value) return;
  isOpen.value = false;
  queueMicrotask(() => {
    if (!destroyed) trigger.value?.focus({ preventScroll: true });
  });
}
function onCompositeFocusOut(event: FocusEvent): void {
  const related = event.relatedTarget as Node | null;
  const panel = host.value!.ownerDocument.getElementById(panelId);
  if (related && (host.value!.contains(related) || panel?.contains(related))) return;
  dispatch('touch');
}
function requestClose(reason: 'escape' | 'outside-pointer', event: Event): void {
  if (
    !allowsNeuOverlayDismissal(dismissGuard, {
      source: 'tree-select',
      reason,
      originalEvent: event,
    })
  )
    return;
  if (!isOpen.value) return;
  close();
}
function clear(event: Event): void {
  event.stopPropagation();
  if (destroyed || isDisabled.value || props.readonly) return;
  commit([]);
  if (!destroyed) dispatch('cleared');
}
function isSelected(value: V): boolean {
  return currentValueTokens.value.has(selectionToken(value));
}
function isExpanded(value: V): boolean {
  return props.expandedKeys.some((key) => neuOptionValuesEqual(key, value));
}
function selectionState(item: FlatNode<T, V>): 'checked' | 'mixed' | 'unchecked' {
  return selectionStates.value.get(item.trackBy) ?? 'unchecked';
}
function selectNode(node: T): void {
  if (isOptionDisabled(node) || isDisabled.value || props.readonly) {
    return;
  }

  const value = optionValueOf(node);
  const next = isMultiple.value
    ? props.selectionStrategy === 'propagated'
      ? propagatedSelection(node, !isSelected(value))
      : isSelected(value)
        ? currentValues.value.filter((item) => !neuOptionValuesEqual(item, value))
        : [...currentValues.value, value]
    : [value];

  commit(next);
  if (!isMultiple.value) {
    // Keep focus inside the composite control before removing the selected option.
    focus();
    close();
  }
}
function toggleExpanded(node: T, event: Event): void {
  event.stopPropagation();
  if (destroyed || isDisabled.value || isOptionDisabled(node)) return;
  const value = optionValueOf(node);
  const children = childrenOf(node);
  if (!children.length && !isLazyNode(node)) return;
  const next = [...props.expandedKeys];
  const currentIndex = next.findIndex((key) => neuOptionValuesEqual(key, value));

  if (currentIndex >= 0) {
    next.splice(currentIndex, 1);
    dispatch('nodeCollapsed', node);
  } else {
    next.push(value);
    dispatch('nodeExpanded', node);
    if (isLazyNode(node) && !children.length) {
      dispatch('childrenRequest', {
        requestId: nextChildrenRequestId++,
        queryRevision: queryRevision.value,
        parentKey: value,
      });
      if (destroyed) return;
    }
  }

  dispatch('expandedKeysChange', next);
}
function toggleExpandedFromTemplate(node: T): void {
  toggleExpanded(node, new Event('toggle'));
}
function onTriggerKeydown(event: KeyboardEvent): void {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  event.preventDefault();
  openPanel(event.key === 'ArrowUp');
}
function onOverlayAttach(): void {
  queueMicrotask(() => {
    if (destroyed) return;
    reconcileNavigation();
    const overlay = host.value?.ownerDocument.getElementById(paneId.value);
    if (props.searchable) {
      overlay?.querySelector<HTMLInputElement>('.neu-tree-select__search')?.focus({
        preventScroll: true,
      });
      focusLastOnAttach = false;
      return;
    }
    if (focusLastOnAttach) navigation.setActiveIndex(lastEligibleIndex());
    focusActiveNode();
    focusLastOnAttach = false;
    emitVirtualRange();
  });
}
function onVirtualScroll(event: Event): void {
  const target = event.currentTarget as HTMLElement;
  const first = Math.max(
    0,
    Math.min(
      Math.floor(target.scrollTop / effectiveVirtualization.value.itemSize),
      Math.max(0, visibleNodes.value.length - 1),
    ),
  );
  if (first === virtualStart.value) return;
  virtualStart.value = first;
  emitVirtualRange();
}
function onOverlayKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault();
    requestClose('escape', event);
  }
}
function onSearchKeydown(event: KeyboardEvent): void {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  event.preventDefault();
  reconcileNavigation();
  if (event.key === 'ArrowUp') navigation.setActiveIndex(lastEligibleIndex());
  else navigation.setActiveIndex(firstEligibleIndex());
  focusActiveNode();
}
function treeTabIndex(index: number): 0 | -1 {
  reconcileNavigation();
  return navigation.tabIndexFor(index);
}
function setActiveIndex(index: number): void {
  reconcileNavigation();
  navigation.setActiveIndex(index);
}
function onNodeKeydown(item: FlatNode<T, V>, index: number, event: KeyboardEvent): void {
  reconcileNavigation();
  navigation.setActiveIndex(index);
  const direction = host.value!.ownerDocument.defaultView?.getComputedStyle(host.value!).direction;
  navigation.configure({ direction: direction === 'rtl' ? 'rtl' : 'ltr' });
  const result = navigation.handleKey(event);
  if (!result.handled) return;
  if (result.action === 'expand' || result.action === 'collapse') {
    toggleExpanded(item.node, event);
    return;
  }
  if (result.action === 'activate') {
    selectNode(item.node);
    return;
  }
  focusActiveNode();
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
function childrenOf(node: T): readonly T[] {
  const accessor = props.optionChildren;
  const rawChildren = accessor
    ? readNeuOptionAccessor(node, accessor)
    : isRecord(node)
      ? (node as UnknownRecord)['children']
      : undefined;

  return Array.isArray(rawChildren) ? (rawChildren as readonly T[]) : [];
}
function isLazyNode(node: T): boolean {
  return isRecord(node) ? Boolean((node as UnknownRecord)['lazy']) : false;
}
function commit(values: V[]): void {
  const ownedValues = [...values];
  updateValue((isMultiple.value ? ownedValues : (ownedValues[0] ?? null)) as NeuSelectionValue<V, M>);
}
function propagatedSelection(node: T, select: boolean): V[] {
  const all = allNodes.value;
  const root = all.find((item) => item.node === node);
  if (!root) return [...currentValues.value];
  const next = new Map<unknown, V>(currentValues.value.map((value) => [selectionToken(value), value]));
  const setSelected = (value: V, selected: boolean) => {
    const token = selectionToken(value);
    if (selected) next.set(token, value);
    else next.delete(token);
  };
  const byTrack = new Map(all.map((item) => [item.trackBy, item]));
  const childrenByParent = new Map<string, FlatNode<T, V>[]>();
  for (const item of all) {
    if (!item.parentTrackBy) continue;
    const children = childrenByParent.get(item.parentTrackBy) ?? [];
    children.push(item);
    childrenByParent.set(item.parentTrackBy, children);
  }
  for (const item of propagationNodes(root, childrenByParent)) setSelected(item.value, select);

  let parentTrack = root.parentTrackBy;
  while (parentTrack) {
    const parent = byTrack.get(parentTrack);
    if (!parent || parent.disabled) break;
    const children = (childrenByParent.get(parentTrack) ?? []).filter(
      (candidate) => !candidate.disabled,
    );
    setSelected(
      parent.value,
      children.length > 0 && children.every((candidate) => next.has(selectionToken(candidate.value))),
    );
    parentTrack = parent.parentTrackBy;
  }
  return [...next.values()];
}
function propagationNodes(
  root: FlatNode<T, V>,
  childrenByParent: ReadonlyMap<string, readonly FlatNode<T, V>[]>,
): FlatNode<T, V>[] {
  const result: FlatNode<T, V>[] = [];
  const pending = [root];
  while (pending.length) {
    const current = pending.pop()!;
    if (current.disabled) continue;
    result.push(current);
    const children = childrenByParent.get(current.trackBy) ?? [];
    for (let index = children.length - 1; index >= 0; index -= 1) pending.push(children[index]);
  }
  return result;
}
function emitVirtualRange(): void {
  if (!effectiveVirtualization.value.enabled || destroyed) return;
  const visibleCount = Math.ceil(
    effectiveVirtualization.value.viewportHeight / effectiveVirtualization.value.itemSize,
  );
  const renderStart = virtualRenderStart.value;
  dispatch('rangeChange', {
    visible: {
      start: virtualStart.value,
      end: Math.min(visibleNodes.value.length, virtualStart.value + visibleCount),
    },
    render: {
      start: renderStart,
      end: Math.min(visibleNodes.value.length, renderStart + renderedNodes.value.length),
    },
  });
}
function flatten(nodes: readonly T[]): FlatNode<T, V>[] {
  const entries = walkNeuTreeDepthFirst(nodes, (node) => childrenOf(node), {
    includePath: true,
  });
  return entries.map((entry) => {
    const node = entry.node;
    const children = childrenOf(node);
    const value = optionValueOf(node);
    return createFlatNode({
      node,
      level: entry.level,
      trackBy: entry.path,
      value,
      label: optionLabelOf(node),
      disabled: isOptionDisabled(node),
      hasChildren: children.length > 0,
      lazy: isLazyNode(node),
      parentTrackBy: entry.parentEntryIndex == null ? undefined : entries[entry.parentEntryIndex].path,
    });
  });
}
function flattenVisible(nodes: readonly T[]): FlatNode<T, V>[] {
  const entries = walkNeuTreeDepthFirst(nodes, (node) => childrenOf(node), {
    includePath: true,
    shouldDescend: (entry) => isExpanded(optionValueOf(entry.node)),
  });
  return entries.map((entry) => {
    const node = entry.node;
    const children = childrenOf(node);
    const value = optionValueOf(node);
    return createFlatNode({
      node,
      level: entry.level,
      trackBy: entry.path,
      value,
      label: optionLabelOf(node),
      disabled: isOptionDisabled(node),
      hasChildren: children.length > 0,
      lazy: isLazyNode(node),
      parentTrackBy: entry.parentEntryIndex == null ? undefined : entries[entry.parentEntryIndex].path,
    });
  });
}
function createFlatNode(data: FlatNode<T, V>): FlatNode<T, V> {
  return data;
}
function openPanel(focusLast: boolean): void {
  if (destroyed || isDisabled.value || isOpen.value) return;
  syncPanelWidth();
  focusLastOnAttach = focusLast;
  isOpen.value = true;
}
function onViewportResize(): void {
  if (!isOpen.value) return;
  syncPanelWidth();
  nextTick(() => panel.value?.position());
}
function syncPanelWidth(): void {
  const width = trigger.value?.getBoundingClientRect().width ?? 0;
  panelWidth.value = width > 0 ? Math.round(width) : '';
}
const navigationItems = computed(() =>
  visibleNodes.value.map<NeuTreeNavigationItem>((item) => ({
    key: item.trackBy,
    label: item.label,
    level: item.level + 1,
    parentKey: item.parentTrackBy,
    disabled: item.disabled,
    hasChildren: item.hasChildren || item.lazy,
    expanded: isExpanded(item.value),
  })),
);
function reconcileNavigation() {
  navigation.setItems(navigationItems.value);
}
function lastEligibleIndex(): number {
  for (let index = visibleNodes.value.length - 1; index >= 0; index -= 1) {
    if (!visibleNodes.value[index]?.disabled) return index;
  }
  return -1;
}
function firstEligibleIndex(): number {
  return visibleNodes.value.findIndex((item) => !item.disabled);
}
function focusActiveNode(): void {
  const overlay = host.value?.ownerDocument.getElementById(paneId.value);
  if (!overlay) return;
  if (effectiveVirtualization.value.enabled) {
    const index = navigation.index;
    const count = Math.ceil(
      effectiveVirtualization.value.viewportHeight / effectiveVirtualization.value.itemSize,
    );
    if (index < virtualStart.value || index >= virtualStart.value + count) {
      virtualStart.value = Math.max(0, Math.min(index, visibleNodes.value.length - count));
      const viewport = overlay.querySelector<HTMLElement>('.neu-tree-select__viewport');
      if (viewport) viewport.scrollTop = virtualStart.value * effectiveVirtualization.value.itemSize;
    }
    nextTick(() => {
      if (destroyed || !isOpen.value) return;
      overlay
        .querySelector<HTMLElement>(`[data-neu-tree-select-index="${navigation.index}"]`)
        ?.focus({ preventScroll: true });
    });
    return;
  }
  overlay
    .querySelector<HTMLElement>(`[data-neu-tree-select-index="${navigation.index}"]`)
    ?.focus({ preventScroll: true });
}
watch(isOpen, (active) => {
  if (active) paneId.value ||= nextNeuId(app, 'cdk-overlay-');
  else if (panelAttached)
    nextTick(() => {
      if (!isOpen.value) onPanelDetached();
    });
});
onMounted(() => window.addEventListener('resize', onViewportResize));
onBeforeUnmount(() => {
  destroyed = true;
  window.removeEventListener('resize', onViewportResize);
});
defineExpose({
  triggerId,
  panelId,
  open: isOpen,
  query: searchTerm,
  virtualStart,
  isDisabled,
  isMultiple,
  currentValues,
  effectiveVirtualization,
  allNodes,
  selectedNodes,
  selectedLabel,
  selectedNode,
  visibleNodes,
  selectionStates,
  renderedNodes,
  virtualRenderStart,
  toggle,
  focus,
  reset,
  close,
  onCompositeFocusOut,
  requestClose,
  clear,
  isSelected,
  isExpanded,
  selectionState,
  selectNode,
  toggleExpanded,
  toggleExpandedFromTemplate,
  onTriggerKeydown,
  onOverlayAttach,
  onVirtualScroll,
  onOverlayKeydown,
  onSearchKeydown,
  treeTabIndex,
  setActiveIndex,
  onNodeKeydown,
  optionLabelOf,
  optionValueOf,
  isOptionDisabled,
});
</script>
<template>
  <neu-tree-select ref="host" class="neu-tree-select" @focusout="onCompositeFocusOut"
    ><template v-if="label"
      ><label class="neu-tree-select__label" :for="triggerId">{{ label }}</label></template
    ><div class="neu-tree-select__trigger-wrap"
      ><button
        cdkoverlayorigin=""
        type="button"
        class="neu-tree-select__trigger"
        aria-haspopup="tree"
        :id="triggerId"
        :disabled="isDisabled"
        :aria-controls="panelId + '-tree'"
        :aria-expanded="isOpen"
        :aria-readonly="readonly ? 'true' : undefined"
        @click="toggle()"
        @keydown="onTriggerKeydown($event)"
        ref="trigger"
        ><span class="neu-tree-select__value" :class="{ 'neu-tree-select__placeholder': !selectedLabel }"
          ><template v-if="$slots.selected && selectedNode"
            ><slot name="selected" v-bind="{ $implicit: selectedNode }" /></template
          ><template v-else>{{ ' ' }}{{ selectedLabel || placeholder }}{{ ' ' }}</template></span
        ><span
          class="neu-tree-select__chevron"
          aria-hidden="true"
          :class="{ 'neu-tree-select__chevron--open': isOpen }"
          ><svg viewBox="0 0 24 24" fill="none"><path d="m6 9 6 6 6-6" /></svg></span></button
      ><template v-if="clearable && currentValues.length"
        ><button
          class="neu-tree-select__clear"
          type="button"
          :aria-label="clearLabel"
          :disabled="isDisabled || readonly"
          @click="clear($event)"
          >{{ ' × ' }}</button
        ></template
      ></div
    ><ConnectedPanel
      ref="panel"
      v-if="isOpen && trigger"
      :origin="trigger"
      :margin="0"
      :gap="0"
      align="start"
      :width="panelWidth ? panelWidth + 'px' : null"
      :pane-id="paneId"
      @outside="requestClose('outside-pointer', $event)"
      @attached="
        onOverlayAttach();
        onPanelAttached();
      "
      @keydown="onOverlayKeydown"
      ><div class="neu-tree-select__panel" :id="panelId" @focusout="onCompositeFocusOut($event)"
        ><template v-if="$slots.header"
          ><div class="neu-tree-select__header"><slot name="header" /></div></template
        ><template v-if="searchable"
          ><input
            class="neu-tree-select__search"
            type="search"
            :placeholder="searchPlaceholder"
            v-live-value="searchTerm"
            @input="onFilterInput($event)"
            @keydown="onSearchKeydown($event)" /></template
        ><div
          class="neu-tree-select__tree"
          role="tree"
          :id="panelId + '-tree'"
          :aria-label="label || placeholder"
          :aria-multiselectable="isMultiple ? 'true' : undefined"
          ><template v-if="effectiveVirtualization.enabled && visibleNodes.length"
            ><div
              class="neu-tree-select__viewport"
              role="group"
              :style="{
                height:
                  effectiveVirtualization.viewportHeight == null
                    ? undefined
                    : effectiveVirtualization.viewportHeight + 'px',
              }"
              @scroll="onVirtualScroll($event)"
              ><div
                class="neu-tree-select__virtual-spacer"
                :style="{
                  height:
                    visibleNodes.length * effectiveVirtualization.itemSize == null
                      ? undefined
                      : visibleNodes.length * effectiveVirtualization.itemSize + 'px',
                }"
                ><template v-for="(item, localIndex) in renderedNodes" :key="item.trackBy"
                  ><button
                    type="button"
                    role="treeitem"
                    class="neu-tree-select__node"
                    :disabled="item.disabled"
                    :tabIndex="treeTabIndex(virtualRenderStart + localIndex)"
                    :data-neu-tree-select-index="virtualRenderStart + localIndex"
                    :aria-level="item.level + 1"
                    :aria-expanded="item.hasChildren || item.lazy ? isExpanded(item.value) : undefined"
                    :aria-selected="isSelected(item.value)"
                    v-bind="{ '^aria-checked': isMultiple ? selectionState(item) : undefined }"
                    :aria-disabled="item.disabled ? 'true' : undefined"
                    :class="{
                      'neu-tree-select__node--selected': selectionState(item) === 'checked',
                      'neu-tree-select__node--mixed': selectionState(item) === 'mixed',
                      'neu-tree-select__node--virtual': true,
                    }"
                    :style="{
                      'padding-inline-start':
                        0.75 + item.level * 1 == null ? undefined : 0.75 + item.level * 1 + 'rem',
                      height:
                        (true ? effectiveVirtualization.itemSize : null) == null
                          ? undefined
                          : (true ? effectiveVirtualization.itemSize : null) + 'px',
                      transform: true
                        ? 'translateY(' +
                          (virtualRenderStart + localIndex) * effectiveVirtualization.itemSize +
                          'px)'
                        : undefined,
                    }"
                    @focus="setActiveIndex(virtualRenderStart + localIndex)"
                    @keydown="onNodeKeydown(item, virtualRenderStart + localIndex, $event)"
                    @click="selectNode(item.node)"
                    ><template v-if="item.hasChildren || item.lazy"
                      ><span
                        class="neu-tree-select__twisty"
                        aria-hidden="true"
                        @click="toggleExpanded(item.node, $event)"
                        >{{ ' ' }}{{ isExpanded(item.value) ? '−' : '+' }}{{ ' ' }}</span
                      ></template
                    ><template v-if="$slots.node"
                      ><slot
                        name="node"
                        v-bind="{
                          $implicit: item.node,
                          level: item.level,
                          selected: isSelected(item.value),
                          toggle: () => toggleExpandedFromTemplate(item.node),
                        }" /></template
                    ><template v-else>{{ ' ' }}{{ item.label }}{{ ' ' }}</template></button
                  ></template
                ></div
              ></div
            ></template
          ><template v-else
            ><template v-for="(item, index) in visibleNodes" :key="item.trackBy"
              ><button
                type="button"
                role="treeitem"
                class="neu-tree-select__node"
                :disabled="item.disabled"
                :tabIndex="treeTabIndex(index)"
                :data-neu-tree-select-index="index"
                :aria-level="item.level + 1"
                :aria-expanded="item.hasChildren || item.lazy ? isExpanded(item.value) : undefined"
                :aria-selected="isSelected(item.value)"
                v-bind="{ '^aria-checked': isMultiple ? selectionState(item) : undefined }"
                :aria-disabled="item.disabled ? 'true' : undefined"
                :class="{
                  'neu-tree-select__node--selected': selectionState(item) === 'checked',
                  'neu-tree-select__node--mixed': selectionState(item) === 'mixed',
                  'neu-tree-select__node--virtual': false,
                }"
                :style="{
                  'padding-inline-start':
                    0.75 + item.level * 1 == null ? undefined : 0.75 + item.level * 1 + 'rem',
                  height:
                    (false ? effectiveVirtualization.itemSize : null) == null
                      ? undefined
                      : (false ? effectiveVirtualization.itemSize : null) + 'px',
                  transform: false
                    ? 'translateY(' + index * effectiveVirtualization.itemSize + 'px)'
                    : undefined,
                }"
                @focus="setActiveIndex(index)"
                @keydown="onNodeKeydown(item, index, $event)"
                @click="selectNode(item.node)"
                ><template v-if="item.hasChildren || item.lazy"
                  ><span
                    class="neu-tree-select__twisty"
                    aria-hidden="true"
                    @click="toggleExpanded(item.node, $event)"
                    >{{ ' ' }}{{ isExpanded(item.value) ? '−' : '+' }}{{ ' ' }}</span
                  ></template
                ><template v-if="$slots.node"
                  ><slot
                    name="node"
                    v-bind="{
                      $implicit: item.node,
                      level: item.level,
                      selected: isSelected(item.value),
                      toggle: () => toggleExpandedFromTemplate(item.node),
                    }" /></template
                ><template v-else>{{ ' ' }}{{ item.label }}{{ ' ' }}</template></button
              ></template
            ></template
          ></div
        ><template v-if="!visibleNodes.length"
          ><div class="neu-tree-select__empty" role="status"
            ><template v-if="$slots.empty"><slot name="empty" /></template
            ><template v-else>{{ ' ' }}{{ emptyLabel }}{{ ' ' }}</template></div
          ></template
        ><template v-if="$slots.footer"
          ><div class="neu-tree-select__footer"
            ><slot name="footer" /></div></template></div></ConnectedPanel
  ></neu-tree-select>
</template>
<style lang="scss" src="./neu-tree-select.component.scss"></style>
