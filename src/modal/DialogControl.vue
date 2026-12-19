<script setup lang="ts">
import { shallowRef, computed, ref, watch, inject, onMounted, onBeforeUnmount, nextTick } from 'vue';
import { useOverlayStack } from '../internal/overlay-stack';
import { vNeuFocusTrap, focusTrapFor } from '../focus-trap/directives';
import IconOutlet from '../internal/IconOutlet.vue';
import RetainedBody from '../internal/RetainedBody.vue';
import { neuIconX as iconX } from '../internal/neu-semantic-icons';
import { neuCloseIconPath as closeIconPath } from '../internal/neu-icon-fallbacks';
import { NEURAL_LOCALE } from '../foundation/locale';
import {
  NEU_OVERLAY_DISMISS_GUARD,
  allowsNeuOverlayDismissal,
  type NeuCloseRequest,
} from '../foundation/overlay-dismiss';
import { useNeuId } from '../internal/id';
import type { NeuDialogLayout, NeuDialogSize } from './types';
import dialogStyles from './neu-modal.component.scss?inline';
import { useComponentStyles } from '../internal/component-styles';
useComponentStyles('dialog', dialogStyles);
const spanish = /^es(?:-|$)/i.test(inject(NEURAL_LOCALE, 'en'));
const dismissGuard = inject(NEU_OVERLAY_DISMISS_GUARD, null);
const _uid = useNeuId('dialog-');
const overlayStack = useOverlayStack();
const panelRef = ref<HTMLElement>();
interface DialogOwner {
  panelRef: () => HTMLElement | undefined;
  focusInitialElement: () => void;
}
const owner = { panelRef: () => panelRef.value, focusInitialElement, onNeuOverlayDeactivated };
let disposed = false;

const props = withDefaults(
  defineProps<{
    open?: boolean;
    title?: string;
    size?: NeuDialogSize;
    layout?: NeuDialogLayout;
    disableClose?: boolean;
    responsive?: boolean;
    restoreFocus?: boolean;
    draggable?: boolean;
    resizable?: boolean;
    maximizable?: boolean;
    maximized?: boolean | undefined;
    maximizeLabel?: string;
    restoreLabel?: string;
    resizeLabel?: string;
    closeLabel?: string;
  }>(),
  {
    open: false,
    title: '',
    size: 'md',
    layout: 'auto',
    disableClose: false,
    responsive: true,
    restoreFocus: true,
    draggable: false,
    resizable: false,
    maximizable: false,
    maximized: undefined,
    maximizeLabel: 'Maximize dialog',
    restoreLabel: 'Restore dialog',
    resizeLabel: 'Resize dialog',
  },
);
const dispatch = defineEmits<{
  closeRequested: [NeuCloseRequest];
  opened: [];
  closed: [];
  maximizedChange: [boolean];
}>();
interface NeuDialogPointerInteraction {
  readonly kind: 'drag' | 'resize';
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly rect: DOMRect;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly direction: 'ltr' | 'rtl';
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), Math.max(minimum, maximum));
}

