<script setup lang="ts">
import { shallowRef, computed, watch, ref, onMounted, onBeforeUnmount } from 'vue';
import { useNeuId } from '../internal/id';
import { useNavigation } from '../internal/navigation';
import { safeUrl } from '../internal/url';
import { vNeuTooltip, type NeuTooltipPosition } from '../tooltip/tooltip';
import { neuIconPlus as iconPlus } from '../internal/neu-semantic-icons';
import { neuStructuralIconPath as iconFallbackPath } from '../internal/neu-icon-fallbacks';
import IconOutlet from '../internal/IconOutlet.vue';
import NeuBadge from '../badge/BadgeControl.vue';
import {
  resolveNeuMenuAction,
  activateNeuMenuAction,
  type NeuResolvedMenuAction,
} from '../internal/neu-menu-action';
import { NeuRovingMenuController } from '../internal/neu-roving-menu-controller';
import type {
  NeuSpeedDialDirection,
  NeuSpeedDialType,
  NeuSpeedDialVisibilityReason,
  NeuSpeedDialItem,
  NeuSpeedDialAnimationConfig,
  NeuSpeedDialTooltipConfig,
  NeuSpeedDialVisibilityEvent,
  NeuSpeedDialItemEvent,
  NeuSpeedDialItemTemplateContext,
  NeuSpeedDialTriggerTemplateContext,
} from './types';
const props = withDefaults(
  defineProps<{
    id?: string;
    items?: readonly NeuSpeedDialItem[];
    open?: boolean | null;
    direction?: NeuSpeedDialDirection;
    type?: NeuSpeedDialType;
    radius?: number;
    mask?: boolean;
    disabled?: boolean;
    hideOnClickOutside?: boolean;
    animation?: Readonly<NeuSpeedDialAnimationConfig>;
    tooltip?: Readonly<NeuSpeedDialTooltipConfig> | null;
    ariaLabel?: string | null;
    ariaLabelledBy?: string | null;
    ariaDescribedBy?: string | null;
    tabindex?: number;
  }>(),
  {
    items: () => [],
    open: null,
    direction: 'up',
    type: 'linear',
    radius: 80,
    mask: false,
    disabled: false,
    hideOnClickOutside: true,
    animation: () => ({}),
    tooltip: null,
    ariaLabel: 'Quick actions',
    ariaLabelledBy: null,
    ariaDescribedBy: null,
    tabindex: 0,
  },
);
const dispatch = defineEmits<{
  openChange: [boolean];
  triggerClick: [MouseEvent];
  itemActivate: [NeuSpeedDialItemEvent];
  opened: [NeuSpeedDialVisibilityEvent];
  closed: [NeuSpeedDialVisibilityEvent];
}>();
const { href, navigate } = useNavigation();
const host = ref<HTMLElement>(),
  trigger = ref<HTMLButtonElement>();
const generatedId = useNeuId('neu-speed-dial-');
const controller = new NeuRovingMenuController({ orientation: 'both' });
const _isOpen = shallowRef(false);
const pendingKeyboardFocus = shallowRef<number | null>(null);
let previousOwnedOpen: boolean | null = null;
let pendingOwnedTransition:
  | {
      open: boolean;
      originalEvent: Event | null;
      reason: NeuSpeedDialVisibilityReason;
      restoreFocus: boolean;
    }
  | undefined;
