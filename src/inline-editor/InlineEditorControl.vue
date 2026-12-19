<script setup lang="ts" generic="V = string | number | null">
import { ref, shallowRef, computed, onMounted, onBeforeUnmount, nextTick } from 'vue';
import { vLiveValue } from '../internal/native-state';
import NeuDateInput from '../date-input/DateInputControl.vue';
import { isCivilDate } from '../date-input/neu-date-value';
import NeuButton from '../button/ButtonControl.vue';
import NeuTextarea from '../textarea/TextareaControl.vue';
import NeuSelect from '../select/SelectControl.vue';
import IconOutlet from '../internal/IconOutlet.vue';
import { neuStructuralIconPath, neuSemanticIconText } from '../internal/neu-icon-fallbacks';
import {
  neuIconCheck as iconCheck,
  neuIconX as iconX,
  neuIconEdit as iconEdit,
} from '../internal/neu-semantic-icons';
import type { NeuInlineEditorType, NeuInlineEditorSize, NeuInlineEditorValueCommitEvent } from './types';
const props = withDefaults(
  defineProps<{
    type?: NeuInlineEditorType;
    options?: readonly unknown[];
    size?: NeuInlineEditorSize;
    placeholder?: string;
    emptyLabel?: string;
    editLabel?: string;
    saveLabel?: string;
    cancelLabel?: string;
    disabled?: boolean;
    readonly?: boolean;
    hidden?: boolean;
    invalid?: boolean;
    pending?: boolean;
    touched?: boolean;
    dirty?: boolean;
    required?: boolean;
    errors?: readonly unknown[];
    ariaDescribedBy?: string;
    startInEdit?: boolean;
    saveOnBlur?: boolean;
  }>(),
  {
    type: 'text',
    options: () => [],
    size: 'sm',
    placeholder: '',
    emptyLabel: 'Empty',
    editLabel: 'Edit value',
    saveLabel: 'Save value',
    cancelLabel: 'Cancel edit',
    disabled: false,
    readonly: false,
    hidden: false,
    invalid: false,
    pending: false,
    touched: false,
    dirty: false,
    required: false,
    errors: () => [],
    ariaDescribedBy: '',
    startInEdit: false,
    saveOnBlur: false,
  },
);
const dispatch = defineEmits<{
  editStart: [V];
  editCancel: [V];
  valueCommitted: [NeuInlineEditorValueCommitEvent<V>];
  touch: [];
}>();
const model = defineModel<V>('value', { default: () => '' as NonNullable<V> });
const root = ref<HTMLElement>();
let disposed = false;
const iconFallbackPath = neuStructuralIconPath;
const iconFallbackText = neuSemanticIconText;
const editing = shallowRef(false);
const textDraft = shallowRef('');
const dateDraft = computed(() => {
  const draft = textDraft.value;
  return isCivilDate(draft) ? draft : null;
});
const original = shallowRef<{ readonly value: V } | null>(null);
let touchSent = false;
const draftValid = computed(() => {
  if (props.type !== 'number') return true;
  const text = textDraft.value.trim();
  return text === '' || Number.isFinite(Number(text));
});
const isEmpty = computed(() => model.value === null || model.value === '');
const displayValue = computed(() => (isEmpty.value ? props.emptyLabel : String(model.value)));
function beginEdit(): void {
  if (props.disabled || props.readonly || editing.value) return;
  const current = model.value;
  original.value = { value: current };
  textDraft.value = current === null ? '' : String(current);
  touchSent = false;
  editing.value = true;
  dispatch('editStart', current);
  nextTick(() => {
    if (!disposed && editing.value) editorFocusTarget()?.focus();
  });
}
function onDraftInput(value: string): void {
  if (props.disabled || props.readonly) return;
  textDraft.value = value;
}
function onSelectionDraft(value: unknown): void {
  onDraftInput(value == null ? '' : String(value));
  // The picker may detach its focused option without restoring pointer focus.
  // Choosing a draft is still an internal interaction, not an implicit save.
  editorFocusTarget()?.focus();
}
function commit(): void {
  if (props.disabled || props.readonly || !editing.value || !draftValid.value) return;
  const snapshot = original.value;
  if (!snapshot) return;
  const previousValue = snapshot.value;

  // An owner write made while editing always wins over the local draft.
  if (!Object.is(model.value, previousValue)) {
    finishEdit();
    dispatch('editCancel', model.value);
    markTouched();
    return;
  }

  const next = parseDraft();
  model.value = next;
  finishEdit();
  dispatch('valueCommitted', { previousValue, value: next });
  markTouched();
}
function cancel(): void {
  if (!editing.value) return;
  finishEdit();
  textDraft.value = '';
  dispatch('editCancel', model.value);
  markTouched();
}
function onEditKeydown(event: KeyboardEvent): void {
  if (event.defaultPrevented) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    cancel();
  } else if (event.key === 'Enter' && (props.type !== 'textarea' || event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    commit();
  }
}
function onEditFocusout(event: FocusEvent): void {
  if (!editing.value) return;
  // Replacing the display button is entry into edit mode, not a boundary exit.
  if ((event.target as Element | null)?.closest('.neu-inline-editor__display')) return;
  const nextTarget = event.relatedTarget as Node | null;
  if (ownsEditorFocus(nextTarget)) return;
  queueMicrotask(() => {
    if (!editing.value) return;
    if (ownsEditorFocus(root.value!.ownerDocument.activeElement)) return;
    if (props.saveOnBlur) commit();
    else markTouched();
  });
}
function onEditorOverlayClosed(): void {
  queueMicrotask(() => {
    if (disposed) return;
    // Select restores focus on the next frame, after emitting closed.
    // Register after that restoration so an internal visit is not a blur save.
    root.value!.ownerDocument.defaultView?.requestAnimationFrame(() => {
      if (disposed || !editing.value) return;
      if (!ownsEditorFocus(root.value!.ownerDocument.activeElement)) {
        if (props.saveOnBlur) commit();
        else markTouched();
      }
    });
  });
}
function focus(options?: FocusOptions): void {
  if (props.disabled) return;
  const target =
    editorFocusTarget() ??
    ((root.value! as HTMLElement).querySelector(
      '.neu-inline-editor__display',
    ) as HTMLButtonElement | null);
  target?.focus(options);
}
function editorFocusTarget(): HTMLElement | null {
  return root.value!.querySelector<HTMLElement>(
    '.neu-inline-editor__edit input, .neu-inline-editor__edit textarea, .neu-inline-editor__edit [role="combobox"]',
  );
}
function finishEdit(): void {
  const document = root.value!.ownerDocument;
  const restoreFocus = ownsEditorFocus(document.activeElement);
  editing.value = false;
  if (!restoreFocus) return;
  nextTick(() => {
    if (disposed || editing.value || props.disabled) return;
    // Do not override a deliberate move to another control while rendering.
    if (document.activeElement !== document.body && !ownsEditorFocus(document.activeElement)) return;
    root.value!.querySelector<HTMLButtonElement>('.neu-inline-editor__display')?.focus();
  });
}
function ownsEditorFocus(target: Node | null): boolean {
  if (!target) return false;
  const host = root.value!;
  if (host.contains(target)) return true;
  return [...host.querySelectorAll('[aria-controls]')].some((control) => {
    const id = control.getAttribute('aria-controls');
    return !!id && !!host.ownerDocument.getElementById(id)?.contains(target);
  });
}
function reset(): void {
  editing.value = false;
  textDraft.value = '';
  original.value = null;
  touchSent = false;
}
function hostClasses(): Record<string, boolean> {
  return {
    'neu-inline-editor': true,
    [`neu-inline-editor--${props.size}`]: true,
    'neu-inline-editor--editing': editing.value,
    'neu-inline-editor--disabled': props.disabled,
    'neu-inline-editor--readonly': props.readonly,
    'neu-inline-editor--invalid': props.invalid || props.errors.length > 0,
    'neu-inline-editor--hidden': props.hidden,
  };
}
function parseDraft(): V {
  if (props.type === 'number') {
    const text = textDraft.value.trim();
    return (text === '' ? null : Number(text)) as V;
  }
  return textDraft.value as V;
}
function markTouched(): void {
  if (touchSent) return;
  touchSent = true;
  dispatch('touch');
}
onBeforeUnmount(() => (disposed = true));
onMounted(() => {
  if (props.startInEdit) beginEdit();
});
defineExpose({
  editing,
  draft: textDraft,
  draftValid,
  isEmpty,
  displayValue,
  beginEdit,
  onDraftInput,
  onSelectionDraft,
  commit,
  cancel,
  onEditKeydown,
  onEditFocusout,
  onEditorOverlayClosed,
  focus,
  reset,
  hostClasses,
});
</script>
<template>
  <neu-inline-editor
    ref="root"
    :class="hostClasses()"
    :aria-disabled="disabled ? 'true' : undefined"
    @focusout="onEditFocusout"
    ><template v-if="editing"
      ><div class="neu-inline-editor__edit"
        ><template v-if="type === 'select'"
          ><NeuSelect
            class="neu-inline-editor__field"
            :options="options"
            :value="textDraft"
            :ariaLabel="editLabel"
            :placeholder="placeholder"
            :ariaDescribedBy="ariaDescribedBy"
            :size="size"
            :disabled="disabled"
            :readonly="readonly"
            :fluid="true"
            @update:value="onSelectionDraft($event)"
            @closed="onEditorOverlayClosed()"
            @keydown="onEditKeydown($event)" /></template
        ><template v-else-if="type === 'textarea'"
          ><NeuTextarea
            class="neu-inline-editor__field"
            :value="textDraft"
            :ariaLabel="editLabel"
            :ariaDescribedBy="ariaDescribedBy"
            :size="size"
            :disabled="disabled"
            :readonly="readonly"
            :rows="3"
            @update:value="onDraftInput($event)"
            @keydown="onEditKeydown($event)" /></template
        ><template v-else-if="type === 'date'"
          ><NeuDateInput
            class="neu-inline-editor__field"
            mode="date"
            :value="dateDraft"
            :ariaLabel="editLabel"
            :placeholder="placeholder"
            :ariaDescribedBy="ariaDescribedBy"
            :size="size"
            :disabled="disabled"
            :readonly="readonly"
            @update:value="onSelectionDraft($event)"
            @closed="onEditorOverlayClosed()"
            @keydown="onEditKeydown($event)"
            v-bind="{ '^mode': 'date' }" /></template
        ><template v-else
          ><input
            class="neu-inline-editor__control"
            type="text"
            :inputmode="type === 'number' ? 'decimal' : 'text'"
            v-live-value="textDraft"
            :placeholder="placeholder"
            :aria-label="editLabel"
            :aria-invalid="draftValid ? undefined : 'true'"
            :aria-describedby="ariaDescribedBy || undefined"
            :disabled="disabled"
            :readonly="readonly"
            @input="onDraftInput(($event.target as HTMLInputElement).value)"
            @keydown="onEditKeydown($event)" /></template
        ><div class="neu-inline-editor__actions"
          ><NeuButton
            type="button"
            tone="brand"
            variant="solid"
            :size="size"
            :iconOnly="true"
            :ariaLabel="saveLabel"
            :disabled="disabled || readonly || !draftValid"
            @click="commit()"
            v-bind="{ '^tone': 'brand', '^variant': 'solid' }"
            ><IconOutlet
              size="1em"
              :icon="iconCheck"
              :fallbackPath="iconFallbackPath(iconCheck)"
              :fallbackText="iconFallbackText(iconCheck)"
              v-bind="{ '^size': '1em' }" /></NeuButton
          ><NeuButton
            type="button"
            tone="neutral"
            variant="ghost"
            :size="size"
            :iconOnly="true"
            :ariaLabel="cancelLabel"
            :disabled="disabled"
            @click="cancel()"
            v-bind="{ '^tone': 'neutral', '^variant': 'ghost' }"
            ><IconOutlet
              size="1em"
              :icon="iconX"
              :fallbackPath="iconFallbackPath(iconX)"
              :fallbackText="iconFallbackText(iconX)"
              v-bind="{ '^size': '1em' }" /></NeuButton></div></div></template
    ><template v-else
      ><NeuButton
        class="neu-inline-editor__display"
        type="button"
        tone="neutral"
        variant="ghost"
        :size="size"
        :disabled="disabled"
        :aria-readonly="readonly ? 'true' : undefined"
        :ariaLabel="editLabel"
        @click="beginEdit()"
        v-bind="{ '^tone': 'neutral', '^variant': 'ghost' }"
        ><span class="neu-inline-editor__value" :class="{ 'neu-inline-editor__value--empty': isEmpty }"
          >{{ ' ' }}{{ displayValue }}{{ ' ' }}</span
        ><template v-if="!readonly"
          ><IconOutlet
            size="14px"
            aria-hidden="true"
            :icon="iconEdit"
            :fallbackPath="iconFallbackPath(iconEdit)"
            :strokeWidth="1.75"
            v-bind="{ '^size': '14px' }" /></template></NeuButton></template
  ></neu-inline-editor>
</template>
