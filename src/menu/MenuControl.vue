<script setup lang="ts">
import {
  shallowRef,
  computed,
  ref,
  onMounted,
  watch,
  nextTick,
  getCurrentInstance,
  inject,
  onBeforeUnmount,
} from 'vue';
import { NeuRovingMenuController } from '../internal/neu-roving-menu-controller';
import NeuButton from '../button/ButtonControl.vue';
import NeuBadge from '../badge/BadgeControl.vue';
import IconOutlet from '../internal/IconOutlet.vue';
import type { NeuMenuItem } from './types';
defineSlots<{ item?: (scope: { item: NeuMenuItem; $implicit: NeuMenuItem }) => unknown }>();
const host = ref<HTMLElement>();

const props = withDefaults(
  defineProps<{
    items?: NeuMenuItem[];
    ariaLabel?: string;
    expandedKeys?: readonly string[] | undefined;
  }>(),
  { items: () => [], ariaLabel: 'Menu', expandedKeys: undefined },
);
const dispatch = defineEmits<{ expandedKeysChange: [string[]]; itemClick: [NeuMenuItem] }>();
function collectMenuBranchKeys(items: readonly NeuMenuItem[]): string[] {
  const keys: string[] = [];
  const stack = [...items].reverse();
  while (stack.length) {
    const item = stack.pop()!;
    if (!item.children?.length) continue;
    keys.push(item.key);
    for (let index = item.children.length - 1; index >= 0; index--) {
      stack.push(item.children[index]);
    }
  }
  return keys;
}

