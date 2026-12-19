<script setup lang="ts">
import { ref, shallowRef, computed, onMounted, onBeforeUnmount, getCurrentInstance } from 'vue';
import { useNeuId, nextNeuId } from '../internal/id';
import type { NeuMenuItem } from '../menu/types';
import type { NeuTieredOwner } from './state';
defineSlots<{ item?(context: { item: NeuMenuItem; $implicit: NeuMenuItem }): unknown }>();
const host = ref<HTMLElement>();

import TieredLevel from './TieredLevel.vue';
import { openTieredPath, closeTieredBranch, deepestTieredBranch } from './state';
const id = useNeuId('neu-tiered-menu-');
const props = withDefaults(
  defineProps<{
    items?: NeuMenuItem[];
    ariaLabel?: string;
    expandedKeys?: readonly string[] | undefined;
  }>(),
  { items: () => [], ariaLabel: 'Tiered menu', expandedKeys: undefined },
);
const dispatch = defineEmits<{ expandedKeysChange: [string[]]; itemClick: [NeuMenuItem] }>();
const localExpandedKeys = shallowRef<readonly string[]>([]);
const overlayReady = shallowRef(false);
const appliedKeys = computed(() => props.expandedKeys ?? localExpandedKeys.value);
const appliedSet = computed(() => new Set(appliedKeys.value));
const rendererOwner: NeuTieredOwner = {
  id: id,
  overlayReady: () => overlayReady.value,
  isExpanded: (key) => appliedSet.value.has(key),
  openBranch: (ancestors, key) => propose(openTieredPath(ancestors, key)),
  closeBranch: (key) => propose(closeTieredBranch(appliedKeys.value, props.items, key)),
  closeDeepest: () => {
    const key = deepestTieredBranch(props.items, appliedSet.value);
    if (key) propose(closeTieredBranch(appliedKeys.value, props.items, key));
  },
  activateLeaf: (item, event) => {
    if (item.disabled) return;
    item.command?.({ originalEvent: event, item });
    dispatch('itemClick', item);
    if (appliedKeys.value.length) propose([]);
  },
  direction: () => direction(),
};
function onDocumentPointerDown(event: PointerEvent): void {
  if (!appliedKeys.value.length) return;
  const withinOwner = event
    .composedPath()
    .some(
      (node) =>
        node instanceof Element &&
        (host.value!.contains(node) || node.getAttribute('data-neu-tiered-owner') === id),
    );
  if (!withinOwner) propose([]);
}
function propose(keys: string[]): void {
  if (sameMenuKeys(appliedKeys.value, keys)) return;
  if (props.expandedKeys === undefined) localExpandedKeys.value = keys;
  dispatch('expandedKeysChange', keys);
}
function direction(): 'ltr' | 'rtl' {
  return host.value!.ownerDocument.defaultView?.getComputedStyle(host.value!).direction === 'rtl'
    ? 'rtl'
    : 'ltr';
}
function sameMenuKeys(current: readonly string[], next: readonly string[]): boolean {
  return current.length === next.length && current.every((key, index) => key === next[index]);
}

onMounted(() => {
  overlayReady.value = true;
  document.addEventListener('pointerdown', onDocumentPointerDown);
});
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDocumentPointerDown));
</script>
<template>
  <neu-tiered-menu class="neu-tiered-menu" ref="host"
    ><TieredLevel :owner="rendererOwner" :items="items" :label="ariaLabel" :level-id="id"
      ><template v-if="$slots.item" #item="ctx"><slot name="item" v-bind="ctx" /></template></TieredLevel
  ></neu-tiered-menu>
</template>
