<script setup lang="ts">
import { inject } from 'vue';
import { useNeuToast } from './service';
import type { NeuToastTone } from './neu-toast.types';
import { NEURAL_LOCALE } from '../foundation/locale';
import IconOutlet from '../internal/IconOutlet.vue';
import NeuButton from '../button/ButtonControl.vue';
import { neuStructuralIconPath, neuSemanticIconText } from '../internal/neu-icon-fallbacks';
import {
  neuIconCircleCheck,
  neuIconCircleX,
  neuIconInfo,
  neuIconWarning,
  neuIconX,
} from '../internal/neu-semantic-icons';
const icons = {
  neutral: neuIconInfo,
  success: neuIconCircleCheck,
  danger: neuIconCircleX,
  warning: neuIconWarning,
  info: neuIconInfo,
};
const getIcon = (tone: NeuToastTone) => icons[tone];
const urgent = (tone: NeuToastTone) => tone === 'danger' || tone === 'warning';
const role = (tone: NeuToastTone) => (urgent(tone) ? 'alert' : 'status');
const closeLabel = inject(NEURAL_LOCALE, 'en').toLowerCase().startsWith('es') ? 'Cerrar' : 'Close';
const toastService = useNeuToast();
const { toasts, position } = toastService;
const origins = new WeakMap<HTMLElement, HTMLElement>();
function enter(id: string, event: FocusEvent) {
  toastService.pause(id);
  const root = event.currentTarget as HTMLElement;
  const origin = event.relatedTarget;
  if (origin instanceof HTMLElement && !root.contains(origin)) origins.set(root, origin);
}
function leave(id: string, event: FocusEvent) {
  const next = event.relatedTarget;
  if (!(next instanceof Node) || !(event.currentTarget as HTMLElement).contains(next))
    toastService.resume(id);
}
function dismiss(id: string, event: MouseEvent, action = false) {
  const root = (event.currentTarget as HTMLElement).closest<HTMLElement>('.neu-toast')!;
  if (action) toastService.activateAction(id);
  else toastService.dismiss(id);
  const origin = origins.get(root);
  if (origin?.isConnected && root.contains(root.ownerDocument.activeElement))
    origin.focus({ preventScroll: true });
}
defineExpose({ getIcon, toastService });
</script>
<template>
  <neu-toast-container class="neu-toast-container" :class="'neu-toast-container--' + position">
    <div
      v-for="toast in toasts"
      :key="toast.id"
      class="neu-toast"
      :class="'neu-toast--' + toast.tone"
      :role="toast.action ? undefined : role(toast.tone)"
      :aria-live="toast.action ? undefined : urgent(toast.tone) ? 'assertive' : 'polite'"
      @focusin="enter(toast.id, $event)"
      @focusout="leave(toast.id, $event)"
    >
      <span class="neu-toast__icon-wrap" aria-hidden="true"
        ><IconOutlet
          :icon="getIcon(toast.tone)"
          :fallback-path="neuStructuralIconPath(getIcon(toast.tone))"
          :fallback-text="neuSemanticIconText(getIcon(toast.tone))"
          size="1rem"
          v-bind="{ '^size': '1rem' }"
      /></span>
      <div class="neu-toast__body"
        ><div :role="toast.action ? role(toast.tone) : undefined"
          ><p v-if="toast.title" class="neu-toast__title">{{ toast.title }}</p
          ><p class="neu-toast__message">{{ toast.message }}</p></div
        ><NeuButton
          v-if="toast.action"
          class="neu-toast__action"
          variant="ghost"
          size="sm"
          v-bind="{ '^size': 'sm', '^variant': 'ghost' }"
          @neu-click="dismiss(toast.id, $event, true)"
          >{{ toast.action.label }}</NeuButton
        ></div
      >
      <button
        class="neu-toast__close"
        type="button"
        :aria-label="closeLabel"
        @click="dismiss(toast.id, $event)"
        ><IconOutlet
          :icon="neuIconX"
          :fallback-path="neuStructuralIconPath(neuIconX)"
          :fallback-text="neuSemanticIconText(neuIconX)"
          size="1rem"
          v-bind="{ '^size': '1rem' }"
          aria-hidden="true"
      /></button> </div
  ></neu-toast-container>
</template>
<style lang="scss" src="./neu-toast.component.scss"></style>
