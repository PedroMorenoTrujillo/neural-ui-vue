<script setup lang="ts">
import { shallowRef, ref, watch, computed, onMounted, onBeforeUnmount } from 'vue';
import { useOverlayStack } from '../internal/overlay-stack';
import { vNeuFocusTrap, vNeuModalFocus, focusTrapFor } from '../focus-trap/directives';
import IconOutlet from '../internal/IconOutlet.vue';
import { neuIconX as iconX } from '../internal/neu-semantic-icons';
import { neuStructuralIconPath as iconFallbackPath } from '../internal/neu-icon-fallbacks';
import type { NeuCloseReason, NeuCloseRequest } from '../foundation/overlay-dismiss';
const stack = useOverlayStack(),
  owner = {};
let disposed = false;
const props = withDefaults(
  defineProps<{
    side?: 'left' | 'right';
    open?: boolean;
    persistent?: boolean;
    hideHeader?: boolean;
    ariaLabel?: string;
    closeLabel?: string;
    closeOnEscape?: boolean;
    restoreFocus?: boolean;
    collapsed?: boolean | undefined;
    initialCollapsed?: boolean;
  }>(),
  {
    side: 'left',
    open: false,
    persistent: false,
    hideHeader: false,
    ariaLabel: 'Navigation menu',
    closeLabel: 'Close navigation menu',
    closeOnEscape: true,
    restoreFocus: true,
    collapsed: undefined,
    initialCollapsed: false,
  },
);
const dispatch = defineEmits<{
  closeRequested: [NeuCloseRequest];
  opened: [];
  closed: [];
  collapsedChange: [boolean];
}>();
let previousActiveElement: HTMLElement | null = null;
let pendingFocusTimer: ReturnType<typeof setTimeout> | null = null;
let collapseControlMode: 'controlled' | 'uncontrolled' | null = null;
let collapseModeWarningEmitted = false;
let uncontrolledCollapsed = false;
const uncontrolledCollapsedRevision = shallowRef(0);
const effectiveCollapsed = computed(() => {
  uncontrolledCollapsedRevision.value;
  return ensureCollapseControlMode() === 'controlled'
    ? (props.collapsed ?? false)
    : uncontrolledCollapsed;
});
const overlayActive = computed(() => !props.persistent && props.open);
const isOpen = computed(() => props.persistent || props.open);
function toggleCollapsed(): void {
  const proposal = !effectiveCollapsed.value;
  if (ensureCollapseControlMode() === 'uncontrolled') {
    uncontrolledCollapsed = proposal;
    uncontrolledCollapsedRevision.value++;
  }
  dispatch('collapsedChange', proposal);
}
function ensureCollapseControlMode(): 'controlled' | 'uncontrolled' {
  const requested = props.collapsed === undefined ? 'uncontrolled' : 'controlled';
  if (collapseControlMode === null) {
    collapseControlMode = requested;
    if (requested === 'uncontrolled') uncontrolledCollapsed = props.initialCollapsed;
  } else if (collapseControlMode !== requested && !collapseModeWarningEmitted) {
    collapseModeWarningEmitted = true;
    if (import.meta.env.DEV)
      console.warn('NeuSidebar cannot switch between controlled and uncontrolled collapse.');
  }
  return collapseControlMode;
}
function focusFirstElement(): void {
  scheduleFocus(() => {
    if (aside.value) focusTrapFor(aside.value)?.focusFirst();
  });
}
function scheduleFocus(callback: () => void): void {
  cancelPendingFocus();
  pendingFocusTimer = setTimeout(() => {
    pendingFocusTimer = null;
    if (!disposed) callback();
  }, 0);
}
function cancelPendingFocus(): void {
  if (pendingFocusTimer === null) return;
  clearTimeout(pendingFocusTimer);
  pendingFocusTimer = null;
}
function isValidFocusTarget(target: HTMLElement): boolean {
  return (
    target.isConnected && target.ownerDocument === document && document.documentElement.contains(target)
  );
}
function requestClose(reason: 'escape' | 'outside' | 'action', originalEvent: Event): void {
  if (disposed || !overlayActive.value || !stack.isTop(owner)) return;
  dispatch('closeRequested', { reason, originalEvent });
}
function onKeyDown(event: KeyboardEvent): void {
  if (!isOpen.value || props.persistent) {
    return;
  }

  if (event.key === 'Escape' && props.closeOnEscape && stack.isTop(owner)) {
    event.preventDefault();
    event.stopPropagation();
    requestClose('escape', event);
    return;
  }
}
defineExpose({ effectiveCollapsed, overlayActive, isOpen, toggleCollapsed, onKeyDown });
const active = overlayActive;
watch(
  active,
  (value, _, cleanup) => {
    if (value) cleanup(stack.activate(owner, 0));
  },
  { immediate: true },
);
watch(
  active,
  (value) => {
    if (value) dispatch('opened');
    else dispatch('closed');
  },
  { flush: 'post' },
);
onMounted(() => document.addEventListener('keydown', keydown));
onBeforeUnmount(() => {
  disposed = true;
  document.removeEventListener('keydown', keydown);
});

