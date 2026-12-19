<script setup lang="ts" generic="T, K extends NeuTreeKey = string">
import {
  shallowRef,
  ref,
  watch,
  computed,
  onBeforeUnmount,
  defineComponent,
  h,
  type PropType,
  type VNode,
} from 'vue';
import { useNeuId } from '../internal/id';
import { useListDrag } from '../drag-drop/useListDrag';
import NeuInput from '../input/InputControl.vue';
import NeuCheckbox from '../checkbox/CheckboxControl.vue';
import {
  buildTreeModel,
  deriveTreeCheckboxStates,
  normalizeTreeSearch,
  projectVisibleTree,
  proposeTreeExpansion,
  proposeTreeMove,
  proposeTreeSelection,
  treeSelectedTokens,
  treeToken,
  type TreeCheckboxState,
  type VisibleTreeEntry,
} from './neu-tree.engine';
import type {
  NeuTreeChildrenRequest,
  NeuTreeExpandedKeysChange,
  NeuTreeHierarchy,
  NeuTreeKey,
  NeuTreeMovePosition,
  NeuTreeNode,
  NeuTreeNodeAction,
  NeuTreeNodeMove,
  NeuTreeNodeTemplateContext,
  NeuTreeSelection,
  NeuTreeSelectionChange,
  NeuTreeVirtualization,
} from './neu-tree.types';
interface TreeDragData<K extends NeuTreeKey> {
  readonly owner: object;
  readonly key: K;
}

