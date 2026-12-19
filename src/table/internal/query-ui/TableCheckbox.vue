<script setup lang="ts">
import NeuCheckbox from '../../../checkbox/CheckboxControl.vue';
const props = defineProps<{
  checked: boolean;
  indeterminate?: boolean;
  disabled: boolean;
  ariaLabel: string;
}>();
const emit = defineEmits<{ activate: [MouseEvent]; enter: [KeyboardEvent] }>();
let click: MouseEvent | undefined;
function propose() {
  const field = click?.target;
  if (click) emit('activate', click);
  if (field instanceof HTMLInputElement) field.checked = props.checked;
  click = undefined;
}
function capture(e: MouseEvent) {
  click = e;
}
</script>
<template>
  <neu-table-query-host
    ><neu-table-checkbox @click.stop="capture" @keydown.enter.prevent.stop="emit('enter', $event)"
      ><NeuCheckbox
        :checked="checked"
        :disabled="disabled"
        :indeterminate="indeterminate"
        :aria-label="ariaLabel"
        @update:checked="propose" /></neu-table-checkbox
  ></neu-table-query-host>
</template>
<style scoped src="./table-checkbox.css"></style>
<style scoped src="./table-query-host.css"></style>