const aside = ref<HTMLElement>();
const keydown = onKeyDown;
onMounted(() =>
  watch(
    [active, () => props.persistent, () => props.restoreFocus],
    ([isOpenNow, isPersistent, shouldRestoreFocus]) => {
      cancelPendingFocus();

      if (isPersistent) {
        previousActiveElement = null;
        return;
      }

      if (isOpenNow) {
        // Preserve the original trigger when a close is immediately superseded by a reopen.
        previousActiveElement ??= document.activeElement as HTMLElement;

        // Move focus to first focusable element inside the sidebar
        focusFirstElement();
      } else if (shouldRestoreFocus && previousActiveElement) {
        // Restore focus to the element that had it before opening
        const target = previousActiveElement;
        scheduleFocus(() => {
          previousActiveElement = null;
          if (isValidFocusTarget(target)) target.focus();
        });
      } else {
        previousActiveElement = null;
      }
    },
    { immediate: true },
  ),
);
onBeforeUnmount(() => {
  cancelPendingFocus();
  previousActiveElement = null;
});
</script>
<template>
  <neu-sidebar
    ><div
      v-if="!persistent"
      class="neu-sidebar__overlay"
      :class="{ 'neu-sidebar__overlay--visible': isOpen }"
      @click="requestClose('outside', $event)"
      aria-hidden="true" />
    <aside
      ref="aside"
      class="neu-sidebar"
      tabindex="-1"
      v-neu-focus-trap="overlayActive"
      :class="{
        'neu-sidebar--open': isOpen,
        'neu-sidebar--persistent': persistent,
        'neu-sidebar--collapsed': effectiveCollapsed,
        'neu-sidebar--right': side === 'right',
      }"
      :role="persistent ? 'navigation' : 'dialog'"
      :aria-modal="persistent ? undefined : 'true'"
      :aria-label="ariaLabel"
      :aria-hidden="!isOpen && !persistent"
      :inert="!isOpen && !persistent"
    >
      <div v-if="!hideHeader" class="neu-sidebar__header"
        ><div class="neu-sidebar__title"><slot name="header" /></div>
        <button
          v-if="!persistent"
          class="neu-sidebar__close"
          type="button"
          :aria-label="closeLabel"
          @click="requestClose('action', $event)"
          ><IconOutlet
            :icon="iconX"
            :fallback-path="iconFallbackPath(iconX)"
            size="18px"
            v-bind="{ '^size': '18px' }"
            aria-hidden="true" /></button
      ></div>
      <div class="neu-sidebar__content"><slot /></div
      ><div class="neu-sidebar__footer"><slot name="footer" /></div></aside
  ></neu-sidebar>
</template>
<style lang="scss" src="./neu-sidebar.component.scss"></style>