interface TreeDropTarget<K extends NeuTreeKey> {
  readonly key: K;
  readonly position: NeuTreeMovePosition;
}
const props = withDefaults(
  defineProps<{
    nodes: readonly NeuTreeNode<T, K>[];
    hierarchy: NeuTreeHierarchy<K>;
    expandedKeys?: readonly K[];
    selection?: NeuTreeSelection<K>;
    searchable?: boolean;
    virtualization?: NeuTreeVirtualization | null;
    reorderable?: boolean;
    indentSize?: number;
    ariaLabel?: string;
    searchLabel?: string;
    emptyLabel?: string;
    invalidTreeLabel?: string;
    expandLabel?: string;
    collapseLabel?: string;
    retryLabel?: string;
  }>(),
  {
    expandedKeys: () => [],
    selection: () => ({ mode: 'none' }),
    searchable: false,
    virtualization: null,
    reorderable: false,
    indentSize: 18,
    ariaLabel: 'Tree',
    searchLabel: 'Search nodes',
    emptyLabel: 'No nodes available',
    invalidTreeLabel: 'Tree data is invalid',
    expandLabel: 'Expand node',
    collapseLabel: 'Collapse node',
    retryLabel: 'Retry loading',
  },
);
const dispatch = defineEmits<{
  expandedKeysChange: [NeuTreeExpandedKeysChange<K>];
  selectionChange: [NeuTreeSelectionChange<K>];
  childrenRequest: [NeuTreeChildrenRequest<K>];
  nodeAction: [NeuTreeNodeAction<K>];
  nodeMove: [NeuTreeNodeMove<K>];
}>();
const host = ref<HTMLElement>();
const browser = typeof window !== 'undefined';
let destroyed = false;
const dropPositions: readonly NeuTreeMovePosition[] = ['before', 'inside', 'after'];
const maxGroupDepth = 32;
const dragScope = 'neu-tree';
const searchQuery = shallowRef('');
const activeKey = shallowRef<K | null>(null);
const scrollTop = shallowRef(0);
const dragging = shallowRef(false);
const model = computed(() => buildTreeModel(props.nodes, props.hierarchy));
const visibleNodes = computed(() =>
  projectVisibleTree(model.value, props.expandedKeys, searchQuery.value),
);
const visibleByToken = computed(
  () => new Map(visibleNodes.value.map((entry) => [treeToken(entry.key), entry])),
);
const rootNodes = computed(() => visibleNodes.value.filter((entry) => entry.parentKey === null));
const selectedTokens = computed(() => treeSelectedTokens(props.selection));
const checkboxStates = computed(() => deriveTreeCheckboxStates(model.value, props.selection));
const virtualItemSize = computed(() => Math.max(1, props.virtualization?.itemSize ?? 1));
const firstVisibleIndex = computed(() => {
  const options = props.virtualization;
  if (!options) return 0;
  const size = virtualItemSize.value;
  const maxTop = visibleNodes.value.length * size - Math.max(1, options.viewportHeight);
  return Math.floor(Math.max(0, Math.min(scrollTop.value, maxTop)) / size);
});
const virtualRange = computed(() => {
  const total = visibleNodes.value.length;
  const options = props.virtualization;
  if (!options) return { start: 0, end: total, total };
  const itemSize = Math.max(1, options.itemSize);
  const buffer = Math.max(0, Math.floor(options.buffer ?? 3));
  const viewport = Math.max(1, options.viewportHeight);
  const first = firstVisibleIndex.value;
  return {
    start: Math.max(0, first - buffer),
    end: Math.min(total, first + Math.ceil(viewport / itemSize) + buffer),
    total,
  };
});
const renderedNodes = computed(() => {
  const range = virtualRange.value;
  return visibleNodes.value.slice(range.start, range.end);
});
const tabbableKey = computed(() => {
  const visible = visibleNodes.value;
  const active = activeKey.value;
  const mounted = props.virtualization ? renderedNodes.value : visible;
  if (active !== null && mounted.some((entry) => treeToken(entry.key) === treeToken(active)))
    return active;
  // Keep a tab stop in the viewport when scrolling unmounts the active row.
  return visible[firstVisibleIndex.value]?.key ?? null;
});
const requestSeen = new Map<unknown, number>();
const dragOwner = {};
let nextRequestId = 0;
let focusPath: K[] = [];
const hadTreeFocus = shallowRef(false);
let typeahead = '';
let typeaheadTimer: ReturnType<typeof setTimeout> | null = null;
let focusFrame: number | null = null;
function isSelected(key: K): boolean {
  return props.selection.mode === 'checkbox'
    ? checkboxState(key) === 'checked'
    : selectedTokens.value.has(treeToken(key));
}
function checkboxState(key: K): TreeCheckboxState {
  return checkboxStates.value.get(treeToken(key)) ?? 'unchecked';
}
function checkboxAria(key: K): 'true' | 'false' | 'mixed' {
  const state = checkboxState(key);
  return state === 'checked' ? 'true' : state === 'mixed' ? 'mixed' : 'false';
}
function isTabbable(key: K): boolean {
  const active = tabbableKey.value;
  return active !== null && treeToken(active) === treeToken(key);
}
function templateContext(entry: VisibleTreeEntry<T, K>): NeuTreeNodeTemplateContext<T, K> {
  return {
    $implicit: entry.node.data,
    key: entry.key,
    level: entry.level,
    expanded: entry.expanded,
    selected: isSelected(entry.key),
    partial: checkboxState(entry.key) === 'mixed',
    disabled: !!entry.node.disabled,
    loading: entry.loading,
    hasChildren: entry.hasChildren,
  };
}
function visibleChildren(entry: VisibleTreeEntry<T, K>): readonly VisibleTreeEntry<T, K>[] {
  const visible = visibleByToken.value;
  return entry.loadedChildren.flatMap((key) => {
    const child = visible.get(treeToken(key));
    return child ? [child] : [];
  });
}
function visibleDescendants(entry: VisibleTreeEntry<T, K>): readonly VisibleTreeEntry<T, K>[] {
  const visible = visibleNodes.value;
  let end = entry.visibleIndex + 1;
  while (end < visible.length && visible[end]!.level > entry.level) end += 1;
  return visible.slice(entry.visibleIndex + 1, end);
}
function onSearchInput(value: string): void {
  searchQuery.value = value;
  scrollTop.value = 0;
}
function onScroll(event: Event): void {
  if (!props.virtualization) return;
  scrollTop.value = (event.target as HTMLElement).scrollTop;
}
function onToggleClick(entry: VisibleTreeEntry<T, K>, event: MouseEvent): void {
  event.stopPropagation();
  proposeExpansion(entry.key, 'pointer');
}
function onRetryClick(key: K, event: MouseEvent): void {
  event.stopPropagation();
  if (model.value.byKey.get(treeToken(key))?.relation?.state !== 'error') return;
  emitChildrenRequest(key, 'retry', model.value.revision);
}
function onContentClick(entry: VisibleTreeEntry<T, K>, event: MouseEvent): void {
  if (isInteractiveDescendant(event.target, event.currentTarget)) return;
  activeKey.value = entry.key;
  proposeSelection(entry.key, 'pointer');
  activate(entry.key);
}
function onNodeFocus(key: K): void {
  hadTreeFocus.value = true;
  activeKey.value = key;
  const path: K[] = [];
  let parent = model.value.byKey.get(treeToken(key))?.parentKey ?? null;
  while (parent !== null) {
    path.push(parent);
    parent = model.value.byKey.get(treeToken(parent))?.parentKey ?? null;
  }
  focusPath = path;
}
function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget;
  if (next instanceof Node) {
    if (!host.value!.contains(next)) hadTreeFocus.value = false;
    return;
  }

  // Removing the focused row can also produce a null relatedTarget. A
  // surviving row indicates blur was independent of the model update.
  const previous = event.target;
  queueMicrotask(() => {
    if (
      !destroyed &&
      previous instanceof Node &&
      previous.isConnected &&
      !host.value!.contains(host.value!.ownerDocument.activeElement)
    )
      hadTreeFocus.value = false;
  });
}
function onNodeKeydown(entry: VisibleTreeEntry<T, K>, event: KeyboardEvent): void {
  // Nested role=group branches bubble through ancestor treeitems. Only the
  // focused item owns its key gesture; controls inside it retain native keys.
  if (event.target !== event.currentTarget) return;
  const visible = visibleNodes.value;
  const index = entry.visibleIndex;
  const rtl = browser && getComputedStyle(host.value!).direction === 'rtl';
  const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
  const back = rtl ? 'ArrowRight' : 'ArrowLeft';
  let nextIndex: number | null = null;
  if (event.key === 'ArrowDown') nextIndex = Math.min(visible.length - 1, index + 1);
  else if (event.key === 'ArrowUp') nextIndex = Math.max(0, index - 1);
  else if (event.key === 'Home') nextIndex = 0;
  else if (event.key === 'End') nextIndex = visible.length - 1;
  else if (event.key === forward) {
    event.preventDefault();
    if (entry.hasChildren && !entry.expanded) proposeExpansion(entry.key, 'keyboard');
    else if (
      entry.expanded &&
      visible[index + 1]?.parentKey !== null &&
      visible[index + 1] &&
      treeToken(visible[index + 1]!.parentKey!) === treeToken(entry.key)
    )
      nextIndex = index + 1;
  } else if (event.key === back) {
    event.preventDefault();
    if (
      entry.hasChildren &&
      entry.expanded &&
      props.expandedKeys.some((key) => treeToken(key) === treeToken(entry.key))
    ) {
      proposeExpansion(entry.key, 'keyboard');
    } else if (entry.parentKey !== null)
      nextIndex = visible.findIndex((item) => treeToken(item.key) === treeToken(entry.parentKey!));
  } else if (event.key === 'Enter') {
    event.preventDefault();
    activate(entry.key);
  } else if (event.key === ' ' || event.key === 'Spacebar') {
    event.preventDefault();
    proposeSelection(entry.key, 'keyboard');
  } else if (event.key.length === 1 && !event.altKey && !event.ctrlKey && !event.metaKey) {
    handleTypeahead(event.key, index);
    return;
  } else return;
  if (nextIndex !== null && nextIndex >= 0) {
    event.preventDefault();
    focusIndex(nextIndex);
  }
}
function dragData(key: K): TreeDragData<K> {
  return { owner: dragOwner, key };
}
function dropTarget(key: K, position: NeuTreeMovePosition): TreeDropTarget<K> {
  return { key, position };
}
const acceptDrop = (data: unknown, target: unknown): boolean => {
  if (!props.reorderable || !isTreeDragData(data) || !isTreeDropTarget(target)) return false;
  if (data.owner !== dragOwner) return false;
  return proposeTreeMove(model.value, data.key, target.key, target.position) !== null;
};
function onDrop(event: unknown): void {
  if (!event || typeof event !== 'object') return;
  const candidate = event as { data?: unknown; targetData?: unknown };
  if (!acceptDrop(candidate.data, candidate.targetData)) return;
  const data = candidate.data as TreeDragData<K>;
  const target = candidate.targetData as TreeDropTarget<K>;
  const move = proposeTreeMove(model.value, data.key, target.key, target.position);
  if (move) dispatch('nodeMove', move);
}
function proposeExpansion(key: K, source: 'pointer' | 'keyboard'): void {
  const entry = model.value.byKey.get(treeToken(key));
  if (
    !entry ||
    !entry.relation ||
    (entry.relation.state === 'loaded' && entry.relation.keys.length === 0)
  )
    return;
  dispatch('expandedKeysChange', proposeTreeExpansion(props.expandedKeys, key, source));
}
function proposeSelection(key: K, source: 'pointer' | 'keyboard'): void {
  const selection = props.selection;
  const states = selection.mode === 'checkbox' ? checkboxStates.value : undefined;
  const change = proposeTreeSelection(model.value, selection, key, source, states);
  if (change) dispatch('selectionChange', change);
}
function activate(key: K): void {
  const entry = model.value.byKey.get(treeToken(key));
  if (entry && !entry.node.disabled) dispatch('nodeAction', { key });
}
function emitChildrenRequest(key: K, reason: 'expand' | 'retry', hierarchyRevision: number): void {
  if (!browser || destroyed) return;
  dispatch('childrenRequest', { requestId: ++nextRequestId, hierarchyRevision, parentKey: key, reason });
}
function focusIndex(index: number): void {
  const key = visibleNodes.value[index]?.key;
  if (key === undefined) return;
  activeKey.value = key;
  const options = props.virtualization;
  if (options) {
    const range = virtualRange.value;
    if (index < range.start || index >= range.end) {
      const top = index * virtualItemSize.value;
      const viewport = host.value!.querySelector<HTMLElement>('[role="tree"]');
      if (viewport) viewport.scrollTop = top;
      scrollTop.value = top;
    }
  }
  scheduleFocus(key);
}
function scheduleFocus(key: K): void {
  if (!browser) return;
  if (focusFrame !== null) cancelAnimationFrame(focusFrame);
  focusFrame = requestAnimationFrame(() => {
    focusFrame = null;
    const owner = host.value!.ownerDocument;
    if (owner.activeElement !== owner.body && !host.value!.contains(owner.activeElement)) return;
    const index = visibleNodes.value.findIndex((entry) => treeToken(entry.key) === treeToken(key));
    if (index < 0) return;
    host
      .value!.querySelector<HTMLElement>(`[data-neu-tree-index="${index}"]`)
      ?.focus({ preventScroll: true });
  });
}
function handleTypeahead(character: string, index: number): void {
  typeahead += normalizeTreeSearch(character);
  if (typeaheadTimer !== null) clearTimeout(typeaheadTimer);
  typeaheadTimer = setTimeout(() => {
    typeahead = '';
    typeaheadTimer = null;
  }, 500);
  const visible = visibleNodes.value;
  for (let offset = 1; offset <= visible.length; offset += 1) {
    const candidateIndex = (index + offset) % visible.length;
    if (normalizeTreeSearch(visible[candidateIndex]!.node.label).startsWith(typeahead)) {
      focusIndex(candidateIndex);
      return;
    }
  }
}
function isInteractiveDescendant(target: EventTarget | null, current: EventTarget | null): boolean {
  if (!(target instanceof Element) || !(current instanceof Element) || target === current) return false;
  const interactive = target.closest(
    'input, textarea, select, button, a, [contenteditable], [role="button"], [role="link"]',
  );
  return interactive !== null && current.contains(interactive);
}
function isTreeDragData(value: unknown): value is TreeDragData<K> {
  return !!value && typeof value === 'object' && 'owner' in value && 'key' in value;
}
function isTreeDropTarget(value: unknown): value is TreeDropTarget<K> {
  return (
    !!value &&
    typeof value === 'object' &&
    'key' in value &&
    'position' in value &&
    (value.position === 'before' || value.position === 'inside' || value.position === 'after')
  );
}
watch(
  [model, () => props.expandedKeys],
  ([current, keys]) => {
    if (!browser || current.issue) return;
    const expanded = new Set(keys.map(treeToken));
    for (const entry of projectVisibleTree(current, keys, '')) {
      const token = treeToken(entry.key);
      if (!expanded.has(token) || entry.relation?.state !== 'unloaded') {
        if (entry.relation?.state === 'loaded' || entry.relation?.state === 'error')
          requestSeen.delete(token);
        continue;
      }
      if (requestSeen.get(token) === current.revision) continue;
      requestSeen.set(token, current.revision);
      emitChildrenRequest(entry.key, 'expand', current.revision);
    }
  },
  { immediate: true },
);
watch(
  [visibleNodes, () => activeKey.value, hadTreeFocus],
  ([visible, active, focused]) => {
    if (
      !browser ||
      !focused ||
      active === null ||
      visible.some((e) => treeToken(e.key) === treeToken(active))
    )
      return;
    const fallback =
      focusPath.find((key) => visible.some((e) => treeToken(e.key) === treeToken(key))) ??
      visible[0]?.key;
    if (fallback === undefined) return;
    activeKey.value = fallback;
    scheduleFocus(fallback);
  },
  { flush: 'post' },
);
onBeforeUnmount(() => {
  destroyed = true;
  if (typeaheadTimer !== null) clearTimeout(typeaheadTimer);
  if (focusFrame !== null && browser) cancelAnimationFrame(focusFrame);
  requestSeen.clear();
});
function restoreCheckbox(key: K, event: Event) {
  const input = event.target as HTMLInputElement;
  const state = checkboxState(key);
  input.checked = state === 'checked';
  input.indeterminate = state === 'mixed';
}
type Entry = VisibleTreeEntry<T, K>;
const nodeProp = { type: Object as PropType<Entry>, required: true } as const;
const TreeNodes = defineComponent({
  setup(_, { slots }) {
    // Allocate ids in viewport order, independent of the order Vue mounts keyed nodes.
    const ids = new Map<unknown, string>();
    const NodeView = defineComponent({
      props: { entry: nodeProp, nested: Boolean },
      setup(row) {
        const rowId = ids.get(row.entry.trackToken) ?? useNeuId('cdk-drop-list-');
        return (): VNode[] => slots.default!({ entry: row.entry, nested: row.nested, NodeView, rowId });
      },
    });
    return () => {
      const entries = props.virtualization ? renderedNodes.value : rootNodes.value;
      const visible = new Set(entries.map((e) => e.trackToken));
      for (const token of ids.keys()) if (!visible.has(token)) ids.delete(token);
      if (props.virtualization)
        for (const entry of entries)
          if (!ids.has(entry.trackToken)) ids.set(entry.trackToken, useNeuId('cdk-drop-list-'));
      return entries.map((entry) =>
        h(NodeView, { key: entry.trackToken as PropertyKey, entry, nested: !props.virtualization }),
      );
    };
  },
});
const targets = new Map<string, TreeDropTarget<K>>();
const keyboard = shallowRef<TreeDragData<K> | null>(null);

