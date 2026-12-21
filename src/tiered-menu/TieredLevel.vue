<script setup lang="ts">
import { ref, shallowRef, computed, onMounted, onBeforeUnmount, getCurrentInstance } from 'vue';
import { useNeuId, nextNeuId } from '../internal/id';
import type { NeuMenuItem } from '../menu/types';
import type { NeuTieredOwner } from './state';
defineSlots<{ item?(context: { item: NeuMenuItem; $implicit: NeuMenuItem }): unknown }>();
const host = ref<HTMLElement>();

import FlyoutPanel from '../internal/FlyoutPanel.vue';
import NeuButton from '../button/ButtonControl.vue';
import NeuBadge from '../badge/BadgeControl.vue';
import IconOutlet from '../internal/IconOutlet.vue';
import { NeuRovingMenuController } from '../internal/neu-roving-menu-controller';
const props = withDefaults(
  defineProps<{
    owner: NeuTieredOwner;
    items?: readonly NeuMenuItem[];
    label?: string;
    levelId: string;
    ancestors?: readonly string[];
    parentKey?: string | null;
    parentTriggerId?: string | null;
  }>(),
  { items: () => [], label: 'Menu', ancestors: () => [], parentKey: null, parentTriggerId: null },
);
const active = ref(-1);
const app = getCurrentInstance()!.appContext.app;
const ids = new Map<string, string>();
function paneId(key: string) {
  if (!ids.has(key)) ids.set(key, nextNeuId(app, 'cdk-overlay-'));
  return ids.get(key)!;
}
function origin(key: string) {
  return host.value?.ownerDocument.getElementById(triggerId(key));
}
const controller = new NeuRovingMenuController({ orientation: 'vertical' });
let lastItems: readonly NeuMenuItem[] | null = null;
let focusOnAttach: string | null = null;
function tabIndexFor(index: number): 0 | -1 {
  reconcile();
  return active.value === index ? 0 : -1;
}
function setActiveIndex(index: number): void {
  reconcile();
  active.value = controller.setActiveIndex(index);
}
function childPath(key: string): string[] {
  return [...props.ancestors, key];
}
function triggerId(key: string): string {
  return `${props.levelId}-item-${tieredKeyToken(key)}`;
}
function submenuId(key: string): string {
  return `${triggerId(key)}-submenu`;
}
function onPointerEnter(item: NeuMenuItem, event: PointerEvent): void {
  // Opening under a resting finger can redirect the tap to the next level.
  if (event.pointerType === 'touch') return;
  if (item.disabled || !item.children?.length || props.owner.isExpanded(item.key)) return;
  props.owner.openBranch(props.ancestors, item.key);
}
function onClick(item: NeuMenuItem, event: Event): void {
  if (item.disabled) return;
  if (item.children?.length) {
    if (!props.owner.isExpanded(item.key)) props.owner.openBranch(props.ancestors, item.key);
  } else {
    props.owner.activateLeaf(item, event);
  }
}
function onKeydown(item: NeuMenuItem, index: number, event: KeyboardEvent): void {
  setActiveIndex(index);
  const openKey = props.owner.direction() === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
  const closeKey = props.owner.direction() === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
  if (event.key === 'Escape' || event.key === closeKey) {
    if (props.parentKey) {
      event.preventDefault();
      event.stopPropagation();
      closeCurrent();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      props.owner.closeDeepest();
      return;
    }
  }
  if (event.key === openKey && item.children?.length) {
    event.preventDefault();
    event.stopPropagation();
    openAndFocus(item);
    return;
  }
  controller.configure({ direction: props.owner.direction() });
  const result = controller.handleKey(event);
  active.value = controller.index;
  if (!result.handled) return;
  event.stopPropagation();
  if (result.activate) {
    if (item.children?.length) {
      if (props.owner.isExpanded(item.key)) props.owner.closeBranch(item.key);
      else openAndFocus(item);
    } else {
      props.owner.activateLeaf(item, event);
    }
    return;
  }
  focusActiveItem();
}
function onAttach(overlay: HTMLElement, key: string): void {
  if (focusOnAttach !== key) return;
  focusOnAttach = null;
  queueMicrotask(() => {
    if (!host.value || !props.owner.isExpanded(key)) return;
    overlay
      .querySelector<HTMLElement>('[role="menuitem"]:not([disabled])')
      ?.focus({ preventScroll: true });
  });
}
function openAndFocus(item: NeuMenuItem): void {
  if (props.owner.isExpanded(item.key)) {
    host
      .value!.ownerDocument.getElementById(submenuId(item.key))
      ?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])')
      ?.focus({ preventScroll: true });
  } else {
    focusOnAttach = item.key;
    props.owner.openBranch(props.ancestors, item.key);
  }
}
function closeCurrent(): void {
  const key = props.parentKey;
  if (key) props.owner.closeBranch(key);
  const parentId = props.parentTriggerId;
  if (parentId) host.value!.ownerDocument.getElementById(parentId)?.focus({ preventScroll: true });
}
function reconcile(): void {
  const items = props.items;
  if (items === lastItems) return;
  lastItems = items;
  active.value = controller.setItems(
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
      `:scope > .neu-tiered-menu__list > [data-neu-tiered-index="${controller.index}"]`,
    )
    ?.focus({ preventScroll: true });
}
function tieredKeyToken(key: string): string {
  return [...key].map((character) => character.codePointAt(0)!.toString(16)).join('-') || 'empty';
}
</script>
<template>
  <neu-tiered-level class="neu-tiered-level" ref="host"
    ><div
      class="neu-menu__list neu-tiered-menu__list"
      role="menu"
      :id="levelId"
      :dir="parentKey ? owner.direction() : undefined"
      :aria-label="label"
      :data-neu-tiered-owner="owner.id"
      ><template v-for="(item, index) in items" :key="item.key"
        ><template v-if="item.visible !== false && item.separator"
          ><div class="neu-menu__separator" role="separator" /></template
        ><template v-else-if="item.visible !== false"
          ><NeuButton
            cdkoverlayorigin=""
            type="button"
            class="neu-menu__item neu-tiered-menu__item"
            role="menuitem"
            tone="neutral"
            variant="ghost"
            size="sm"
            :id="triggerId(item.key)"
            :disabled="!!item.disabled"
            :tabindex="tabIndexFor(index)"
            :data-neu-tiered-index="index"
            :aria-haspopup="item.children?.length ? 'menu' : undefined"
            :aria-expanded="item.children?.length ? owner.isExpanded(item.key) : undefined"
            :aria-controls="item.children?.length ? submenuId(item.key) : undefined"
            @focus="setActiveIndex(index)"
            @pointerenter="onPointerEnter(item, $event)"
            @keydown="onKeydown(item, index, $event)"
            @click="onClick(item, $event)"
            v-bind="{ '^tone': 'neutral', '^variant': 'ghost', '^size': 'sm' }"
            ><template v-if="$slots.item"
              ><span class="neu-menu__custom-content"
                ><slot name="item" :item="item" :$implicit="item" /></span></template
            ><template v-else
              ><template v-if="item.icon"
                ><IconOutlet
                  class="neu-menu__icon"
                  size="1rem"
                  aria-hidden="true"
                  :icon="item.icon"
                  v-bind="{ '^size': '1rem' }" /></template
              ><span class="neu-menu__label">{{ item.label }}</span
              ><template v-if="item.badge != null"
                ><NeuBadge size="sm" v-bind="{ '^size': 'sm' }">{{ item.badge }}</NeuBadge></template
              ><template v-if="item.shortcut"
                ><kbd class="neu-menu__shortcut">{{ item.shortcut }}</kbd></template
              ></template
            ><template v-if="item.children?.length"
              ><svg
                class="neu-tiered-menu__chevron"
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
                <polyline points="9 6 15 12 9 18" /></svg></template></NeuButton
          ><template v-if="item.children?.length"
            ><FlyoutPanel
              v-if="owner.overlayReady() && owner.isExpanded(item.key) && origin(item.key)"
              :origin="origin(item.key)!"
              :id="paneId(item.key)"
              :side="true"
              :rtl="owner.direction() === 'rtl'"
              :gap="0"
              :margin="0"
              @attach="onAttach($event, item.key)"
              ><TieredLevel
                class="neu-tiered-menu__panel"
                :owner="owner"
                :items="item.children"
                :label="item.label"
                :level-id="submenuId(item.key)"
                :ancestors="childPath(item.key)"
                :parent-key="item.key"
                :parent-trigger-id="triggerId(item.key)"
                ><template v-if="$slots.item" #item="ctx"
                  ><slot
                    name="item"
                    v-bind="
                      ctx
                    " /></template></TieredLevel></FlyoutPanel></template></template></template></div
  ></neu-tiered-level>
</template>
