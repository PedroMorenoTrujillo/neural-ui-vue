<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    label?: string;
    disabled?: boolean;
    hidden?: boolean;
    invalid?: boolean;
    pending?: boolean;
    touched?: boolean;
    dirty?: boolean;
    required?: boolean;
    readonly?: boolean;
    name?: string;
    inputId?: string;
    errors?: readonly unknown[];
    minLength?: number;
    maxLength?: number;
    pattern?: readonly RegExp[];
    mask?: string;
    placeholder?: string;
    hint?: string;
    errorMessage?: string;
  }>(),
  { label: '', name: '', mask: '', placeholder: '', hint: '', errorMessage: '' },
);
import { ref, computed, onBeforeUnmount } from 'vue';
import { vLiveValue } from '../internal/native-state';
import { useNeuId } from '../internal/id';

const generated = useNeuId('neu-input-mask-');
const id = computed(() => props.inputId ?? generated);
const emit = defineEmits<{ touch: [] }>();
const model = defineModel<string>('value', { default: '' });
const nativeInput = ref<HTMLInputElement>();
import { type MaskEdit, compileMask, deleteFromMask, insertIntoMask, reconcileInput } from './neu-input-mask.engine';
const compositionDraft = ref<string | null>(null);
let composing = false;
let compositionBaseValue = '';
let compositionCommit: string | null = null;
let destroyed = false;
const compiledMask = computed(() => compileMask(props.mask));

const displayValue = computed(() => {
  const current = model.value;
  const normalized = typeof current === 'string' ? current : '';
  const draft = compositionDraft.value;
  return draft !== null && normalized === compositionBaseValue ? draft : normalized;
});
const hasError = computed(
  () => props.invalid || (props.errors ?? []).length > 0 || !!props.errorMessage,
);
const hasVisibleError = computed(() => hasError.value && !!props.errorMessage);
const nativePattern = computed(() => {
  const patterns = props.pattern ?? [];
  return patterns.length === 1 ? patterns[0].source : null;
});

function onBeforeInput(event: InputEvent): void {
  if (destroyed || props.disabled || props.readonly || composing) return;
  if (!event.cancelable || compiledMask.value.units.length === 0) return;
  const element = event.target as HTMLInputElement;
  const start = element.selectionStart ?? element.value.length;
  const end = element.selectionEnd ?? start;
  let edit: MaskEdit;
  if (event.inputType === 'insertText' && event.data !== null) {
    edit = insertIntoMask(compiledMask.value, model.value, event.data, start, end);
  } else if (event.inputType === 'deleteContentBackward') {
    edit = deleteFromMask(compiledMask.value, model.value, start, end, 'backward');
  } else if (event.inputType === 'deleteContentForward') {
    edit = deleteFromMask(compiledMask.value, model.value, start, end, 'forward');
  } else {
    // Autofill, undo/redo and browser-specific operations reconcile in input.
    return;
  }
  event.preventDefault();
  commitEdit(element, edit);
}

function onInput(event: Event): void {
  const element = event.target as HTMLInputElement;
  if (destroyed || props.disabled || props.readonly) return;
  if (composing) {
    compositionDraft.value = element.value;
    return;
  }
  const edit = reconcileInput(
    compiledMask.value,
    element.value,
    element.selectionStart ?? element.value.length,
  );
  if (compositionCommit === edit.value) {
    compositionCommit = null;
    element.value = edit.value;
    return;
  }
  compositionCommit = null;
  commitEdit(element, edit);
}

function onPaste(event: ClipboardEvent): void {
  if (destroyed || props.disabled || props.readonly || composing) return;
  const pasted = event.clipboardData?.getData('text');
  if (pasted === undefined) return;
  event.preventDefault();
  const element = event.target as HTMLInputElement;
  const start = element.selectionStart ?? element.value.length;
  const end = element.selectionEnd ?? start;
  commitEdit(element, insertIntoMask(compiledMask.value, model.value, pasted, start, end));
}

function onCompositionStart(): void {
  if (props.disabled || props.readonly || destroyed) return;
  composing = true;
  compositionBaseValue = displayValue.value;
  compositionDraft.value = nativeInput.value!.value;
  compositionCommit = null;
}

function onCompositionEnd(event: Event): void {
  if (!composing) return;
  composing = false;
  if (destroyed || props.disabled || props.readonly) {
    compositionDraft.value = null;
    compositionCommit = null;
    return;
  }
  const element = event.target as HTMLInputElement;
  const edit = reconcileInput(
    compiledMask.value,
    element.value,
    element.selectionStart ?? element.value.length,
  );
  const externalWriteWon = model.value !== compositionBaseValue;
  compositionDraft.value = null;
  if (externalWriteWon) {
    compositionCommit = null;
    element.value = model.value;
    return;
  }
  compositionCommit = edit.value;
  commitEdit(element, edit);
}

function onBlur(): void {
  cancelComposition();
  emit('touch');
}

function focus(options?: FocusOptions): void {
  nativeInput.value!.focus(options);
}

function reset(): void {
  cancelComposition();
}

function commitEdit(element: HTMLInputElement, edit: MaskEdit): void {
  element.value = edit.value;
  if (edit.value !== model.value) model.value = edit.value;
  restoreCaret(element, edit.caret);
}

function restoreCaret(element: HTMLInputElement, position: number): void {
  element.setSelectionRange(position, position);
}

function cancelComposition(): void {
  composing = false;
  compositionDraft.value = null;
  compositionCommit = null;
}
onBeforeUnmount(() => {
  destroyed = true;
  cancelComposition();
});
defineExpose({ focus, reset, hasError });
</script>
<template>
  <neu-input-mask class="neu-input-mask" :hidden="hidden"
    ><label v-if="label" class="neu-input-mask__label" :for="id">{{ label }}</label
    ><input
      class="neu-input-mask__control"
      ref="nativeInput"
      :id="id"
      :name.attr="name || undefined"
      :disabled="disabled"
      :readonly="readonly"
      :required="required"
      :minlength.attr="minLength"
      :maxlength.attr="maxLength"
      :pattern.attr="nativePattern ?? undefined"
      :aria-invalid="hasError || undefined"
      :aria-required="required || undefined"
      :aria-readonly="readonly || undefined"
      :aria-busy="pending || undefined"
      v-live-value="displayValue"
      :placeholder="placeholder"
      :aria-describedby="hasVisibleError ? id + '-error' : hint ? id + '-hint' : undefined"
      @beforeinput="onBeforeInput"
      @compositionstart="onCompositionStart"
      @compositionend="onCompositionEnd"
      @input="onInput"
      @paste="onPaste"
      @blur="onBlur"
    /><p v-if="hasVisibleError" class="neu-input-mask__hint" role="alert" :id="id + '-error'">{{
      ' ' + errorMessage + ' '
    }}</p
    ><p v-else-if="hint" class="neu-input-mask__hint" :id="id + '-hint'">{{ hint }}</p></neu-input-mask
  >
</template>
<style lang="scss" src="./neu-input-mask.component.scss"></style>
