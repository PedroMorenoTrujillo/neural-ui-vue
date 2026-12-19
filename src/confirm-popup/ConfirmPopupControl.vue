<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { vNeuModalFocus } from '../focus-trap/directives';
import { useNeuId } from '../internal/id';
import NeuButton from '../button/ButtonControl.vue';
import { popupContext } from './service';
const { service, registry } = popupContext();
const hostId = registry.register();
const panelRef = ref<HTMLElement>();
const titleId = useNeuId('neu-confirm-popup-title-'),
  messageId = useNeuId('neu-confirm-popup-message-');
const props = withDefaults(
  defineProps<{
    open?: boolean;
    title?: string;
    message?: string;
    acceptLabel?: string;
    rejectLabel?: string;
  }>(),
  { open: false, title: '', message: '', acceptLabel: 'Confirm', rejectLabel: 'Cancel' },
);
const dispatch = defineEmits<{ accepted: []; rejected: [] }>();
const serviceSession = computed(() => (registry.active.value === hostId ? service.state.value : null));
function fitToViewport(): void {
  const panel = panelRef.value;
  const viewport = panel?.ownerDocument.defaultView;
  if (!panel || !viewport) return;
  // Measure from the anchor again so resizing never accumulates offsets.
  panel.style.transform = '';
  const bounds = panel.getBoundingClientRect();
  const x = Math.max(16 - bounds.left, Math.min(0, viewport.innerWidth - 16 - bounds.right));
  const y = Math.max(16 - bounds.top, Math.min(0, viewport.innerHeight - 16 - bounds.bottom));
  panel.style.transform = `translate(${x}px, ${y}px)`;
}
function onDocumentPointerDown(event: PointerEvent): void {
  const panel = panelRef.value;
  if (panel && event.target && !panel.contains(event.target as Node)) reject();
}
function currentTitle(): string {
  return serviceSession.value?.title ?? props.title;
}
function currentMessage(): string {
  return serviceSession.value?.message ?? props.message;
}
function currentAcceptLabel(): string {
  return serviceSession.value?.acceptLabel ?? props.acceptLabel;
}
function currentRejectLabel(): string {
  return serviceSession.value?.rejectLabel ?? props.rejectLabel;
}
function accept(): void {
  dispatch('accepted');
  if (serviceSession.value) service.close(true);
}
function reject(): void {
  dispatch('rejected');
  if (serviceSession.value) service.close(false);
}
watch([panelRef, serviceSession, () => props.title, () => props.message], fitToViewport, {
  flush: 'post',
});
onMounted(() => {
  window.addEventListener('resize', fitToViewport);
  document.addEventListener('pointerdown', onDocumentPointerDown);
});
onBeforeUnmount(() => {
  window.removeEventListener('resize', fitToViewport);
  document.removeEventListener('pointerdown', onDocumentPointerDown);
  if (registry.unregister(hostId) && service.state.value) service.close(false);
});
defineExpose({ currentTitle, currentMessage, currentAcceptLabel, currentRejectLabel, accept, reject });
</script>
<template>
  <neu-confirm-popup class="neu-confirm-popup-host"
    ><template v-if="open || serviceSession"
      ><div
        class="neu-confirm-popup"
        role="alertdialog"
        aria-modal="false"
        neumodalfocus=""
        ref="panelRef"
        v-neu-modal-focus="{ initial: '.neu-confirm-popup__reject', escape: reject }"
        :aria-labelledby="currentTitle() ? titleId : undefined"
        :aria-describedby="messageId"
        ><template v-if="currentTitle()"
          ><h3 :id="titleId">{{ currentTitle() }}</h3></template
        ><p :id="messageId">{{ currentMessage() }}</p
        ><div class="neu-confirm-popup__actions"
          ><NeuButton
            type="button"
            class="neu-confirm-popup__reject"
            tone="neutral"
            variant="solid"
            size="sm"
            @click="reject()"
            v-bind="{ '^tone': 'neutral', '^size': 'sm', '^variant': 'solid' }"
            >{{ ' ' }}{{ currentRejectLabel() }}{{ ' ' }}</NeuButton
          ><NeuButton
            type="button"
            class="neu-confirm-popup__accept"
            tone="brand"
            variant="solid"
            size="sm"
            @click="accept()"
            v-bind="{ '^tone': 'brand', '^size': 'sm', '^variant': 'solid' }"
            >{{ ' ' }}{{ currentAcceptLabel() }}{{ ' ' }}</NeuButton
          ></div
        ></div
      ></template
    ></neu-confirm-popup
  >
</template>
