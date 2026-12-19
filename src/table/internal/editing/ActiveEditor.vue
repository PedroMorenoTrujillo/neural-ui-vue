<script lang="ts">
import type { App } from 'vue';
// The published signal form assigns a sequential name per mounted form.
const formCounts = new WeakMap<App, number>();
</script>
<script setup lang="ts">
import ButtonControl from '../../../button/ButtonControl.vue';
import InputControl from '../../../input/InputControl.vue';
import { computed, getCurrentInstance } from 'vue';
import type { NeuTableEditError, NeuTableLabels } from '../../public/neu-table.types';
import { tableMessage } from '../semantics/neu-table-labels';

const props = defineProps<{
  editorId: string;
  label: string;
  value: unknown;
  messages?: NeuTableLabels['messages'];
  errors: readonly NeuTableEditError[];
  pending: boolean;
  showActions?: boolean;
  commitOnBlur: boolean;
}>();
const emit = defineEmits<{
  commit: [];
  cancel: [reason: 'escape' | 'consumer'];
  setValue: [value: string];
}>();
const app = getCurrentInstance()!.appContext.app;
const formIndex = formCounts.get(app) ?? 0;
formCounts.set(app, formIndex + 1);

const text = computed({
  get: () => (props.value == null ? '' : String(props.value)),
  set: (value: string) => emit('setValue', value),
});
function blur(event: FocusEvent) {
  if (!props.commitOnBlur) return;
  const host = event.currentTarget as HTMLElement;
  if (event.relatedTarget instanceof Node && host.contains(event.relatedTarget)) return;
  queueMicrotask(() => {
    if (host.isConnected && !host.contains(host.ownerDocument.activeElement)) emit('commit');
  });
}
</script>
<template>
  <neu-table-active-editor @focusout="blur">
    <label class="neu-table2__editor-label" :for="editorId">{{ label }}</label>
    <InputControl
      size="sm"
      v-bind="{ '^size': 'sm' }"
      :input-id="editorId"
      :floating-label="false"
      :name="'ng.form' + formIndex + '.value'"
      v-model:value="text"
      :aria-invalid="errors.length ? true : undefined"
      :aria-describedby="errors.length ? editorId + '-errors' : undefined"
      :aria-busy="pending || undefined"
      @keydown.enter.stop.prevent="emit('commit')"
      @keydown.esc.stop.prevent="emit('cancel', 'escape')"
    />
    <span
      v-if="showActions !== false"
      class="neu-table2__editor-actions"
      data-neu-selection-stop=""
      @mousedown.prevent
    >
      <ButtonControl
        size="sm"
        v-bind="{ '^size': 'sm' }"
        :disabled="pending"
        @neu-click="emit('commit')"
        >{{ tableMessage(messages, 'save') }}</ButtonControl
      >
      <ButtonControl
        size="sm"
        variant="outline"
        v-bind="{ '^size': 'sm', '^variant': 'outline' }"
        @neu-click="emit('cancel', 'consumer')"
        >{{ tableMessage(messages, 'cancel') }}</ButtonControl
      >
    </span>
    <span v-if="pending" role="status">{{ tableMessage(messages, 'validating') }}</span>
    <span v-if="errors.length" :id="editorId + '-errors'" role="alert"
      ><template v-for="error in errors" :key="error.code + ':' + error.message">{{
        ' ' + error.message + ' '
      }}</template></span
    >
  </neu-table-active-editor>
</template>
<style scoped src="./active-editor.css"></style>
