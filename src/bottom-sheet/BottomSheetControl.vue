<script setup lang="ts">
import { shallowRef, ref, watch, computed, onMounted, onBeforeUnmount } from 'vue';
import { useOverlayStack } from '../internal/overlay-stack';
import RetainedSection from '../internal/RetainedSection.vue';
import IconOutlet from '../internal/IconOutlet.vue';
import { neuIconX as iconX } from '../internal/neu-semantic-icons';
import { neuStructuralIconPath as iconFallbackPath } from '../internal/neu-icon-fallbacks';
import type { NeuCloseReason, NeuCloseRequest } from '../foundation/overlay-dismiss';
const stack = useOverlayStack(),
  owner = {};
let disposed = false;
const props = withDefaults(
  defineProps<{
    open?: boolean;
    title?: string;
    ariaLabel?: string;
    closeLabel?: string;
    backdrop?: boolean;
    disableClose?: boolean;
    size?: NeuBottomSheetSize;
    initialFocus?: string;
  }>(),
  {
    open: false,
    title: '',
    ariaLabel: '',
    closeLabel: 'Close',
    backdrop: true,
    disableClose: false,
    size: 'md',
    initialFocus: 'first',
  },
);
const dispatch = defineEmits<{ closeRequested: [NeuCloseRequest]; opened: []; closed: [] }>();
function requestClose(reason: NeuCloseReason = 'programmatic-command', originalEvent?: Event): void {
  if (props.disableClose || disposed || !props.open || !stack.isTop(owner)) return;
  dispatch('closeRequested', { reason, ...(originalEvent ? { originalEvent } : {}) });
}
function onDocumentEscape(event: Event): void {
  if (event.defaultPrevented || !props.open || !stack.isTop(owner)) return;
  event.preventDefault();
  event.stopPropagation();
  requestClose('escape', event);
}
defineExpose({ requestClose, onDocumentEscape });
const active = computed(() => props.open);
watch(
  active,
  (value, _, cleanup) => {
    if (value) cleanup(stack.activate(owner, 1));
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

import NeuButton from '../button/ButtonControl.vue';
type NeuBottomSheetSize = 'sm' | 'md' | 'lg' | 'full';
function keydown(event: KeyboardEvent) {
  if (event.key === 'Escape') onDocumentEscape(event);
}
function escape(event: KeyboardEvent) {
  requestClose('escape', event);
}
</script>
<template>
  <neu-bottom-sheet class="neu-bottom-sheet-host" :class="{ 'neu-bottom-sheet-host--open': active }">
    <Transition name="neu-sheet-fade">
      <div
        v-if="active && backdrop"
        class="neu-bottom-sheet__backdrop"
        aria-hidden="true"
        @click="requestClose('outside', $event)" />
    </Transition>
    <Transition
      name="neu-sheet-slide"
      @before-enter="(el) => el.removeAttribute('inert')"
      @before-leave="(el) => el.setAttribute('inert', '')">
      <KeepAlive
        ><RetainedSection
          v-if="active"
          class="neu-bottom-sheet"
          :initial="initialFocus"
          :escape="escape"
          :class="{ 'neu-bottom-sheet--full': size === 'full' }"
          role="dialog"
          aria-modal="true"
          :aria-label="ariaLabel || title || 'Bottom sheet'"
        >
          <div class="neu-bottom-sheet__handle" aria-hidden="true" />
          <header v-if="title" class="neu-bottom-sheet__header"
            ><h2>{{ title }}</h2>
            <NeuButton
              class="neu-bottom-sheet__close"
              type="button"
              tone="neutral"
              variant="ghost"
              size="sm"
              v-bind="{ '^tone': 'neutral', '^variant': 'ghost', '^size': 'sm' }"
              :icon-only="true"
              :aria-label="closeLabel"
              :disabled="disableClose"
              @click="requestClose('action', $event)"
              ><IconOutlet
                :icon="iconX"
                :fallback-path="iconFallbackPath(iconX)"
                size="1em"
                v-bind="{ '^size': '1em' }" /></NeuButton
          ></header>
          <div class="neu-bottom-sheet__body"><slot /></div></RetainedSection></KeepAlive>
    </Transition></neu-bottom-sheet>
</template>