const current = ref(-1);
const collapsedKeys = shallowRef<ReadonlySet<string>>(new Set());
const branchKeys = computed(() => collectMenuBranchKeys(props.items));
const effectiveExpandedKeys = computed<readonly string[]>(
  () => props.expandedKeys ?? branchKeys.value.filter((key) => !collapsedKeys.value.has(key)),
);
const effectiveExpandedKeySet = computed(() => new Set(effectiveExpandedKeys.value));
const controller = new NeuRovingMenuController({ orientation: 'vertical' });
let lastItems: readonly NeuMenuItem[] | null = null;
function tabIndexFor(index: number): 0 | -1 {
  reconcileItems();
  return current.value === index ? 0 : -1;
}
function setActiveIndex(index: number): void {
  reconcileItems();
  current.value = controller.setActiveIndex(index);
}
function onItemKeydown(item: NeuMenuItem, index: number, event: KeyboardEvent): void {
  reconcileItems();
  current.value = controller.setActiveIndex(index);

  const direction = host.value!.ownerDocument.defaultView?.getComputedStyle(host.value!).direction;
  const openKey = direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
  const closeKey = direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
  if (event.key === 'Escape') {
    if (item.children?.length && isExpanded(item)) {
      event.preventDefault();
      event.stopPropagation();
      toggleExpanded(item);
      return;
    }
    const parent = host.value!.closest('.neu-menu__child')
      ?.previousElementSibling as HTMLButtonElement | null;
    if (parent?.getAttribute('aria-expanded') === 'true' && !parent.disabled) {
      event.preventDefault();
      event.stopPropagation();
      // Reuse the parent branch's guarded, consumer-owned expansion proposal.
      parent.click();
      parent.focus();
      return;
    }
  }
  if (event.key === openKey && item.children?.length) {
    event.preventDefault();
    if (!isExpanded(item)) {
      toggleExpanded(item);
      return;
    }
    const child = (event.currentTarget as HTMLElement).nextElementSibling?.querySelector<HTMLElement>(
      '[role="menuitem"]:not([disabled])',
    );
    child?.focus();
    return;
  }
  if (event.key === closeKey) {
    if (item.children?.length && isExpanded(item)) {
      event.preventDefault();
      toggleExpanded(item);
      return;
    }
    const parent = (event.currentTarget as HTMLElement).closest('.neu-menu__child')
      ?.previousElementSibling as HTMLElement | null;
    if (parent) {
      event.preventDefault();
      parent.focus();
      return;
    }
  }

  controller.configure({ direction: direction === 'rtl' ? 'rtl' : 'ltr' });
  const result = controller.handleKey(event);
  current.value = controller.index;
  if (!result.handled) return;
  if (result.activate) {
    activate(item, event);
    return;
  }
  focusActiveItem();
}
function activate(item: NeuMenuItem, originalEvent?: Event): void {
  if (!item.disabled) {
    if (item.children?.length) {
      toggleExpanded(item);
      return;
    }
    item.command?.({ originalEvent: originalEvent ?? new Event('menuitemactivate'), item });
    dispatch('itemClick', item);
  }
}
function isExpanded(item: NeuMenuItem): boolean {
  return !!item.children?.length && effectiveExpandedKeySet.value.has(item.key);
}
function toggleExpanded(item: NeuMenuItem): void {
  if (!item.children?.length || item.disabled) return;
  const next = new Set(effectiveExpandedKeys.value);
  if (next.has(item.key)) next.delete(item.key);
  else next.add(item.key);
  applyExpansionProposal([...next]);
}
function onChildExpansionChange(keys: string[]): void {
  applyExpansionProposal(keys);
}
function applyExpansionProposal(keys: string[]): void {
  if (props.expandedKeys === undefined) {
    const expanded = new Set(keys);
    collapsedKeys.value = new Set(branchKeys.value.filter((key) => !expanded.has(key)));
  }
  dispatch('expandedKeysChange', keys);
}
function reconcileItems(): void {
  const items = props.items;
  if (items === lastItems) return;
  lastItems = items;
  current.value = controller.setItems(
    items.map((item) => ({
      key: item.key,
      label: item.label,
      disabled: item.disabled,
      hidden: item.visible === false,
      separator: item.separator,
    })),
  );
}
function focusActiveItem(): void {
  host
    .value!.querySelector<HTMLElement>(
      `:scope > .neu-menu__list > [data-neu-menu-index="${controller.index}"]`,
    )
    ?.focus();
}
watch(() => props.items, reconcileItems, { immediate: true, flush: 'sync' });
defineExpose({
  branchKeys,
  effectiveExpandedKeys,
  tabIndexFor,
  setActiveIndex,
  onItemKeydown,
  activate,
  isExpanded,
  toggleExpanded,
  onChildExpansionChange,
});
</script>
<template>
  <neu-menu ref="host" class="neu-menu"
    ><div class="neu-menu__list" role="menu" :aria-label="ariaLabel">
      <template v-for="(item, index) in items" :key="item.key">
        <div
          v-if="item.visible !== false && item.separator"
          class="neu-menu__separator"
          role="separator" />
        <template v-else-if="item.visible !== false">
          <NeuButton
            type="button"
            tone="neutral"
            variant="ghost"
            size="sm"
            v-bind="{ '^tone': 'neutral', '^variant': 'ghost', '^size': 'sm' }"
            role="menuitem"
            class="neu-menu__item"
            :disabled="!!item.disabled"
            :tabindex="tabIndexFor(index)"
            :data-neu-menu-index="index"
            :aria-haspopup="item.children?.length ? 'menu' : undefined"
            :aria-expanded="item.children?.length ? isExpanded(item) : undefined"
            @focus="setActiveIndex(index)"
            @keydown="onItemKeydown(item, index, $event)"
            @click="activate(item, $event)"
          >
            <span v-if="$slots.item" class="neu-menu__custom-content"
              ><slot name="item" :item="item" :$implicit="item" /></span
            ><template v-else
              ><IconOutlet
                v-if="item.icon"
                class="neu-menu__icon"
                :icon="item.icon"
                size="1rem"
                v-bind="{ '^size': '1rem' }"
                aria-hidden="true"
              /><span class="neu-menu__label">{{ item.label }}</span
              ><NeuBadge v-if="item.badge != null" size="sm" v-bind="{ '^size': 'sm' }">{{
                item.badge
              }}</NeuBadge
              ><kbd v-if="item.shortcut" class="neu-menu__shortcut">{{ item.shortcut }}</kbd></template
            >
            <svg
              v-if="item.children?.length"
              class="neu-menu__chevron"
              aria-hidden="true"
              width="1em"
              height="1em"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <polyline points="9 6 15 12 9 18" />
            </svg>
          </NeuButton>
          <div v-if="item.children?.length && isExpanded(item)" class="neu-menu__child"
            ><MenuControl
              :items="item.children"
              :aria-label="item.label"
              :expanded-keys="effectiveExpandedKeys"
              @expandedKeysChange="onChildExpansionChange"
              @itemClick="dispatch('itemClick', $event)"
              ><template v-if="$slots.item" #item="ctx"
                ><slot name="item" v-bind="ctx" /></template></MenuControl
          ></div> </template></template></div
  ></neu-menu>
</template>
