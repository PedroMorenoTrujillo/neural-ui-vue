<script setup lang="ts">
const props = defineProps<{ origin?: HTMLElement }>();
const parent = props.origin?.closest('.cdk-overlay-container');
</script>
<template>
  <Teleport v-if="parent" :to="parent"><slot /></Teleport>
  <Teleport v-else to="body"
    ><div class="cdk-overlay-container"><slot /></div
  ></Teleport>
</template>
