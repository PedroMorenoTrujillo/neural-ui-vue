<script setup lang="ts">
import QueryControls from './QueryControls.vue';
defineOptions({ inheritAttrs: false });
</script>
<template>
  <neu-table-query-host
    ><QueryControls v-bind="$attrs"
      ><template v-if="$slots.default" #default><slot /></template></QueryControls
  ></neu-table-query-host>
</template>
<style scoped src="./table-query-host.css"></style>
