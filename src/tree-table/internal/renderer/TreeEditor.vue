<script setup lang="ts">
import { useNeuId } from '../../../internal/id';
import { vLiveValue } from '../../../internal/native-state';
defineProps<{
  editorId: string;
  label: string;
  value: unknown;
  error: string | null;
  setValue: (v: unknown) => void;
  commit: () => void;
  cancel: () => void;
}>();
const name = useNeuId('ng.form') + '.value';
</script>
<template>
  <neu-tree-table-private-editor
    ><label class="neu-tree-table2__editor-label" :for="editorId">Edit {{ label }}</label
    ><input
      :id="editorId"
      data-tree-editor
      :name="name"
      v-live-value="value == null ? '' : String(value)"
      :aria-invalid="error !== null || undefined"
      :aria-describedby="error !== null ? editorId + '-error' : undefined"
      @input="setValue(($event.target as HTMLInputElement).value)"
      @keydown.enter.prevent.stop="commit()"
      @keydown.esc.prevent.stop="cancel()"
    /><span class="neu-tree-table2__editor-actions"
      ><button type="button" @click="commit()">Save</button
      ><button type="button" @click="cancel()">Cancel</button></span
    ><span v-if="error" :id="editorId + '-error'" role="alert">{{
      error
    }}</span></neu-tree-table-private-editor
  >
</template>
