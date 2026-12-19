<script setup lang="ts">
import { shallowRef, computed, watch, ref, onMounted } from 'vue';
import NeuButton from '../button/ButtonControl.vue';
import MenuButton from '../menu/MenuButtonControl.vue';
import type { NeuMenuItem } from '../menu/types';
import type {
  NeuToolbarAction,
  NeuToolbarSize,
  NeuToolbarTone,
  NeuToolbarVariant,
  NeuToolbarWrap,
} from './types';
type NeuDensity = 'compact' | 'normal' | 'relaxed';
interface ToolbarFocus {
  readonly from: Element | null;
  readonly to: HTMLButtonElement;
  readonly closingTrigger?: HTMLButtonElement;
}

const props = withDefaults(
  defineProps<{
    size?: NeuToolbarSize;
    shadow?: boolean;
    bordered?: boolean;
    density?: NeuDensity;
    wrap?: NeuToolbarWrap;
    tone?: NeuToolbarTone;
    variant?: NeuToolbarVariant;
    actions?: readonly NeuToolbarAction[];
    moreActionsLabel?: string;
  }>(),
  {
    size: 'md',
    shadow: false,
    bordered: false,
    density: 'normal',
    wrap: 'nowrap',
    tone: 'neutral',
    variant: 'soft',
    actions: () => [],
    moreActionsLabel: 'More actions',
  },
);
const dispatch = defineEmits<{ actionSelected: [NeuToolbarAction] }>();
const actionGroup = ref<HTMLElement>(),
  moreContainer = ref<HTMLElement>(),
  moreMenu = ref<InstanceType<typeof MenuButton>>();
