<script setup lang="ts">
import NeuCheckbox from '../../../checkbox/CheckboxControl.vue';
import { provide, onBeforeUnmount } from 'vue';
import { CHECKBOX_ID } from '../../../internal/id';
const props = defineProps<{
  controlId: string;
  release: () => void;
  checked: boolean;
  indeterminate: boolean;
  disabled: boolean;
  ariaLabel: string;
  header?: boolean;
}>();
const emit = defineEmits<{ activate: [MouseEvent] }>();
provide(CHECKBOX_ID, props.controlId);
onBeforeUnmount(() => props.release());
let click: MouseEvent | undefined;
function propose() {
  if (!click || props.disabled) return;
  const target = click.target;
  emit('activate', click);
  if (target instanceof HTMLInputElement) {
    target.checked = props.checked;
    target.indeterminate = props.indeterminate;
  }
}
</script>
<template>
  <neu-tree-table-checkbox
    :data-selection-toggle-all="header ? '' : undefined"
    :data-selection-indicator="header ? undefined : ''"
    @click.stop="click = $event"
    ><NeuCheckbox
      :checked="checked"
      :disabled="disabled"
      :indeterminate="indeterminate"
      :aria-label="ariaLabel"
      :tab-index="-1"
      @update:checked="propose"
  /></neu-tree-table-checkbox>
</template>
<style scoped src="./tree-table-checkbox.css"></style>
