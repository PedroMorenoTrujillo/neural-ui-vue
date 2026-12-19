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

import MenuControl from './MenuControl.vue';
import ConnectedPanel from '../internal/ConnectedPanel.vue';
import { useNeuId, nextNeuId } from '../internal/id';
import {
  NEU_OVERLAY_DISMISS_GUARD,
  allowsNeuOverlayDismissal,
  type NeuOverlayDismissReason,
} from '../foundation/overlay-dismiss';
const props = withDefaults(
  defineProps<{ items?: NeuMenuItem[]; label?: string; disabled?: boolean }>(),
  { items: () => [], label: 'Menu', disabled: false },
);
const dispatch = defineEmits<{ itemClick: [NeuMenuItem]; openChange: [boolean] }>();
const panelId = useNeuId('neu-menu-button-panel-');
const app = getCurrentInstance()!.appContext.app;
let paneId = '';
const dismissGuard = inject(NEU_OVERLAY_DISMISS_GUARD, null);
const trigger = computed(() => host.value?.querySelector('button'));
let disposed = false;
onBeforeUnmount(() => (disposed = true));
const open = shallowRef(false);
let focusLastOnAttach = false;
function toggle(): void {
  if (props.disabled) return;
  if (open.value) {
    close();
  } else {
    openMenu(false);
  }
}
function close(): void {
  if (open.value) {
    open.value = false;
    dispatch('openChange', false);
    queueMicrotask(() => {
      if (!disposed) trigger.value?.focus({ preventScroll: true });
    });
  }
}
function requestClose(reason: NeuOverlayDismissReason, event: Event): void {
  if (
    !allowsNeuOverlayDismissal(dismissGuard, {
      source: 'menu',
      reason,
      originalEvent: event,
    })
  )
    return;
  close();
}
function onTriggerKeydown(event: KeyboardEvent): void {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  event.preventDefault();
  openMenu(event.key === 'ArrowUp');
}
function onOverlayAttach(): void {
  queueMicrotask(() => {
    if (disposed || !open.value) return;
    const items = Array.from(
      document
        .getElementById(panelId)
        ?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? [],
    );
    (focusLastOnAttach ? items.at(-1) : items[0])?.focus({ preventScroll: true });
    focusLastOnAttach = false;
  });
}
function onOverlayKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault();
    requestClose('escape', event);
  }
}
function onItemClick(item: NeuMenuItem): void {
  dispatch('itemClick', item);
  close();
}
function openMenu(focusLast: boolean): void {
  if (open.value || props.disabled) return;
  focusLastOnAttach = focusLast;
  paneId ||= nextNeuId(app, 'cdk-overlay-');
  open.value = true;
  dispatch('openChange', true);
}
defineExpose({
  open,
  close,
  toggle,
  disabled: computed(() => props.disabled),
  requestClose,
  onTriggerKeydown,
  onOverlayAttach,
  onOverlayKeydown,
  onItemClick,
});
</script>
<template>
  <neu-menu-button ref="host" class="neu-menu-button">
    <NeuButton
      type="button"
      tone="neutral"
      variant="ghost"
      size="sm"
      v-bind="{ '^tone': 'neutral', '^variant': 'ghost', '^size': 'sm' }"
      cdkoverlayorigin=""
      class="neu-menu-button__trigger"
      :aria-expanded="open"
      :aria-controls="panelId"
      aria-haspopup="menu"
      :disabled="disabled"
      @click="toggle"
      @keydown="onTriggerKeydown"
      ><slot>{{ label }}</slot></NeuButton
    >
    <ConnectedPanel
      v-if="open"
      :origin="trigger!"
      :pane-id="paneId"
      :margin="0"
      align="start"
      :gap="0"
      @outside="requestClose('outside-pointer', $event)"
      @attached="onOverlayAttach"
      @keydown="onOverlayKeydown"
    >
      <MenuControl class="neu-menu-button__panel" :id="panelId" :items="items" @itemClick="onItemClick"
        ><template v-if="$slots.item" #item="ctx"><slot name="item" v-bind="ctx" /></template
      ></MenuControl>
    </ConnectedPanel>
  </neu-menu-button>
</template>
