<script setup lang="ts">
import ConnectedPanel from '../internal/ConnectedPanel.vue';
import type { NeuPopoverPosition } from './directive';
defineProps<{
  id: string;
  dialog: boolean;
  origin: HTMLElement;
  position: NeuPopoverPosition;
  paneId: string;
  text: string;
  context: unknown;
}>();
const emit = defineEmits<{ outside: [MouseEvent]; keydown: [KeyboardEvent] }>();
</script>
<template>
  <ConnectedPanel
    :origin="origin"
    :margin="8"
    :gap="6"
    :pane-id="paneId"
    :side="position"
    :backdrop="dialog"
    backdrop-class="neu-popover-backdrop"
    @outside="emit('outside', $event)"
    @keydown="emit('keydown', $event)"
    ><neu-popover-overlay
      :id="id"
      class="neu-popover"
      :role="dialog ? 'dialog' : undefined"
      :aria-modal="dialog ? 'false' : undefined"
      ><slot v-bind="context as object"
        ><div class="neu-popover__inner">{{ text }}</div></slot
      ></neu-popover-overlay
    ></ConnectedPanel
  >
</template>
<style lang="scss" src="./neu-popover.component.scss"></style>
