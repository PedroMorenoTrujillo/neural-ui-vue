<script setup lang="ts">
import { ref, onActivated, onDeactivated } from 'vue';
import { useModalFocus } from '../focus-trap/directives';
const props = defineProps<{ initial: string; escape: (event: KeyboardEvent) => void }>();
const el = ref<HTMLElement>();
let release: (() => void) | undefined;
onActivated(() => {
  release = useModalFocus(el.value!, props);
});
onDeactivated(() => {
  release?.();
  release = undefined;
});
</script>
<template>
  <section ref="el" tabindex="-1" neufocustrap="" neumodalfocus=""><slot /></section>
</template>