const visibleIds = shallowRef<ReadonlySet<string> | null>(null);
const pendingFocus = shallowRef<ToolbarFocus | null>(null);
const overflowItems = computed<NeuMenuItem[]>(() =>
  props.actions
    .filter((action) => !isVisible(action.id))
    .map((action) => ({ key: action.id, label: action.label, disabled: action.disabled ?? false })),
);
const hostClasses = computed(() => ({
  'neu-toolbar': true,
  [`neu-toolbar--${props.size}`]: true,
  [`neu-toolbar--${props.tone}`]: true,
  [`neu-toolbar--${props.variant}`]: true,
  [`neu-toolbar--density-${props.density}`]: true,
  [`neu-toolbar--${props.wrap}`]: true,
  'neu-toolbar--shadow': props.shadow,
  'neu-toolbar--bordered': props.bordered,
}));
function isVisible(id: string): boolean {
  return visibleIds.value?.has(id) ?? true;
}
function selectInlineAction(action: NeuToolbarAction): void {
  if (isVisible(action.id)) dispatch('actionSelected', action);
}
function selectOverflowAction(item: NeuMenuItem): void {
  const action = props.actions.find((candidate) => candidate.id === item.key);
  if (action && !action.disabled) dispatch('actionSelected', action);
}
function measureActions(
  actions: readonly NeuToolbarAction[],
  buttons: readonly HTMLButtonElement[],
  group: HTMLElement,
  more: HTMLElement,
): void {
  const available = group.clientWidth;
  const widths = buttons.map((button) => button.offsetWidth);
  if (!widths.some(Boolean)) return; // Hidden containers will be measured when they are shown.

  const gap =
    Number.parseFloat(group.ownerDocument.defaultView?.getComputedStyle(group).columnGap ?? '') || 0;
  const required = widths.reduce((total, width) => total + width, gap * (actions.length - 1));
  const ids =
    required <= available
      ? new Set(actions.map((action) => action.id))
      : actionsThatFit(actions, widths, available - more.offsetWidth, gap);
  const previous = visibleIds.value;
  if (previous?.size === ids.size && [...ids].every((id) => previous.has(id))) return;
  moveFocus(actions, buttons, more, ids);
  visibleIds.value = ids;
}
function actionsThatFit(
  actions: readonly NeuToolbarAction[],
  widths: readonly number[],
  available: number,
  gap: number,
): Set<string> {
  const ranked = actions.map((action, index) => ({ action, width: widths[index] ?? 0 }));
  ranked.sort((a, b) => (b.action.priority ?? 0) - (a.action.priority ?? 0));
  const visible = new Set<string>();
  for (const { action, width } of ranked) {
    const required = width + gap;
    if (required > available) break;
    available -= required;
    visible.add(action.id);
  }
  return visible;
}
function moveFocus(
  actions: readonly NeuToolbarAction[],
  buttons: readonly HTMLButtonElement[],
  more: HTMLElement,
  visible: ReadonlySet<string>,
): void {
  const doc = more.ownerDocument;
  const from = doc.activeElement;
  const trigger = more.querySelector('button');
  if (!trigger) return;

  const focusedButton = buttons.findIndex((button) => button === from);
  const focusedAction = actions[focusedButton];
  if (focusedAction && !visible.has(focusedAction.id)) {
    pendingFocus.value = { from, to: trigger };
    return;
  }

  const panelId = trigger.getAttribute('aria-controls');
  const panel = panelId ? doc.getElementById(panelId) : null;
  const focusedItem = panel?.contains(from) ? from?.closest<HTMLElement>('[data-neu-menu-index]') : null;
  const itemIndex = focusedItem?.dataset['neuMenuIndex'];
  const item = itemIndex === undefined ? undefined : overflowItems.value[Number(itemIndex)];
  const reappeared = item
    ? actions.findIndex((action) => action.id === item.key && visible.has(action.id))
    : -1;
  const next =
    reappeared >= 0
      ? buttons[reappeared]
      : buttons.find((button, index) => visible.has(actions[index]!.id) && !button.disabled);
  const allVisible = visible.size === actions.length;
  const menu = moreMenu.value;
  const closing = menu?.open && (allVisible || reappeared >= 0);
  if (closing) menu?.close();
  if (next && (reappeared >= 0 || (allVisible && (from === trigger || focusedItem)))) {
    pendingFocus.value = { from, to: next, closingTrigger: closing ? trigger : undefined };
  }
}
watch(
  [actionGroup, moreContainer, () => props.actions],
  ([group, more, actions], _, cleanup) => {
    if (!group || !more) return;
    const buttons = Array.from(group.querySelectorAll<HTMLButtonElement>('.neu-toolbar__action'));
    if (actions.length !== buttons.length) return;
    const measure = () => measureActions(actions, buttons, group, more);
    measure();
    const Observer = group.ownerDocument.defaultView?.ResizeObserver;
    if (!Observer) return;
    const observer = new Observer(measure);
    for (const el of [group, more, ...buttons]) observer.observe(el, { box: 'border-box' });
    cleanup(() => observer.disconnect());
  },
  { flush: 'post' },
);
watch(
  pendingFocus,
  (transfer) => {
    if (!transfer) return;
    pendingFocus.value = null;
    const focus = () => {
      const doc = transfer.to.ownerDocument;
      if (
        doc.activeElement === transfer.from ||
        doc.activeElement === doc.body ||
        doc.activeElement === transfer.closingTrigger
      )
        transfer.to.focus({ preventScroll: true });
    };
    if (transfer.closingTrigger) queueMicrotask(focus);
    else focus();
  },
  { flush: 'post' },
);
defineExpose({ hostClasses });
</script>
<template>
  <neu-toolbar :class="hostClasses">
    <div class="neu-toolbar__section neu-toolbar__section--start"><slot name="start" /></div>
    <div class="neu-toolbar__section neu-toolbar__section--center"><slot name="center" /></div>
    <div class="neu-toolbar__section neu-toolbar__section--end"><slot name="end" /></div>
    <div v-if="actions.length" ref="actionGroup" class="neu-toolbar__actions">
      <div
        v-for="action in actions"
        :key="action.id"
        class="neu-toolbar__action-slot"
        :class="{ 'neu-toolbar__action-slot--measuring': !isVisible(action.id) }"
      >
        <NeuButton
          class="neu-toolbar__action"
          :inert="!isVisible(action.id)"
          :aria-hidden="isVisible(action.id) ? undefined : 'true'"
          :data-neu-toolbar-action="action.id"
          :size="size"
          :tone="tone"
          :variant="action.variant ?? 'ghost'"
          :disabled="action.disabled ?? false"
          @neuClick="selectInlineAction(action)"
          >{{ action.label }}</NeuButton
        >
      </div>
      <div
        class="neu-toolbar__action-slot"
        :class="{ 'neu-toolbar__action-slot--measuring': !overflowItems.length }"
        ><div
          ref="moreContainer"
          class="neu-toolbar__more"
          :inert="!overflowItems.length"
          :aria-hidden="overflowItems.length ? undefined : 'true'"
          ><MenuButton
            ref="moreMenu"
            :label="moreActionsLabel"
            :items="overflowItems"
            @itemClick="selectOverflowAction" /></div></div
    ></div>
    <div class="neu-toolbar__section neu-toolbar__section--secondary"><slot name="secondary" /></div
    ><slot />
  </neu-toolbar>
</template>
