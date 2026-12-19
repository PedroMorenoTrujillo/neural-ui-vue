<script setup lang="ts" generic="T = NeuCascadeSelectNode, V = NeuOptionValue<T>">
import { shallowRef, inject, ref, computed, watch, getCurrentInstance, onBeforeUnmount } from 'vue';
import { useNeuId, nextNeuId } from '../internal/id';
import { NEU_OVERLAY_DISMISS_GUARD, allowsNeuOverlayDismissal } from '../foundation/overlay-dismiss';
import { walkNeuTreeDepthFirst } from '../internal/neu-tree-traversal';
import ConnectedPanel from '../internal/ConnectedPanel.vue';
import {
  type NeuOptionAccessor,
  type NeuOptionDisabledAccessor,
  type NeuOptionLabelAccessor,
  type NeuOptionValue,
  type NeuOptionActivatedEvent,
  readNeuOptionAccessor,
  resolveNeuOptionDisabled,
  resolveNeuOptionLabel,
  resolveNeuOptionValue,
} from '../option-api/neu-option-api';
import type { NeuCascadeSelectNode } from './types';
interface SelectionPath<T> {
  ancestors: T[];
  node: T;
  index: number;
}

const props = withDefaults(
  defineProps<{
    options?: readonly T[];
    optionLabel?: NeuOptionLabelAccessor<T> | null;
    optionValue?: (option: T) => V;
    compareWith?: (left: V, right: V) => boolean;
    optionDisabled?: NeuOptionDisabledAccessor<T> | null;
    optionChildren?: NeuOptionAccessor<T, readonly T[]> | null;
    label?: string;
    placeholder?: string;
    rootLabel?: string;
    emptyLabel?: string;
    breadcrumbAriaLabel?: string;
    backAriaLabel?: string;
    clearAriaLabel?: string;
    clearable?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    hidden?: boolean;
    invalid?: boolean;
    pending?: boolean;
    touched?: boolean;
    dirty?: boolean;
    required?: boolean;
    errors?: readonly unknown[];
  }>(),
  {
    options: () => [],
    optionLabel: null,
    compareWith: Object.is,
    optionDisabled: null,
    optionChildren: null,
    label: '',
    placeholder: 'Select...',
    rootLabel: 'All options',
    emptyLabel: 'No options found',
    breadcrumbAriaLabel: 'Cascade levels',
    backAriaLabel: 'Back to previous level',
    clearAriaLabel: 'Clear selection',
    clearable: false,
    disabled: false,
    readonly: false,
    hidden: false,
    invalid: false,
    pending: false,
    touched: false,
    dirty: false,
    required: false,
    errors: () => [],
  },
);
const dispatch = defineEmits<{
  touch: [];
  opened: [];
  closed: [];
  groupChange: [readonly T[]];
  optionActivated: [NeuOptionActivatedEvent<T, V>];
}>();
const host = ref<HTMLElement>();
const origin = ref<HTMLButtonElement>();
const triggerId = useNeuId('neu-cascade-select-');
const app = getCurrentInstance()!.appContext.app;
const paneId = ref('');
const dismissGuard = inject(NEU_OVERLAY_DISMISS_GUARD, null);
let destroyed = false;
const value = defineModel<V | null>('value', { default: null });
const model = shallowRef<V | null>(value.value);
watch(
  value,
  (v) => {
    model.value = v;
  },
  { flush: 'sync' },
);
function updateValue(v: V | null) {
  model.value = v;
  value.value = v;
}
const viewportMargin = 8;
const panelMaxHeight = 360;
let panelAttached = false;
let focusFrame: number | null = null;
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
const panelId = `${triggerId}-panel`;
const open = shallowRef(false);
const activePath = shallowRef<T[]>([]);
const activeIndex = shallowRef(0);
const isPanelAbove = shallowRef(false);
const panelPosition = shallowRef<{ width: string | null; maxHeight: string | null }>({
  width: null,
  maxHeight: null,
});
const isDisabled = computed(() => props.disabled);
const rootNodes = computed(() => props.options);
const currentNodes = computed(() => {
  const path = activePath.value;
  return path.length ? childrenOf(path[path.length - 1]) : rootNodes.value;
});
const activeOptionId = computed(() => {
  const index = activeIndex.value;
  return currentNodes.value[index] === undefined ? null : optionDomId(index);
});
const selectedNode = computed(() => {
  const current = model.value;
  if (current === null) return null;
  return findSelectionPath(rootNodes.value, current)?.node ?? null;
});
function toggle(): void {
  if (isDisabled.value) return;
  if (open.value) {
    close();
  } else {
    openPanel();
  }
}
function openPanel(): void {
  if (isDisabled.value) return;
  restoreSelectionNavigation();
  syncPanelPosition();
  open.value = true;
  focusCurrentOption();
}
function close(): void {
  const wasOpen = open.value;
  restoreSelectionNavigation();
  open.value = false;
  if (wasOpen) focusTrigger();
}
function requestClose(reason: 'escape' | 'outside-pointer', event: Event): void {
  if (
    !allowsNeuOverlayDismissal(dismissGuard, {
      source: 'cascade-select',
      reason,
      originalEvent: event,
    })
  )
    return;
  if (!open.value) return;
  close();
}
function clear(event: Event): void {
  event.stopPropagation();
  if (isDisabled.value || props.readonly) return;
  const wasOpen = open.value;
  updateValue(null);
  close();
  if (!wasOpen) focusTrigger();
}
function activate(node: T, originalEvent?: Event): void {
  if (destroyed || isDisabled.value || props.readonly || isOptionDisabled(node)) return;
  activeIndex.value = currentNodes.value.indexOf(node);
  if (hasChildren(node)) {
    activePath.value = [...activePath.value, node];
    dispatch('groupChange', [...activePath.value]);
    activeIndex.value = firstEnabledIndex(childrenOf(node));
    focusCurrentOption();
    return;
  }

  const value = optionValueOf(node);
  updateValue(value);
  if (originalEvent)
    dispatch('optionActivated', {
      option: node,
      value,
      source: originalEvent.type.startsWith('key') ? 'keyboard' : 'pointer',
      originalEvent,
    });
  close();
}
function goBack(event?: Event): void {
  event?.preventDefault();
  if (destroyed || isDisabled.value || !activePath.value.length) return;
  activePath.value = activePath.value.slice(0, -1);
  dispatch('groupChange', [...activePath.value]);
  activeIndex.value = firstEnabledIndex(currentNodes.value);
  focusCurrentOption();
}
function goToDepth(depth: number): void {
  const nextPath = depth < 0 ? [] : activePath.value.slice(0, depth + 1);
  if (destroyed || isDisabled.value || nextPath.length === activePath.value.length) return;
  activePath.value = nextPath;
  dispatch('groupChange', [...nextPath]);
  activeIndex.value = firstEnabledIndex(currentNodes.value);
  focusCurrentOption();
}
function onTriggerKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault();
    requestClose('escape', event);
    return;
  }
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    toggle();
    return;
  }
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    if (!open.value) openPanel();
  }
}
function onOptionKeydown(event: KeyboardEvent, index: number): void {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    moveFocus(event.key === 'ArrowDown' ? 1 : -1, index);
    return;
  }
  if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault();
    const enabled = enabledIndices(currentNodes.value);
    if (enabled.length) {
      activeIndex.value = event.key === 'Home' ? enabled[0] : enabled[enabled.length - 1];
      focusCurrentOption();
    }
    return;
  }
  if (event.key === 'ArrowRight') {
    event.preventDefault();
    const node = currentNodes.value[index];
    if (node && hasChildren(node) && !isOptionDisabled(node)) activate(node, event);
    return;
  }
  if (event.key === 'ArrowLeft') {
    event.preventDefault();
    goBack(event);
    return;
  }
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    const node = currentNodes.value[index];
    if (node) activate(node, event);
    return;
  }
  if (event.key === 'Escape') {
    event.preventDefault();
    requestClose('escape', event);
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
function hasChildren(option: T): boolean {
  return childrenOf(option).length > 0;
}
function isOptionSelected(option: T): boolean {
  const current = model.value;
  return current !== null && props.compareWith(optionValueOf(option), current);
}
function trackByOption(index: number, _option: T): string {
  return `${panelId}-depth-${activePath.value.length}-option-${index}`;
}
function trackByPath(index: number, _node: T): string {
  return `${panelId}-path-${index}`;
}
function optionDomId(index: number): string {
  return `${panelId}-depth-${activePath.value.length}-option-${index}`;
}
function focus(options?: FocusOptions): void {
  if (isDisabled.value) return;
  host.value!.querySelector<HTMLElement>('.neu-cascade-select__trigger')?.focus(options);
}
function reset(): void {
  activePath.value = [];
  activeIndex.value = firstEnabledIndex(rootNodes.value);
  open.value = false;
}
function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget;
  if (
    next instanceof Node &&
    (host.value!.contains(next) || document.getElementById(panelId)?.contains(next))
  )
    return;
  dispatch('touch');
}
function childrenOf(node: T): readonly T[] {
  const accessor = props.optionChildren;
  const rawChildren = accessor ? readNeuOptionAccessor(node, accessor) : readLegacyChildren(node);
  return Array.isArray(rawChildren) ? (rawChildren as readonly T[]) : [];
}
function readLegacyChildren(node: T): unknown {
  if (typeof node !== 'object' || node === null) return undefined;
  return (node as Record<PropertyKey, unknown>)['children'];
}
function findSelectionPath(nodes: readonly T[], value: V): SelectionPath<T> | null {
  const entries = walkNeuTreeDepthFirst(nodes, (node) => childrenOf(node));
  const entryIndex = entries.findIndex((entry) => props.compareWith(optionValueOf(entry.node), value));
  if (entryIndex < 0) return null;

  const entry = entries[entryIndex];
  const ancestors: T[] = [];
  let parentEntryIndex = entry.parentEntryIndex;
  while (parentEntryIndex != null) {
    const parent = entries[parentEntryIndex];
    ancestors.push(parent.node);
    parentEntryIndex = parent.parentEntryIndex;
  }
  ancestors.reverse();
  return { ancestors, node: entry.node, index: entry.index };
}
function restoreSelectionNavigation(): void {
  const current = model.value;
  if (current === null) {
    activePath.value = [];
    activeIndex.value = firstEnabledIndex(rootNodes.value);
    return;
  }
  const selected = findSelectionPath(rootNodes.value, current);
  if (!selected) {
    activePath.value = [];
    activeIndex.value = firstEnabledIndex(rootNodes.value);
    return;
  }
  activePath.value = selected.ancestors;
  activeIndex.value = selected.index;
}
function enabledIndices(nodes: readonly T[]): number[] {
  return nodes.reduce<number[]>((indices, node, index) => {
    if (!isOptionDisabled(node)) indices.push(index);
    return indices;
  }, []);
}
function firstEnabledIndex(nodes: readonly T[]): number {
  return enabledIndices(nodes)[0] ?? 0;
}
function moveFocus(direction: 1 | -1, currentIndex: number): void {
  const enabled = enabledIndices(currentNodes.value);
  if (!enabled.length) return;
  const currentPosition = Math.max(0, enabled.indexOf(currentIndex));
  const nextPosition = (currentPosition + direction + enabled.length) % enabled.length;
  activeIndex.value = enabled[nextPosition];
  focusCurrentOption();
}
function focusCurrentOption(): void {
  scheduleFocus(() => document.getElementById(activeOptionId.value ?? '')?.focus());
}
function focusTrigger(): void {
  scheduleFocus(() => host.value!.querySelector<HTMLElement>(`#${triggerId}`)?.focus());
}
function scheduleFocus(focus: () => void): void {
  if (!(typeof window !== 'undefined') || destroyed) return;
  cancelFocusFrame();
  focusFrame = requestAnimationFrame(() => {
    focusFrame = null;
    if (!destroyed) focus();
  });
}
function cancelFocusFrame(): void {
  if (focusFrame === null) return;
  cancelAnimationFrame(focusFrame);
  focusFrame = null;
}
function syncPanelPosition(): void {
  if (!(typeof window !== 'undefined')) return;
  const trigger = host.value!.querySelector<HTMLElement>('.neu-cascade-select__trigger');
  if (!trigger) return;
  const rect = trigger.getBoundingClientRect();
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const width = Math.min(Math.max(rect.width, 280), viewportWidth - viewportMargin * 2);
  const below = Math.max(0, viewportHeight - rect.bottom - viewportMargin - 6);
  const above = Math.max(0, rect.top - viewportMargin - 6);
  const aboveWins = above > below && above >= 180;
  panelPosition.value = {
    width: `${width}px`,
    maxHeight: `${Math.max(180, Math.min(panelMaxHeight, aboveWins ? above : below))}px`,
  };
}
function overlayKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && !e.defaultPrevented) requestClose('escape', e);
}
watch(open, (isOpen) => {
  if (isOpen) paneId.value ||= nextNeuId(app, 'cdk-overlay-');
  else if (panelAttached) onPanelDetached();
});
onBeforeUnmount(() => {
  destroyed = true;
  cancelFocusFrame();
});
defineExpose({
  triggerId,
  viewportMargin,
  panelId,
  open,
  activePath,
  activeIndex,
  isPanelAbove,
  panelPosition,
  isDisabled,
  rootNodes,
  currentNodes,
  activeOptionId,
  selectedNode,
  toggle,
  openPanel,
  close,
  requestClose,
  clear,
  activate,
  goBack,
  goToDepth,
  onTriggerKeydown,
  onOptionKeydown,
  optionLabelOf,
  optionValueOf,
  isOptionDisabled,
  hasChildren,
  isOptionSelected,
  trackByOption,
  trackByPath,
  optionDomId,
  focus,
  reset,
  onFocusOut,
});
</script>
<template>
  <neu-cascade-select ref="host" class="neu-cascade-select" :hidden="hidden" @focusout="onFocusOut"
    ><template v-if="label"
      ><label class="neu-cascade-select__label" :for="triggerId">{{ label }}</label></template
    ><div class="neu-cascade-select__control"
      ><button
        cdkoverlayorigin=""
        type="button"
        class="neu-cascade-select__trigger"
        :id="triggerId"
        :disabled="isDisabled"
        :aria-haspopup="'listbox'"
        :aria-expanded="open ? 'true' : 'false'"
        :aria-controls="panelId + '-listbox'"
        :aria-label="label || placeholder"
        :aria-disabled="isDisabled ? 'true' : undefined"
        :class="{
          'neu-cascade-select__trigger--open': open,
          'neu-cascade-select__trigger--has-clear': clearable && selectedNode,
        }"
        @click="toggle()"
        @keydown="onTriggerKeydown($event)"
        ref="origin"
        ><span
          class="neu-cascade-select__value"
          :class="{ 'neu-cascade-select__placeholder': !selectedNode }"
          ><template v-if="$slots.selected"
            ><slot name="selected" v-bind="{ $implicit: selectedNode }" /></template
          ><template v-else
            >{{ ' ' }}{{ selectedNode ? optionLabelOf(selectedNode!) : placeholder }}{{ ' ' }}</template
          ></span
        ><svg
          class="neu-cascade-select__chevron"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          focusable="false"
        >
          <polyline points="6 9 12 15 18 9" /></svg></button
      ><template v-if="clearable && selectedNode"
        ><button
          type="button"
          class="neu-cascade-select__clear"
          :disabled="isDisabled"
          :aria-label="clearAriaLabel"
          @click="clear($event)"
          >{{ ' × ' }}</button
        ></template
      ></div
    ><ConnectedPanel
      v-if="open && origin"
      :origin="origin"
      :margin="viewportMargin"
      :gap="6"
      align="start"
      :width="panelPosition.width"
      :pane-id="paneId"
      @placed="isPanelAbove = $event"
      @outside="requestClose('outside-pointer', $event)"
      @attached="onPanelAttached()"
      @keydown="overlayKey"
      ><div
        class="neu-cascade-select__panel"
        :id="panelId"
        :class="{ 'neu-cascade-select__panel--above': isPanelAbove }"
        :style="{ 'max-height': panelPosition.maxHeight ?? undefined }"
        ><template v-if="$slots.header"><slot name="header" /></template
        ><nav class="neu-cascade-select__breadcrumbs" :aria-label="breadcrumbAriaLabel"
          ><button
            type="button"
            class="neu-cascade-select__breadcrumb"
            :aria-current="activePath.length === 0 ? 'page' : undefined"
            :class="{ 'neu-cascade-select__breadcrumb--active': activePath.length === 0 }"
            @click="goToDepth(-1)"
            >{{ ' ' }}{{ rootLabel }}{{ ' ' }}</button
          ><template v-for="(node, $index) in activePath" :key="trackByPath($index, node)"
            ><span class="neu-cascade-select__separator" aria-hidden="true">/</span
            ><button
              type="button"
              class="neu-cascade-select__breadcrumb"
              :aria-current="$index === activePath.length - 1 ? 'page' : undefined"
              :class="{ 'neu-cascade-select__breadcrumb--active': $index === activePath.length - 1 }"
              @click="goToDepth($index)"
              >{{ ' ' }}{{ optionLabelOf(node) }}{{ ' ' }}</button
            ></template
          ></nav
        ><div class="neu-cascade-select__level-heading"
          ><template v-if="activePath.length"
            ><button
              type="button"
              class="neu-cascade-select__back"
              :aria-label="backAriaLabel"
              @click="goBack($event)"
              >{{ ' ← ' }}</button
            ></template
          ><span>{{
            activePath.length ? optionLabelOf(activePath[activePath.length - 1]) : rootLabel
          }}</span></div
        ><div
          class="neu-cascade-select__options"
          role="listbox"
          :id="panelId + '-listbox'"
          :aria-label="label || placeholder"
          :aria-activedescendant="activeOptionId ?? undefined"
          ><template v-for="(node, $index) in currentNodes" :key="trackByOption($index, node)"
            ><button
              type="button"
              class="neu-cascade-select__option"
              role="option"
              :id="optionDomId($index)"
              :aria-selected="isOptionSelected(node) ? 'true' : 'false'"
              :aria-disabled="isOptionDisabled(node) ? 'true' : undefined"
              :tabindex="isOptionDisabled(node) ? -1 : activeIndex === $index ? 0 : -1"
              :class="{
                'neu-cascade-select__option--active': activeIndex === $index,
                'neu-cascade-select__option--selected': isOptionSelected(node),
                'neu-cascade-select__option--disabled': isOptionDisabled(node),
              }"
              @click="activate(node, $event)"
              @keydown="onOptionKeydown($event, $index)"
              ><template v-if="$slots.item"
                ><slot
                  name="item"
                  v-bind="{
                    $implicit: node,
                    depth: activePath.length,
                    hasChildren: hasChildren(node),
                  }" /></template
              ><template v-else
                ><span class="neu-cascade-select__option-label">{{
                  optionLabelOf(node)
                }}</span></template
              ><template v-if="hasChildren(node)"
                ><span class="neu-cascade-select__option-arrow" aria-hidden="true">→</span></template
              ></button
            ></template
          ></div
        ><template v-if="!currentNodes.length"
          ><div class="neu-cascade-select__empty" role="status"
            ><template v-if="$slots.empty"><slot name="empty" /></template
            ><template v-else>{{ ' ' }}{{ emptyLabel }}{{ ' ' }}</template></div
          ></template
        ><template v-if="$slots.footer"><slot name="footer" /></template></div></ConnectedPanel
  ></neu-cascade-select>
</template>
<style lang="scss" src="./neu-cascade-select.component.scss"></style>
