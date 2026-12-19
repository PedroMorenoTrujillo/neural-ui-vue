<script setup lang="ts">
import ConnectedPanel from '../internal/ConnectedPanel.vue';
defineProps<{ inline: boolean; origin?: HTMLElement; paneId: string }>();
defineEmits<{ attached: []; detached: []; outside: []; dismiss: [] }>();
</script>
<template>
  <slot v-if="inline" />
  <ConnectedPanel
    v-else-if="origin"
    :origin="origin"
    :pane-id="paneId"
    :margin="16"
    :gap="6"
    align="start"
    @attached="$emit('attached')"
    @vue:unmounted="$emit('detached')"
    @outside="$emit('outside')"
    @keydown.esc="$emit('dismiss')"
    ><slot
  /></ConnectedPanel>
</template>