let source: HTMLElement | undefined;
function endKeyboard() {
  keyboard.value = null;
  dragging.value = false;
  source?.focus();
  source = undefined;
}
watch(
  () => props.reorderable,
  (enabled) => {
    if (!enabled && keyboard.value) endKeyboard();
  },
);
function beginDrag(entry: Entry, event: KeyboardEvent) {
  if (entry.node.disabled) return;
  if (event.key === 'Escape' && keyboard.value) {
    event.preventDefault();
    event.stopPropagation();
    endKeyboard();
    return;
  }
  if (!['Enter', ' '].includes(event.key)) return;
  event.preventDefault();
  event.stopPropagation();
  if (keyboard.value?.key === entry.key) return endKeyboard();
  source = event.currentTarget as HTMLElement;
  keyboard.value = dragData(entry.key);
  dragging.value = true;
}
const { dragAttrs } = useListDrag<string>(
  [],
  dragScope,
  () => props.reorderable,
  (e, id) => onDrop({ data: e.data, targetData: targets.get(id) }),
  false,
  {
    group: '.neu-tree',
    list: '.neu-tree__drop,.neu-tree__row',
    handle: '.neu-tree__drag-handle',
    targets: {
      accept: (data, id) => acceptDrop(data, targets.get(id)),
      start: () => {
        dragging.value = true;
      },
      end: () => {
        dragging.value = false;
      },
    },
  },
);
function dragAttributes(entry: Entry) {
  const disabled = !!entry.node.disabled;
  const picked = keyboard.value?.key === entry.key;
  const active = picked;
  const attrs = dragAttrs(dragData(entry.key), disabled, 'button');
  return {
    ...attrs,
    class: [attrs.class, { 'neu-draggable--disabled': disabled, 'neu-draggable--active': active }],
    role: 'button',
    tabindex: disabled ? -1 : 0,
    'aria-label': 'Move ' + entry.node.label,
    'aria-disabled': disabled ? true : undefined,
    'aria-pressed': picked,
    'aria-keyshortcuts': disabled ? undefined : 'Enter Space Escape',
    'data-neu-drag-state': active ? 'active' : 'idle',
  };
}
function rowAttrs(id: string) {
  return {
    id,
    class: [
      'cdk-drop-list neu-drop-zone',
      { 'cdk-drop-list-disabled neu-drop-zone--disabled': !props.reorderable },
    ],
    tabindex: -1,
    'data-neu-drop-state': 'idle',
    'aria-keyshortcuts': props.reorderable ? 'Enter Space Escape' : undefined,
  };
}
const DropTarget = defineComponent({
  props: {
    entry: nodeProp,
    position: { type: String as PropType<NeuTreeMovePosition>, required: true },
  },
  setup(zone) {
    const id = useNeuId('cdk-drop-list-');
    const target = dropTarget(zone.entry.key, zone.position);
    targets.set(id, target);
    onBeforeUnmount(() => targets.delete(id));
    return () => {
      const accepting = !!keyboard.value && acceptDrop(keyboard.value, target);
      return h('span', {
        id,
        role: 'button',
        tabindex: 0,
        class: [
          'neu-tree__drop cdk-drop-list neu-drop-zone',
          'neu-tree__drop--' + zone.position,
          { 'neu-drop-zone--active': accepting },
        ],
        'aria-label': 'Place ' + zone.position + ' ' + zone.entry.node.label,
        'aria-keyshortcuts': 'Enter Space Escape',
        'data-neu-drop-state': accepting ? 'active' : 'idle',
        onKeydown: (event: KeyboardEvent) => {
          if (!keyboard.value) return;
          const cancel = event.key === 'Escape';
          if (!cancel && (!accepting || !['Enter', ' '].includes(event.key))) return;
          event.preventDefault();
          event.stopPropagation();
          if (!cancel) onDrop({ data: keyboard.value, targetData: target });
          endKeyboard();
        },
      });
    };
  },
});
</script>
<template>
  <neu-tree ref="host"
    ><div
      class="neu-tree neu-drag-drop-group"
      neudragdropgroup=""
      :class="{ 'neu-tree--dragging': dragging }"
      @focusout="onFocusOut($event)"
      ><template v-if="searchable"
        ><NeuInput
          type="search"
          :label="searchLabel"
          :value="searchQuery"
          @update:value="onSearchInput($event)"
          v-bind="{ '^type': 'search' }" /></template
      ><template v-if="model.issue"
        ><div class="neu-tree__empty" role="alert" :data-neu-tree-error="model.issue.code"
          >{{ ' ' }}{{ invalidTreeLabel }}{{ ' ' }}</div
        ></template
      ><template v-else-if="visibleNodes.length === 0"
        ><div class="neu-tree__empty" role="status">{{ emptyLabel }}</div></template
      ><template v-else
        ><div
          class="neu-tree__list neu-tree__list--root"
          role="tree"
          :aria-label="ariaLabel"
          :aria-multiselectable="
            selection.mode === 'multiple' || selection.mode === 'checkbox' ? 'true' : undefined
          "
          :class="{ 'neu-tree__virtual': virtualization !== null }"
          v-bind="virtualization ? { style: { height: virtualization.viewportHeight + 'px' } } : {}"
          @scroll="onScroll($event)"
          ><div
            v-if="virtualization"
            aria-hidden="true"
            :style="{ height: virtualRange.start * virtualItemSize + 'px' }" /><TreeNodes
            v-slot="{ entry, nested, NodeView, rowId }"
            ><div
              class="neu-tree__node"
              role="treeitem"
              :aria-level="entry.level"
              :aria-posinset="entry.index + 1"
              :aria-setsize="entry.setSize"
              :aria-expanded="entry.hasChildren ? entry.expanded : undefined"
              :aria-selected="
                selection.mode === 'single' || selection.mode === 'multiple'
                  ? isSelected(entry.key)
                  : undefined
              "
              :aria-checked="selection.mode === 'checkbox' ? checkboxAria(entry.key) : undefined"
              :aria-disabled="entry.node.disabled ? 'true' : undefined"
              :aria-busy="entry.loading ? 'true' : undefined"
              :data-neu-tree-index="entry.visibleIndex"
              :tabIndex="isTabbable(entry.key) ? 0 : -1"
              :class="{ 'neu-tree__node--flat': !nested }"
              v-bind="virtualization ? { style: { height: virtualItemSize + 'px' } } : {}"
              @focus="onNodeFocus(entry.key)"
              @keydown="onNodeKeydown(entry, $event)"
              ><template v-if="reorderable"
                ><template v-for="position in dropPositions" :key="position"
                  ><DropTarget :entry="entry" :position="position" /></template></template
              ><div
                class="neu-tree__row"
                :class="{
                  'neu-tree__row--selected': isSelected(entry.key),
                  'neu-tree__row--disabled': entry.node.disabled,
                }"
                :style="{
                  'padding-inline-start':
                    (entry.level - 1) * indentSize + 6 == null
                      ? undefined
                      : (entry.level - 1) * indentSize + 6 + 'px',
                }"
                v-bind="rowAttrs(rowId)"
                ><template v-if="entry.hasChildren"
                  ><button
                    class="neu-tree__toggle"
                    type="button"
                    tabindex="-1"
                    :aria-label="entry.expanded ? collapseLabel : expandLabel"
                    :class="{ 'neu-tree__toggle--open': entry.expanded }"
                    @click="onToggleClick(entry, $event)"
                    ><template v-if="entry.loading"
                      ><span class="neu-tree__spinner" aria-hidden="true" /></template
                    ><template v-else
                      ><svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                        <path d="m7 5 6 5-6 5" /></svg></template></button></template
                ><template v-else
                  ><span
                    class="neu-tree__toggle neu-tree__toggle--placeholder"
                    aria-hidden="true" /></template
                ><template v-if="selection.mode === 'checkbox'"
                  ><span
                    class="neu-tree__checkbox"
                    @change="restoreCheckbox(entry.key, $event)"
                    @click="$event.stopPropagation()"
                    ><NeuCheckbox
                      :tabIndex="-1"
                      :checked="checkboxState(entry.key) === 'checked'"
                      :indeterminate="checkboxState(entry.key) === 'mixed'"
                      :disabled="entry.node.disabled"
                      :ariaLabel="'Select ' + entry.node.label"
                      @update:checked="proposeSelection(entry.key, 'pointer')" /></span></template
                ><span class="neu-tree__content" @click="onContentClick(entry, $event)"
                  ><template v-if="$slots.node"
                    ><slot name="node" v-bind="templateContext(entry)" /></template
                  ><template v-else
                    ><span class="neu-tree__main"
                      ><span class="neu-tree__label">{{ entry.node.label }}</span
                      ><template v-if="entry.node.badge"
                        ><span class="neu-tree__badge">{{ entry.node.badge }}</span></template
                      ></span
                    ><template v-if="entry.node.description"
                      ><span class="neu-tree__description">{{ entry.node.description }}</span></template
                    ></template
                  ></span
                ><template v-if="entry.relation?.state === 'error'"
                  ><button
                    type="button"
                    class="neu-tree__retry"
                    :aria-label="retryLabel + ' ' + entry.node.label"
                    @click="onRetryClick(entry.key, $event)"
                    >{{ retryLabel }}</button
                  ></template
                ><template v-if="reorderable"
                  ><button
                    type="button"
                    class="neu-tree__drag-handle neu-draggable"
                    v-bind="dragAttributes(entry)"
                    @keydown="beginDrag(entry, $event)"
                    >⋮⋮</button
                  ></template
                ></div
              ><template v-if="nested && entry.expanded && entry.loadedChildren.length"
                ><div class="neu-tree__group" role="group"
                  ><template v-if="entry.level < maxGroupDepth"
                    ><template
                      v-for="child in visibleChildren(entry)"
                      :key="child.trackToken as PropertyKey"
                      ><component :is="NodeView" :entry="child" :nested="true" /></template></template
                  ><template v-else
                    ><template
                      v-for="child in visibleDescendants(entry)"
                      :key="child.trackToken as PropertyKey"
                      ><component
                        :is="NodeView"
                        :entry="child"
                        :nested="false" /></template></template></div></template></div></TreeNodes
          ><div
            v-if="virtualization"
            aria-hidden="true"
            :style="{
              height: (virtualRange.total - virtualRange.end) * virtualItemSize + 'px',
            }" /></div></template></div
  ></neu-tree>
</template>
<style lang="scss" src="./neu-tree.component.scss"></style>