const isOpen = computed(() => props.open ?? _isOpen.value);
const listId = computed(() => `${props.id ?? generatedId}-list`);
const focusedIndex = shallowRef(-1);
const resolvedItems = computed(() =>
  props.items
    .map((item, index) => resolveNeuMenuAction(item, index))
    .filter((item) => item.visible && !item.separator),
);
const itemDelay = computed(() => Math.max(0, props.animation.itemDelay ?? 30));
const rotateTrigger = computed(() => props.animation.rotateTrigger !== false);
function open(): void {
  openWithReason(null, 'programmatic');
}
function close(): void {
  closeWithReason(null, 'programmatic');
}
function toggle(): void {
  isOpen.value ? close() : open();
}
function itemContext(
  action: NeuResolvedMenuAction<NeuSpeedDialItem>,
  index: number,
): NeuSpeedDialItemTemplateContext {
  return {
    $implicit: action.original,
    index,
    active: action.active,
    disabled: action.disabled,
    open: isOpen.value,
  };
}
function triggerContext(): NeuSpeedDialTriggerTemplateContext {
  return { $implicit: isOpen.value, open: isOpen.value };
}
function itemTabIndex(index: number): number {
  return focusedIndex.value === index ? 0 : -1;
}
function tooltipText(action: NeuResolvedMenuAction<NeuSpeedDialItem>): string {
  return action.tooltip ?? (props.tooltip ? action.label : '');
}
function tooltipPosition(): NeuTooltipPosition {
  const explicit = props.tooltip?.position;
  if (explicit) return explicit;
  return props.direction === 'left' || props.direction.startsWith('up') ? 'top' : 'right';
}
function onTriggerClick(event: MouseEvent): void {
  pendingKeyboardFocus.value = null;
  event.stopPropagation();
  dispatch('triggerClick', event);
  if (props.disabled) return;
  isOpen.value ? closeWithReason(event, 'trigger') : openWithReason(event, 'trigger');
}
function activateItem(event: Event, action: NeuResolvedMenuAction<NeuSpeedDialItem>): void {
  event.stopPropagation();
  if (!activateNeuMenuAction(action, event)) return;
  dispatch('itemActivate', { originalEvent: event, item: action.original });
  closeWithReason(event, 'item', true);
}
function setFocused(index: number): void {
  controller.setActiveIndex(index);
  focusedIndex.value = controller.index;
}
function onActionKeydown(event: KeyboardEvent, index: number): void {
  if (event.key === 'Escape') {
    event.preventDefault();
    closeWithReason(event, 'escape', true);
    return;
  }
  configureTextDirection();
  controller.setActiveIndex(index);
  const result = controller.handleKey(event);
  if (!result.handled) return;
  focusedIndex.value = result.activeIndex;
  const target = actionElement(result.activeIndex);
  if (result.activate) {
    target?.click();
    return;
  }
  if (target) {
    (event.currentTarget as HTMLElement).tabIndex = -1;
    target.tabIndex = 0;
    target.focus();
  }
}
function onTriggerKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    if (props.disabled) return;
    const wasOpen = isOpen.value;
    if (!isOpen.value) openWithReason(event, 'trigger');
    const candidates = resolvedItems.value
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => !item.disabled);
    const boundary = event.key === 'ArrowDown' ? candidates[0] : candidates.at(-1);
    if (!boundary) return;
    setFocused(boundary.index);
    if (!wasOpen) {
      pendingKeyboardFocus.value = boundary.index;
      return;
    }
    const target = actionElement(boundary.index);
    if (target) {
      target.tabIndex = 0;
      target.focus();
    }
  } else if (event.key === 'Escape') {
    event.preventDefault();
    closeWithReason(event, 'escape', true);
  }
}
function onMaskPointerDown(event: PointerEvent): void {
  event.stopPropagation();
  closeWithReason(event, 'mask');
}
function onDocumentPointerDown(event: PointerEvent): void {
  if (!isOpen.value || !props.hideOnClickOutside) return;
  if (!host.value!.contains(event.target as Node)) {
    closeWithReason(event, 'outside');
  }
}
function itemStyle(index: number): Record<string, string> {
  const delay = isOpen.value
    ? index * itemDelay.value
    : (resolvedItems.value.length - index - 1) * itemDelay.value;
  if (props.type === 'linear') {
    return { '--neu-speed-delay': `${delay}ms`, '--neu-speed-index': `${index}` };
  }
  const count = resolvedItems.value.length;
  const { start, sweep } = arc();
  const angle =
    count <= 1 ? start : start + (sweep * index) / (count - (props.type === 'circle' ? 0 : 1));
  const radians = (angle * Math.PI) / 180;
  const x = Math.cos(radians) * props.radius;
  const y = Math.sin(radians) * props.radius;
  return {
    '--neu-speed-x': `${x.toFixed(2)}px`,
    '--neu-speed-y': `${y.toFixed(2)}px`,
    '--neu-speed-delay': `${delay}ms`,
  };
}
function openWithReason(originalEvent: Event | null, reason: NeuSpeedDialVisibilityReason): void {
  if (props.disabled || isOpen.value) return;
  if (proposeOwnedState(true, originalEvent, reason, false)) return;
  _isOpen.value = true;
  dispatch('opened', { originalEvent, reason });
  dispatch('openChange', true);
}
function closeWithReason(
  originalEvent: Event | null,
  reason: NeuSpeedDialVisibilityReason,
  restoreFocus = false,
): void {
  pendingKeyboardFocus.value = null;
  if (!isOpen.value) return;
  if (proposeOwnedState(false, originalEvent, reason, restoreFocus)) return;
  _isOpen.value = false;
  dispatch('closed', { originalEvent, reason });
  if (restoreFocus && typeof window !== 'undefined') trigger.value!.focus();
  dispatch('openChange', false);
}
function proposeOwnedState(
  open: boolean,
  originalEvent: Event | null,
  reason: NeuSpeedDialVisibilityReason,
  restoreFocus: boolean,
): boolean {
  if (props.open === null) return false;
  pendingOwnedTransition = { open, originalEvent, reason, restoreFocus };
  dispatch('openChange', open);
  return true;
}
function configureTextDirection(): void {
  if (typeof window === 'undefined') return;
  const direction = host.value!.ownerDocument.defaultView?.getComputedStyle(host.value!).direction;
  controller.configure({ direction: direction === 'rtl' ? 'rtl' : 'ltr' });
}
function actionElement(index: number): HTMLElement | null {
  return host.value!.querySelector(`[data-neu-speed-index="${index}"]`);
}
function arc(): { start: number; sweep: number } {
  const direction = props.direction;
  if (props.type === 'circle') return { start: -90, sweep: 360 };
  if (props.type === 'semi-circle') {
    if (direction === 'down') return { start: 0, sweep: 180 };
    if (direction === 'left') return { start: 90, sweep: 180 };
    if (direction === 'right') return { start: -90, sweep: 180 };
    return { start: 180, sweep: 180 };
  }
  const starts: Record<string, number> = {
    'up-left': 180,
    'up-right': 270,
    'down-left': 90,
    'down-right': 0,
    up: 225,
    down: 45,
    left: 135,
    right: -45,
  };
  return { start: starts[direction] ?? 270, sweep: 90 };
}
watch(
  [pendingKeyboardFocus, isOpen],
  ([index, visible]) => {
    if (index === null || !visible) return;
    pendingKeyboardFocus.value = null;
    if (!trigger.value?.matches(':focus') || props.disabled) return;
    const target = actionElement(index);
    if (target) {
      target.tabIndex = 0;
      target.focus();
    }
  },
  { flush: 'post' },
);
watch(
  resolvedItems,
  (items) => {
    focusedIndex.value = controller.setItems(
      items.map(({ key, label, disabled }) => ({ key, label, disabled })),
    );
  },
  { immediate: true },
);
watch(
  () => props.open,
  (owned) => {
    if (owned === null) {
      previousOwnedOpen = null;
      pendingOwnedTransition = undefined;
      return;
    }
    if (previousOwnedOpen === null) {
      previousOwnedOpen = owned;
      return;
    }
    if (previousOwnedOpen === owned) return;
    previousOwnedOpen = owned;
    const pending = pendingOwnedTransition?.open === owned ? pendingOwnedTransition : null;
    pendingOwnedTransition = undefined;
    const event = {
      originalEvent: pending?.originalEvent ?? null,
      reason: pending?.reason ?? 'programmatic',
    } as NeuSpeedDialVisibilityEvent;
    if (owned) dispatch('opened', event);
    else {
      dispatch('closed', event);
      if (pending?.restoreFocus) trigger.value?.focus();
    }
  },
  { immediate: true },
);
watch(
  [() => props.disabled, isOpen],
  ([disabled, visible]) => {
    if (disabled && visible) closeWithReason(null, 'disabled');
  },
  { immediate: true },
);
onMounted(() => document.addEventListener('pointerdown', onDocumentPointerDown));
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDocumentPointerDown));
function click(event: MouseEvent, action: NeuResolvedMenuAction<NeuSpeedDialItem>) {
  activateItem(event, action);
  if (action.routerLink != null) navigate(event, action.routerLink);
}
defineExpose({ isOpen, listId, focusedIndex, resolvedItems, open, close, toggle });
</script>
<template>
  <neu-speed-dial
    ref="host"
    class="neu-speed-dial"
    :class="{
      'neu-speed-dial--open': isOpen,
      'neu-speed-dial--disabled': disabled,
      'neu-speed-dial--linear': type === 'linear',
      'neu-speed-dial--circle': type !== 'linear',
    }"
    :data-direction="direction"
  >
    <div
      v-if="mask && isOpen"
      class="neu-speed-dial__mask"
      aria-hidden="true"
      @pointerdown="onMaskPointerDown" />
    <div class="neu-speed-dial__root">
      <ul class="neu-speed-dial__list" role="menu" :id="listId" :aria-hidden="!isOpen" :inert="!isOpen">
        <li
          v-for="(action, index) in resolvedItems"
          :key="action.key"
          class="neu-speed-dial__item"
          role="none"
          :class="{ 'neu-speed-dial__item--visible': isOpen }"
          :style="itemStyle(index)"
        >
          <component
            :is="action.kind === 'router' || action.kind === 'external' ? 'a' : 'button'"
            class="neu-speed-dial__action"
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
              'neu-speed-dial__action--active': action.active,
              'neu-speed-dial__action--disabled':
                action.disabled && (action.kind === 'router' || action.kind === 'external'),
            }"
            :data-neu-speed-index="index"
            :tabindex="isOpen ? itemTabIndex(index) : -1"
            v-neu-tooltip="{
              text: tooltipText(action),
              disabled: !tooltipText(action),
              position: tooltipPosition(),
            }"
            :aria-label="action.label"
            @click="click($event, action)"
            @keydown="onActionKeydown($event, index)"
            @focus="setFocused(index)"
          >
            <slot name="item" v-bind="itemContext(action, index)" :item="action.original">
              <IconOutlet
                v-if="action.icon"
                :icon="action.icon"
                :fallback-path="iconFallbackPath(action.icon)"
                size="1.2rem"
                v-bind="{ '^size': '1.2rem' }"
                aria-hidden="true"
              />
              <span class="neu-speed-dial__label">{{ action.label }}</span>
              <NeuBadge
                v-if="action.badge != null"
                class="neu-speed-dial__badge"
                size="sm"
                v-bind="{ '^size': 'sm' }"
                >{{ action.badge }}</NeuBadge
              >
            </slot></component
          ></li
        ></ul
      >
      <button
        ref="trigger"
        class="neu-speed-dial__trigger"
        type="button"
        :disabled="disabled"
        :tabindex="disabled ? -1 : tabindex"
        :aria-label="ariaLabelledBy ? undefined : (ariaLabel ?? undefined)"
        :aria-labelledby="ariaLabelledBy ?? undefined"
        :aria-describedby="ariaDescribedBy ?? undefined"
        aria-haspopup="menu"
        :aria-expanded="isOpen"
        :aria-controls="listId"
        @click="onTriggerClick"
        @keydown="onTriggerKeydown"
        @blur="pendingKeyboardFocus = null"
      >
        <slot name="trigger" v-bind="triggerContext()"
          ><IconOutlet
            class="neu-speed-dial__trigger-icon"
            :class="{ 'neu-speed-dial__trigger-icon--rotate': rotateTrigger && isOpen }"
            :icon="iconPlus"
            :fallback-path="iconFallbackPath(iconPlus)"
            size="1.35rem"
            v-bind="{ '^size': '1.35rem' }"
            aria-hidden="true"
        /></slot>
      </button> </div
  ></neu-speed-dial>
</template>
<style lang="scss" src="./neu-speed-dial.component.scss"></style>
