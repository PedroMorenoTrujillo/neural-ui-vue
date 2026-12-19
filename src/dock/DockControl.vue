<script setup lang="ts">
import { shallowRef, computed, watchEffect, ref } from 'vue';
import { useMedia } from '../internal/media';
import { useNavigation } from '../internal/navigation';
import { safeUrl } from '../internal/url';
import { vNeuTooltip } from '../tooltip/tooltip';
import IconOutlet from '../internal/IconOutlet.vue';
import NeuBadge from '../badge/BadgeControl.vue';
import {
  resolveNeuMenuAction,
  activateNeuMenuAction,
  type NeuResolvedMenuAction,
} from '../internal/neu-menu-action';
import { NeuRovingMenuController, type NeuTextDirection } from '../internal/neu-roving-menu-controller';
import type { NeuDockPosition, NeuDockItem, NeuDockItemTemplateContext } from './types';
const props = withDefaults(
  defineProps<{
    items?: NeuDockItem[];
    position?: NeuDockPosition;
    breakpoint?: string;
    ariaLabel?: string;
    ariaLabelledBy?: string | null;
    magnification?: boolean;
    direction?: NeuTextDirection;
  }>(),
  {
    items: () => [],
    position: 'bottom',
    breakpoint: '960px',
    ariaLabel: 'Application dock',
    ariaLabelledBy: null,
    magnification: true,
    direction: 'ltr',
  },
);
const dispatch = defineEmits<{
  itemClick: [NeuDockItem];
  itemFocus: [FocusEvent];
  itemBlur: [FocusEvent];
}>();
const { href, navigate } = useNavigation();
const list = ref<HTMLElement>();
const mobile = useMedia(() => '(max-width: ' + props.breakpoint + ')');
const coarsePointer = useMedia('(pointer: coarse)');
const controller = new NeuRovingMenuController({ orientation: 'horizontal' });
const hoveredIndex = shallowRef(-1);
const activeIndex = shallowRef(-1);
const orientation = computed(() =>
  props.position === 'left' || props.position === 'right' ? 'vertical' : 'horizontal',
);
const resolvedItems = computed(() =>
  props.items
    .map((item, index) => resolveNeuMenuAction(item, index))
    .filter((item) => item.visible && !item.separator),
);
function templateContext(
  action: NeuResolvedMenuAction<NeuDockItem>,
  index: number,
): NeuDockItemTemplateContext {
  return { $implicit: action.original, index, active: action.active };
}
function tabIndex(index: number): number {
  return activeIndex.value === index ? 0 : -1;
}
function activate(event: Event, action: NeuResolvedMenuAction<NeuDockItem>): void {
  if (activateNeuMenuAction(action, event)) dispatch('itemClick', action.original);
}
function onActionFocus(event: FocusEvent, index: number): void {
  controller.setActiveIndex(index);
  activeIndex.value = controller.index;
  dispatch('itemFocus', event);
}
function onKeydown(event: KeyboardEvent, index: number): void {
  controller.setActiveIndex(index);
  const result = controller.handleKey(event);
  if (!result.handled) return;
  activeIndex.value = result.activeIndex;
  const target = list.value?.querySelectorAll<HTMLElement>('.neu-dock__action')[result.activeIndex];
  if (result.activate) target?.click();
  else target?.focus();
}

watchEffect(() => {
  const resolved = resolvedItems.value;
  controller.configure({ orientation: orientation.value, direction: props.direction });
  activeIndex.value = controller.setItems(
    resolved.map((item) => ({
      key: item.key,
      label: item.label,
      disabled: item.disabled,
      hidden: !item.visible,
      separator: item.separator,
    })),
  );
});

function click(event: MouseEvent, action: NeuResolvedMenuAction<NeuDockItem>) {
  activate(event, action);
  if (action.routerLink != null) navigate(event, action.routerLink);
}
defineExpose({
  mobile,
  coarsePointer,
  hoveredIndex,
  activeIndex,
  orientation,
  resolvedItems,
  templateContext,
  tabIndex,
  activate,
  onActionFocus,
  onKeydown,
});
</script>
<template>
  <neu-dock
    class="neu-dock"
    :class="[
      'neu-dock--' + position,
      { 'neu-dock--mobile': mobile, 'neu-dock--magnify': magnification && !coarsePointer },
    ]"
    :dir="direction"
  >
    <nav
      class="neu-dock__container"
      :aria-label="ariaLabel"
      :aria-labelledby="ariaLabelledBy ?? undefined"
    >
      <ul
        ref="list"
        class="neu-dock__list"
        role="menubar"
        :aria-orientation="orientation"
        @mouseleave="hoveredIndex = -1"
      >
        <li
          v-for="(action, index) in resolvedItems"
          :key="action.key"
          class="neu-dock__item"
          role="none"
          :class="{
            'neu-dock__item--hovered': hoveredIndex === index,
            'neu-dock__item--neighbor': hoveredIndex >= 0 && Math.abs(hoveredIndex - index) === 1,
          }"
          @mouseenter="hoveredIndex = index"
        >
          <component
            :is="action.kind === 'router' || action.kind === 'external' ? 'a' : 'button'"
            class="neu-dock__action"
            role="menuitem"
            v-bind="
              action.kind === 'router'
                ? { href: href(action.routerLink!), 'aria-disabled': String(action.disabled) }
                : action.kind === 'external'
                  ? {
                      href: safeUrl(action.url!),
                      target: action.target,
                      rel: action.rel,
                      'aria-disabled': String(action.disabled),
                    }
                  : { type: 'button', disabled: action.disabled }
            "
            :class="{
              'neu-dock__action--active': action.active,
              'neu-dock__action--disabled':
                action.disabled && (action.kind === 'router' || action.kind === 'external'),
            }"
            :aria-current="action.active ? 'page' : undefined"
            :tabindex="tabIndex(index)"
            v-neu-tooltip="{ text: action.tooltip ?? action.label, disabled: coarsePointer }"
            :aria-label="action.label"
            @click="click($event, action)"
            @keydown="onKeydown($event, index)"
            @focus="onActionFocus($event, index)"
            @blur="dispatch('itemBlur', $event)"
          >
            <slot name="item" v-bind="templateContext(action, index)" :item="action.original">
              <IconOutlet
                v-if="action.icon"
                class="neu-dock__icon"
                :icon="action.icon"
                size="1.5rem"
                v-bind="{ '^size': '1.5rem' }"
                aria-hidden="true"
              />
              <span v-else class="neu-dock__fallback" aria-hidden="true">{{
                action.label.slice(0, 1)
              }}</span>
              <span class="neu-dock__label">{{ action.label }}</span>
              <NeuBadge
                v-if="action.badge != null"
                class="neu-dock__badge"
                size="sm"
                v-bind="{ '^size': 'sm' }"
                >{{ action.badge }}</NeuBadge
              >
            </slot></component
          ></li
        ></ul
      ></nav
    ></neu-dock
  >
</template>
<style lang="scss" src="./neu-dock.component.scss"></style>