const closeLabel = computed(() => props.closeLabel ?? (spanish ? 'Cerrar diálogo' : 'Close dialog'));
const isTopOverlay = computed(() => overlayStack.isTop(owner));
let previousActiveElement: HTMLElement | null = null;
let activationOrigin: HTMLElement | null = null;
let deactivateOverlay: (() => void) | null = null;
let lowerOverlayOwner: DialogOwner | null = null;
let focusEpoch = 0;
let offsetX = 0;
let offsetY = 0;
let interaction: NeuDialogPointerInteraction | null = null;
let requestEpoch = 0;
const internalMaximized = shallowRef(false);
const effectiveMaximized = computed(
  () => props.maximizable && (props.maximized ?? internalMaximized.value),
);
function close(): void {
  if (disposed) return;
  requestEpoch += 1;
  dispatch('closeRequested', { reason: 'programmatic-command' });
}
function captureActivationOrigin(event: Event): void {
  if (props.open || disposed || !(event.target instanceof Element)) return;
  const target = event.target.closest<HTMLElement>(
    'button, a[href], input:not([type="hidden"]), select, textarea, [tabindex]',
  );

  activationOrigin = isValidFocusTarget(target) ? target : null;
  // Some browsers activate a button without focusing it. Keep the actual
  // click origin only until that interaction's Angular render has applied.
  nextTick(() => {
    activationOrigin = null;
  });
}
function requestClose(reason: 'escape' | 'backdrop' | 'action', event: Event): void {
  if (props.disableClose || disposed) return;
  if (!overlayStack.isTop(owner)) return;
  const closeRequestEpoch = requestEpoch;
  if (
    reason !== 'action' &&
    !allowsNeuOverlayDismissal(dismissGuard, {
      source: 'dialog',
      reason,
      originalEvent: event,
    })
  )
    return;
  if (disposed || !props.open || closeRequestEpoch !== requestEpoch) return;
  requestEpoch += 1;
  dispatch('closeRequested', {
    reason: reason === 'backdrop' ? 'outside' : reason,
    originalEvent: event,
  });
}
function onPanelKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || !overlayStack.isTop(owner)) return;
  event.preventDefault();
  event.stopPropagation();
  requestClose('escape', event);
}
function toggleMaximize(): void {
  if (!props.maximizable || disposed) return;
  cancelInteraction();
  const next = !effectiveMaximized.value;
  if (props.maximized === undefined) internalMaximized.value = next;
  dispatch('maximizedChange', next);
}
function onDragStart(event: PointerEvent): void {
  if (
    !props.draggable ||
    effectiveMaximized.value ||
    narrowResponsiveViewport() ||
    event.button !== 0 ||
    (event.target as Element).closest('button, a, input, select, textarea, [role="button"]')
  )
    return;
  beginInteraction('drag', event);
}
function onResizeStart(event: PointerEvent): void {
  if (!props.resizable || effectiveMaximized.value || narrowResponsiveViewport() || event.button !== 0)
    return;
  event.stopPropagation();
  beginInteraction('resize', event);
}
function onPointerMove(event: PointerEvent): void {
  const state = interaction;
  const panel = panelRef.value;
  if (!state || !panel || state.pointerId !== event.pointerId) return;
  event.preventDefault();
  const viewport = viewportSize();
  const margin = 8;
  const dx = event.clientX - state.startX;
  const dy = event.clientY - state.startY;
  if (state.kind === 'drag') {
    const left = clamp(
      state.rect.left + dx,
      margin,
      Math.max(margin, viewport.width - state.rect.width - margin),
    );
    const top = clamp(
      state.rect.top + dy,
      margin,
      Math.max(margin, viewport.height - state.rect.height - margin),
    );
    offsetX = state.offsetX + left - state.rect.left;
    offsetY = state.offsetY + top - state.rect.top;
    applyTransform(panel);
    return;
  }

  const rtl = state.direction === 'rtl';
  const maxWidth = rtl ? state.rect.right - margin : viewport.width - state.rect.left - margin;
  const maxHeight = viewport.height - state.rect.top - margin;
  const width = clamp(state.rect.width + (rtl ? -dx : dx), Math.min(320, maxWidth), maxWidth);
  const height = clamp(state.rect.height + dy, Math.min(180, maxHeight), maxHeight);
  applySize(panel, state, width, height);
}
function onPointerEnd(event: PointerEvent): void {
  if (interaction?.pointerId !== event.pointerId) return;
  releasePointer(event.pointerId);
  interaction = null;
}
function onResizeKeydown(event: KeyboardEvent): void {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
  event.preventDefault();
  const panel = panelRef.value;
  if (!panel) return;
  const rect = panel.getBoundingClientRect();
  const step = event.shiftKey ? 32 : 8;
  const widthDelta = event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0;
  const heightDelta = event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0;
  const viewport = viewportSize();
  const direction = document.defaultView?.getComputedStyle(panel).direction === 'rtl' ? 'rtl' : 'ltr';
  const state: NeuDialogPointerInteraction = {
    kind: 'resize',
    pointerId: -1,
    startX: 0,
    startY: 0,
    rect,
    offsetX: offsetX,
    offsetY: offsetY,
    direction,
  };
  const maxWidth = direction === 'rtl' ? rect.right - 8 : viewport.width - rect.left - 8;
  const maxHeight = viewport.height - rect.top - 8;
  applySize(
    panel,
    state,
    clamp(rect.width + widthDelta, Math.min(320, maxWidth), maxWidth),
    clamp(rect.height + heightDelta, Math.min(180, maxHeight), maxHeight),
  );
}
function beginInteraction(kind: 'drag' | 'resize', event: PointerEvent): void {
  const panel = panelRef.value;
  if (!panel) return;
  event.preventDefault();
  panel.setPointerCapture?.(event.pointerId);
  interaction = {
    kind,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    rect: panel.getBoundingClientRect(),
    offsetX: offsetX,
    offsetY: offsetY,
    direction: document.defaultView?.getComputedStyle(panel).direction === 'rtl' ? 'rtl' : 'ltr',
  };
}
function applySize(
  panel: HTMLElement,
  state: NeuDialogPointerInteraction,
  width: number,
  height: number,
): void {
  const widthDelta = width - state.rect.width;
  const heightDelta = height - state.rect.height;
  offsetX = state.offsetX + (state.direction === 'rtl' ? -widthDelta / 2 : widthDelta / 2);
  offsetY = state.offsetY + heightDelta / 2;
  panel.style.width = `${Math.round(width)}px`;
  panel.style.height = `${Math.round(height)}px`;
  applyTransform(panel);
}
function applyTransform(panel: HTMLElement): void {
  panel.style.transform = `translate3d(${Math.round(offsetX)}px, ${Math.round(offsetY)}px, 0)`;
}
function viewportSize(): { width: number; height: number } {
  const view = document.defaultView;
  return {
    width: Math.max(0, view?.innerWidth ?? document.documentElement.clientWidth),
    height: Math.max(0, view?.innerHeight ?? document.documentElement.clientHeight),
  };
}
function narrowResponsiveViewport(): boolean {
  return props.responsive && viewportSize().width <= 480;
}
function cancelInteraction(): void {
  if (interaction) releasePointer(interaction.pointerId);
  interaction = null;
}
function releasePointer(pointerId: number): void {
  const panel = panelRef.value;
  if (pointerId >= 0 && panel?.hasPointerCapture?.(pointerId)) {
    panel.releasePointerCapture(pointerId);
  }
}
function resetGeometry(): void {
  offsetX = 0;
  offsetY = 0;
  const panel = panelRef.value;
  if (!panel) return;
  panel.style.removeProperty('width');
  panel.style.removeProperty('height');
  panel.style.removeProperty('transform');
  if (!panel.style.length) panel.removeAttribute('style');
}
function focusInitialElement(): void {
  const panel = panelRef.value;
  if (!panel) return;

  if (!focusTrapFor(panel)?.focusFirst()) {
    panel.focus();
  }
}
function restorePreviousFocus(epoch: number): void {
  const target = previousActiveElement;
  const lowerOwner = lowerOverlayOwner;
  lowerOverlayOwner = null;
  if (!props.restoreFocus || !target?.focus) {
    previousActiveElement = null;
    return;
  }

  queueMicrotask(() => {
    if (epoch === focusEpoch && !props.open && !disposed) {
      restoreFocusTarget(target, lowerOwner);
      if (previousActiveElement === target) previousActiveElement = null;
    }
  });
}
function isValidFocusTarget(target: HTMLElement | null): target is HTMLElement {
  if (
    !target?.isConnected ||
    target.ownerDocument !== document ||
    target.matches(':disabled, [aria-disabled="true"]')
  )
    return false;

  for (let element: HTMLElement | null = target; element; element = element.parentElement) {
    if (
      element.hidden ||
      element.hasAttribute('inert') ||
      element.getAttribute('aria-hidden') === 'true'
    )
      return false;
    const style = document.defaultView?.getComputedStyle(element);
    if (style?.display === 'none' || style?.visibility === 'hidden' || style?.visibility === 'collapse')
      return false;
  }
  return true;
}
function onNeuOverlayDeactivated(nextOwner: object | undefined): void {
  lowerOverlayOwner =
    props.restoreFocus && nextOwner && 'focusInitialElement' in nextOwner
      ? (nextOwner as DialogOwner)
      : null;
}
function restoreFocusTarget(
  target: HTMLElement | null,
  lowerOwner: DialogOwner | null = lowerOverlayOwner,
): void {
  if (lowerOwner) {
    if (!overlayStack.isTop(lowerOwner)) return;
    const lowerPanel = lowerOwner.panelRef();
    if (!target || !lowerPanel?.contains(target) || !isValidFocusTarget(target)) {
      lowerOwner.focusInitialElement();
      return;
    }
  }
  if (isValidFocusTarget(target)) target.focus({ preventScroll: true });
}
watch(
  () => props.open,
  (open, wasOpen) => {
    const epoch = ++focusEpoch;
    if (open) {
      lowerOverlayOwner = null;
      deactivateOverlay = overlayStack.activate(owner);
      previousActiveElement ??=
        activationOrigin ?? (globalThis.document?.activeElement as HTMLElement | null);
      nextTick(() => {
        if (epoch === focusEpoch && props.open && !disposed && overlayStack.isTop(owner))
          focusInitialElement();
      });
    } else {
      if (!overlayStack.isTop(owner)) previousActiveElement = null;
      deactivateOverlay?.();
      deactivateOverlay = null;
      cancelInteraction();
      resetGeometry();
      restorePreviousFocus(epoch);
    }
  },
  { immediate: true },
);
watch(
  () => props.open,
  (open) => {
    if (open) dispatch('opened');
    else dispatch('closed');
  },
  { flush: 'post' },
);
const visualViewport = ref('');
watch(
  () => props.open,
  (visible, _, cleanup) => {
    visualViewport.value = '';
    const viewport = globalThis.window?.visualViewport;
    if (!visible || !viewport) return;
    const update = () => {
      const { width, height, offsetTop, offsetLeft } = viewport;
      visualViewport.value =
        [width, height, offsetTop, offsetLeft].every(Number.isFinite) && width > 0 && height > 0
          ? 'inset:' +
            Math.max(0, offsetTop) +
            'px auto auto ' +
            Math.max(0, offsetLeft) +
            'px;width:' +
            width +
            'px;height:' +
            height +
            'px'
          : '';
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    cleanup(() => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    });
  },
  { immediate: true },
);
onMounted(() => document.addEventListener('click', captureActivationOrigin));
onBeforeUnmount(() => {
  disposed = true;
  document.removeEventListener('click', captureActivationOrigin);
  const wasTop = overlayStack.isTop(owner);
  deactivateOverlay?.();
  activationOrigin = null;
  cancelInteraction();
  focusEpoch++;
  const target = previousActiveElement;
  previousActiveElement = null;
  if (props.restoreFocus && wasTop) restoreFocusTarget(target);
  lowerOverlayOwner = null;
});

