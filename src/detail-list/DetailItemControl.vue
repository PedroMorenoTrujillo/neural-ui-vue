<script setup lang="ts">
const props = defineProps<{ label: string }>();
</script>
<template>
  <div neu-detail-item=""
    ><dt>{{ label }}</dt
    ><dd><slot /></dd
  ></div>
</template>
<style scoped src="./detail-item.css"></style>
