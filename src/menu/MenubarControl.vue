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
const host = ref<HTMLElement>();

import MenuButtonControl from './MenuButtonControl.vue';
type Branch = InstanceType<typeof MenuButtonControl>;
const branches = ref<Branch[]>([]);
const props = withDefaults(defineProps<{ items?: NeuMenuItem[]; ariaLabel?: string }>(), {
  items: () => [],
  ariaLabel: 'Menu bar',
});
const dispatch = defineEmits<{ itemClick: [NeuMenuItem] }>();
const controller = new NeuRovingMenuController({ orientation: 'horizontal' });
function onBranchHover(target: Branch): void {
  if (target.disabled || target.open) return;
  const opened = branches.value.find((button) => button.open);
  if (!opened) return;
  opened.close();
  target.toggle();
}
function onBranchOpenChange(target: Branch, open: boolean): void {
  if (!open) return;
  for (const button of branches.value) {
    if (button !== target && button.open) button.close();
  }
}
function onFocusin(event: FocusEvent): void {
  reconcile();
  const target = (event.target as HTMLElement).closest<HTMLElement>('[data-neu-menubar-index]');
  const index = Number(target?.dataset['neuMenubarIndex']);
  if (Number.isInteger(index)) controller.setActiveIndex(index);
  applyTabIndexes();
}
function onKeydown(event: KeyboardEvent): void {
  const itemElement = (event.target as HTMLElement).closest<HTMLElement>('[data-neu-menubar-index]');
  const index = Number(itemElement?.dataset['neuMenubarIndex']);
  if (!Number.isInteger(index)) return;
  reconcile();
  controller.setActiveIndex(index);
  const direction = host.value!.ownerDocument.defaultView?.getComputedStyle(host.value!).direction;
  controller.configure({ direction: direction === 'rtl' ? 'rtl' : 'ltr' });
  const result = controller.handleKey(event);
  if (!result.handled) return;
  if (result.activate) {
    (event.target as HTMLElement).click();
    return;
  }
  applyTabIndexes();
  focusItemAtIndex(result.activeIndex);
}
function activate(item: NeuMenuItem, originalEvent: Event): void {
  if (item.disabled) return;
  item.command?.({ originalEvent, item });
  dispatch('itemClick', item);
}
function reconcile(): void {
  controller.setItems(
    props.items.map((item) => ({
      key: item.key,
      label: item.label,
      disabled: item.disabled,
      hidden: item.visible === false,
      separator: item.separator,
    })),
  );
  applyTabIndexes();
}
function itemElements(): HTMLElement[] {
  return Array.from(
    host.value!.querySelectorAll<HTMLElement>(
      ':scope > .neu-menubar__list > button, :scope > .neu-menubar__list > neu-menu-button > button',
    ),
  );
}
function focusItemAtIndex(index: number): void {
  const owner = host.value!.querySelector<HTMLElement>(
    `:scope > .neu-menubar__list > [data-neu-menubar-index="${index}"]`,
  );
  const target = owner?.matches('button') ? owner : owner?.querySelector<HTMLElement>('button');
  target?.focus();
}
function applyTabIndexes(): void {
  for (const element of itemElements()) {
    const owner = element.matches('[data-neu-menubar-index]') ? element : element.parentElement;
    const index = Number(owner?.dataset['neuMenubarIndex']);
    element.tabIndex = controller.tabIndexFor(index);
    element.setAttribute('role', 'menuitem');
  }
}
function findBranch(index: number) {
  return branches.value.find((b) => b.$el.dataset.neuMenubarIndex === String(index))!;
}
onMounted(reconcile);
watch(() => props.items, reconcile, { flush: 'post' });
defineExpose({ onFocusin, onKeydown });
</script>
<template>
  <neu-menubar ref="host" class="neu-menubar"
    ><nav
      class="neu-menubar__list"
      role="menubar"
      aria-orientation="horizontal"
      :aria-label="ariaLabel"
      @keydown="onKeydown"
      @focusin="onFocusin"
    >
      <template v-for="(item, index) in items" :key="item.key">
        <span
          v-if="item.visible !== false && item.separator"
          class="neu-menubar__separator"
          role="separator"
        />
        <MenuButtonControl
          v-else-if="item.visible !== false && item.children?.length"
          ref="branches"
          role="none"
          :data-neu-menubar-index="index"
          :items="item.children"
          :label="item.label"
          :disabled="!!item.disabled"
          @pointerenter="onBranchHover(findBranch(index))"
          @openChange="onBranchOpenChange(findBranch(index), $event)"
          @itemClick="dispatch('itemClick', $event)"
        >
          <template #default
            ><slot name="item" :item="item" :$implicit="item"
              ><IconOutlet
                v-if="item.icon"
                :icon="item.icon"
                size="1rem"
                v-bind="{ '^size': '1rem' }"
                aria-hidden="true"
              /><span>{{ item.label }}</span
              ><NeuBadge v-if="item.badge != null" size="sm" v-bind="{ '^size': 'sm' }">{{
                item.badge
              }}</NeuBadge
              ><kbd v-if="item.shortcut" class="neu-menu__shortcut">{{ item.shortcut }}</kbd></slot
            ></template
          ><template v-if="$slots.item" #item="ctx"><slot name="item" v-bind="ctx" /></template
        ></MenuButtonControl>
        <NeuButton
          v-else-if="item.visible !== false"
          type="button"
          tone="neutral"
          variant="ghost"
          size="sm"
          v-bind="{ '^tone': 'neutral', '^variant': 'ghost', '^size': 'sm' }"
          class="neu-menubar__item"
          role="menuitem"
          :data-neu-menubar-index="index"
          :disabled="!!item.disabled"
          @click="activate(item, $event)"
          ><slot name="item" :item="item" :$implicit="item"
            ><IconOutlet
              v-if="item.icon"
              :icon="item.icon"
              size="1rem"
              v-bind="{ '^size': '1rem' }"
              aria-hidden="true"
            /><span>{{ item.label }}</span
            ><NeuBadge v-if="item.badge != null" size="sm" v-bind="{ '^size': 'sm' }">{{
              item.badge
            }}</NeuBadge
            ><kbd v-if="item.shortcut" class="neu-menu__shortcut">{{ item.shortcut }}</kbd></slot
          ></NeuButton
        >
      </template></nav
    ></neu-menubar
  >
</template>