defineExpose({
  effectiveMaximized,
  close,
  requestClose,
  onPanelKeydown,
  toggleMaximize,
  onDragStart,
  onResizeStart,
  onPointerMove,
  onPointerEnd,
  onResizeKeydown,
});
</script>
<template>
  <neu-dialog
    :aria-hidden="!open"
    :class="[
      'neu-dialog--layout-' + layout,
      {
        'neu-dialog--open': open,
        'neu-dialog--responsive': responsive,
        'neu-dialog--draggable': draggable,
        'neu-dialog--resizable': resizable,
        'neu-dialog--maximized': effectiveMaximized,
      },
    ]"
    ><div
      v-if="open"
      class="neu-dialog__backdrop"
      aria-hidden="true"
      @click="requestClose('backdrop', $event)" /><KeepAlive
      ><RetainedBody v-if="open" class="neu-dialog__visual-viewport" :style="visualViewport"
        ><div class="neu-dialog__viewport"
          ><div
            role="dialog"
            tabindex="-1"
            :id="'neu-dialog-' + _uid"
            :aria-labelledby="'neu-dialog-title-' + _uid"
            :aria-modal="true"
            @keydown="onPanelKeydown($event)"
            @pointermove="onPointerMove($event)"
            @pointerup="onPointerEnd($event)"
            @pointercancel="onPointerEnd($event)"
            ref="panelRef"
            v-neu-focus-trap="isTopOverlay"
            class="neu-dialog__panel"
            :class="[
              'neu-dialog__panel--' + size,
              'neu-dialog__panel--layout-' + layout,
              {
                'neu-dialog__panel--responsive': responsive,
                'neu-dialog__panel--maximized': effectiveMaximized,
              },
            ]"
            ><div class="neu-dialog__header" @pointerdown="onDragStart($event)"
              ><h2 class="neu-dialog__title" :id="'neu-dialog-title-' + _uid">{{ title }}</h2
              ><div class="neu-dialog__actions"
                ><template v-if="maximizable"
                  ><button
                    class="neu-dialog__action neu-dialog__maximize"
                    type="button"
                    :aria-label="effectiveMaximized ? restoreLabel : maximizeLabel"
                    :aria-pressed="effectiveMaximized"
                    @click="toggleMaximize()"
                    ><span class="neu-dialog__maximize-icon" aria-hidden="true"
                      ><svg viewBox="0 0 24 24" fill="none">
                        <template v-if="effectiveMaximized">
                          <path d="m14 10 7-7m0 0v6m0-6h-6M10 14l-7 7m0 0v-6m0 6h6" />
                        </template>
                        <template v-else>
                          <path
                            d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3"
                          />
                        </template></svg></span></button></template
                ><template v-if="!disableClose"
                  ><button
                    class="neu-dialog__action neu-dialog__close"
                    type="button"
                    :aria-label="closeLabel"
                    @click="requestClose('action', $event)"
                    ><IconOutlet
                      size="1.125rem"
                      :icon="iconX"
                      :fallbackPath="closeIconPath"
                      v-bind="{ '^size': '1.125rem' }" /></button></template></div></div
            ><div class="neu-dialog__body"
              ><div class="neu-dialog__content"><slot /></div></div
            ><slot name="footer" /><template v-if="resizable && !effectiveMaximized"
              ><button
                class="neu-dialog__resize-handle"
                type="button"
                :aria-label="resizeLabel"
                @pointerdown="onResizeStart($event)"
                @keydown="onResizeKeydown($event)" /></template></div></div></RetainedBody></KeepAlive
  ></neu-dialog>
</template>
