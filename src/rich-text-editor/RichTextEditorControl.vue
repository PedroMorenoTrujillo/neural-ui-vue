<script setup lang="ts">
import { watch, ref, computed, shallowRef, watchPostEffect, onBeforeUnmount } from 'vue';
import { useNeuId } from '../internal/id';
import { sanitize } from '../internal/sanitize';
import NeuButton from '../button/ButtonControl.vue';
import IconOutlet from '../internal/IconOutlet.vue';
import {
  neuIconBold as iconBold,
  neuIconItalic as iconItalic,
  neuIconUnderline as iconUnderline,
  neuIconList as iconList,
  neuIconListOrdered as iconListOrdered,
  neuIconLink as iconLink,
  neuIconImage as iconImage,
  neuIconEraser as iconEraser,
} from '../internal/neu-semantic-icons';
import { neuSemanticIconText as iconFallbackText } from '../internal/neu-icon-fallbacks';
import type {
  NeuRichTextEditorLabels,
  NeuRichTextEditorSize,
  NeuRichTextEditorCommand,
  NeuRichTextImageRejectedEvent,
} from './types';
import {
  escapeRichTextAttribute,
  escapeRichTextHtml,
  normalizeRichTextHtml,
  plainTextToRichTextHtml,
  sanitizeRichTextHtml,
} from './neu-rich-text-editor.utils';
const DEFAULT_RICH_TEXT_EDITOR_LABELS: NeuRichTextEditorLabels = {
  toolbar: 'Rich text editor',
  formatGroup: 'Text formatting',
  listsGroup: 'Lists',
  insertGroup: 'Insert',
  clearGroup: 'Clear',
  bold: 'Bold',
  italic: 'Italic',
  underline: 'Underline',
  unorderedList: 'Bullet list',
  orderedList: 'Numbered list',
  addLink: 'Add link',
  addImageUrl: 'Add image by URL',
  clearFormat: 'Clear formatting',
  linkUrlPrompt: 'Link URL',
  linkTextPrompt: 'Link text',
  imageUrlPrompt: 'Image URL',
  imageAltPrompt: 'Alternative text',
  imageAltFallback: 'Image',
  pastedImageAlt: 'Pasted image',
};

const props = withDefaults(
  defineProps<{
    label?: string;
    placeholder?: string;
    hint?: string;
    errorMessage?: string;
    size?: NeuRichTextEditorSize;
    minHeight?: string;
    disabled?: boolean;
    readonly?: boolean;
    hidden?: boolean;
    invalid?: boolean;
    pending?: boolean;
    touched?: boolean;
    dirty?: boolean;
    required?: boolean;
    errors?: readonly unknown[];
    labels?: Partial<NeuRichTextEditorLabels>;
    variables?: readonly string[];
    variablesLabel?: string;
    variablesAriaLabel?: string;
    maxPastedImageBytes?: number;
    showPreview?: boolean;
    previewLabel?: string;
    editorId?: string;
  }>(),
  {
    label: '',
    placeholder: 'Write here...',
    hint: '',
    errorMessage: '',
    size: 'md',
    minHeight: '180px',
    disabled: false,
    readonly: false,
    hidden: false,
    invalid: false,
    pending: false,
    touched: false,
    dirty: false,
    required: false,
    errors: () => [],
    labels: () => ({}),
    variables: () => [],
    variablesLabel: 'Variables',
    variablesAriaLabel: 'Available variables',
    maxPastedImageBytes: 1_500_000,
    showPreview: false,
    previewLabel: 'Preview',
  },
);
const dispatch = defineEmits<{
  imageRejected: [NeuRichTextImageRejectedEvent];
  valueCommitted: [string];
  touch: [];
}>();
const value = defineModel<string>('value', { default: '' });
// execCommand can synchronously dispatch input before the controlled value is echoed.
const model = shallowRef(value.value);
watch(
  value,
  (html) => {
    model.value = html;
  },
  { flush: 'sync' },
);
const host = ref<HTMLElement>();
const editorRef = ref<HTMLDivElement>();
const generatedId = useNeuId('neu-rich-text-editor-');
const effectiveId = computed(() => props.editorId ?? generatedId);
const focused = shallowRef(false);
let destroyed = false;
const activeReaders = new Set<FileReader>();
let boundaryStart: string | null = null;
let touchSent = false;
let lastRenderedValue = '';
const isDisabledFinal = computed(() => props.disabled);
const isInteractionBlocked = computed(() => props.disabled || props.readonly);
const sanitizedValue = computed(() => normalizeRichTextHtml(model.value ?? ''));
const mergedLabels = computed<NeuRichTextEditorLabels>(() => ({
  ...DEFAULT_RICH_TEXT_EDITOR_LABELS,
  ...props.labels,
}));
const hasError = computed(() => props.invalid || props.errors.length > 0 || !!props.errorMessage);
const ariaDescribedBy = computed(() => {
  if (hasError.value) {
    return `${effectiveId.value}-error`;
  }
  return props.hint ? `${effectiveId.value}-hint` : null;
});
function format(command: NeuRichTextEditorCommand): void {
  if (isInteractionBlocked.value) return;
  focus();
  document.execCommand?.(command);
  syncValueFromEditor();
}
function addLink(): void {
  if (isInteractionBlocked.value) return;
  const url = document.defaultView?.prompt(mergedLabels.value.linkUrlPrompt);
  if (!url) return;
  const text = document.defaultView?.prompt(mergedLabels.value.linkTextPrompt) || url;
  insertHtml(`<a href="${escapeRichTextAttribute(url)}">${escapeRichTextHtml(text)}</a>`);
}
function addImageUrl(): void {
  if (isInteractionBlocked.value) return;
  const url = document.defaultView?.prompt(mergedLabels.value.imageUrlPrompt);
  if (!url) return;
  const alt =
    document.defaultView?.prompt(mergedLabels.value.imageAltPrompt) ||
    mergedLabels.value.imageAltFallback;
  insertHtml(`<img src="${escapeRichTextAttribute(url)}" alt="${escapeRichTextAttribute(alt)}">`);
}
function insertVariable(variable: string): void {
  if (isInteractionBlocked.value) return;
  insertHtml(escapeRichTextHtml(variable));
}
function handleInput(): void {
  syncValueFromEditor();
}
function onFocus(): void {
  focused.value = true;
}
function onBlur(): void {}
function onBoundaryFocusIn(): void {
  if (props.disabled) return;
  focused.value = true;
  touchSent = false;
  if (boundaryStart === null) boundaryStart = model.value;
}
function onBoundaryFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget as Node | null;
  if (next && (event.currentTarget as HTMLElement).contains(next)) return;
  queueMicrotask(() => {
    if (host.value?.contains(document.activeElement)) return;
    focused.value = false;
    markTouched();
    const start = boundaryStart;
    boundaryStart = null;
    if (start !== null && start !== model.value) dispatch('valueCommitted', model.value);
  });
}
function handlePaste(event: ClipboardEvent): void {
  if (isInteractionBlocked.value) return;

  const imageFile = Array.from(event.clipboardData?.files ?? []).find((file) =>
    file.type.startsWith('image/'),
  );
  if (imageFile) {
    event.preventDefault();
    insertPastedImage(imageFile);
    return;
  }

  const html = event.clipboardData?.getData('text/html');
  if (html) {
    event.preventDefault();
    insertHtml(sanitizeRichTextHtml(html));
    return;
  }

  const text = event.clipboardData?.getData('text/plain');
  if (text) {
    event.preventDefault();
    insertHtml(plainTextToRichTextHtml(text));
  }
}
function insertPastedImage(file: File): void {
  const maxBytes = props.maxPastedImageBytes;
  if (file.size > maxBytes) {
    dispatch('imageRejected', { file, maxBytes, reason: 'size' });
    return;
  }

  const FileReaderCtor = document.defaultView?.FileReader;
  if (!FileReaderCtor) return;
  const reader = new FileReaderCtor();
  const baseValue = model.value;
  const release = () => {
    reader.onload = null;
    reader.onerror = null;
    reader.onabort = null;
    activeReaders.delete(reader);
  };
  activeReaders.add(reader);
  reader.onload = () => {
    const src = typeof reader.result === 'string' ? reader.result : '';
    release();
    if (destroyed || model.value !== baseValue) return;
    insertHtml(
      sanitizeRichTextHtml(
        `<img src="${escapeRichTextAttribute(src)}" alt="${escapeRichTextAttribute(
          mergedLabels.value.pastedImageAlt,
        )}">`,
      ),
    );
  };
  reader.onerror = release;
  reader.onabort = release;
  try {
    reader.readAsDataURL(file);
  } catch (error) {
    release();
    throw error;
  }
}
function insertHtml(html: string): void {
  focus();
  document.execCommand?.('insertHTML', false, sanitizeRichTextHtml(html));
  syncValueFromEditor();
}
function syncValueFromEditor(): void {
  const html = sanitizeRichTextHtml(editorRef.value?.innerHTML ?? '');
  if (model.value !== html) {
    model.value = html;
    value.value = html;
  }
}
function focus(): void {
  editorRef.value?.focus();
}
function reset(): void {
  abortReaders();
  focused.value = false;
  boundaryStart = null;
  touchSent = false;
  renderValue(sanitizedValue.value);
}
function renderValue(html: string): void {
  const editor = editorRef.value;
  if (!editor) return;
  if (editor.innerHTML !== html) {
    editor.innerHTML = html;
  }
}
function abortReaders(): void {
  for (const reader of activeReaders) {
    reader.onload = null;
    reader.onerror = null;
    reader.onabort = null;
    if (reader.readyState === 1) reader.abort();
  }
  activeReaders.clear();
}
function markTouched(): void {
  if (touchSent) return;
  touchSent = true;
  dispatch('touch');
}
const htmlValue = computed(() => sanitize(sanitizedValue.value));
watchPostEffect(() => {
  const html = sanitizedValue.value;
  if (html !== lastRenderedValue && activeReaders.size) abortReaders();
  lastRenderedValue = html;
  renderValue(html);
});
onBeforeUnmount(() => {
  destroyed = true;
  abortReaders();
});
defineExpose({
  isDisabledFinal,
  isInteractionBlocked,
  sanitizedValue,
  mergedLabels,
  hasError,
  ariaDescribedBy,
  format,
  addLink,
  addImageUrl,
  insertVariable,
  handleInput,
  onFocus,
  onBlur,
  onBoundaryFocusIn,
  onBoundaryFocusOut,
  handlePaste,
  focus,
  reset,
});
</script>
<template>
  <neu-rich-text-editor
    ref="host"
    class="neu-rich-text-editor-host"
    :class="{
      'neu-rich-text-editor-host--sm': size === 'sm',
      'neu-rich-text-editor-host--lg': size === 'lg',
    }"
    :hidden="hidden"
    @focusin="onBoundaryFocusIn"
    @focusout="onBoundaryFocusOut"
    ><div class="neu-rich-text-editor" :class="{ 'neu-rich-text-editor--disabled': isDisabledFinal }"
      ><template v-if="label"
        ><label class="neu-rich-text-editor__label" :id="effectiveId + '-label'" :for="effectiveId"
          >{{ ' ' }}{{ label }}{{ ' ' }}</label
        ></template
      ><div
        class="neu-rich-text-editor__frame"
        :class="{
          'neu-rich-text-editor__frame--focused': focused,
          'neu-rich-text-editor__frame--error': hasError,
        }"
        ><div class="neu-rich-text-editor__toolbar" role="toolbar" :aria-label="mergedLabels.toolbar"
          ><div
            class="neu-rich-text-editor__toolbar-group"
            role="group"
            :aria-label="mergedLabels.formatGroup"
            ><NeuButton
              type="button"
              tone="neutral"
              variant="ghost"
              size="sm"
              :iconOnly="true"
              :ariaLabel="mergedLabels.bold"
              :title="mergedLabels.bold"
              :disabled="isInteractionBlocked"
              @click="format('bold')"
              v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
              ><IconOutlet
                aria-hidden="true"
                size="1em"
                :icon="iconBold"
                :fallbackText="iconFallbackText(iconBold)"
                v-bind="{ '^size': '1em' }" /></NeuButton
            ><NeuButton
              type="button"
              tone="neutral"
              variant="ghost"
              size="sm"
              :iconOnly="true"
              :ariaLabel="mergedLabels.italic"
              :title="mergedLabels.italic"
              :disabled="isInteractionBlocked"
              @click="format('italic')"
              v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
              ><IconOutlet
                aria-hidden="true"
                size="1em"
                :icon="iconItalic"
                :fallbackText="iconFallbackText(iconItalic)"
                v-bind="{ '^size': '1em' }" /></NeuButton
            ><NeuButton
              type="button"
              tone="neutral"
              variant="ghost"
              size="sm"
              :iconOnly="true"
              :ariaLabel="mergedLabels.underline"
              :title="mergedLabels.underline"
              :disabled="isInteractionBlocked"
              @click="format('underline')"
              v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
              ><IconOutlet
                aria-hidden="true"
                size="1em"
                :icon="iconUnderline"
                :fallbackText="iconFallbackText(iconUnderline)"
                v-bind="{ '^size': '1em' }" /></NeuButton></div
          ><div
            class="neu-rich-text-editor__toolbar-group"
            role="group"
            :aria-label="mergedLabels.listsGroup"
            ><NeuButton
              type="button"
              tone="neutral"
              variant="ghost"
              size="sm"
              :iconOnly="true"
              :ariaLabel="mergedLabels.unorderedList"
              :title="mergedLabels.unorderedList"
              :disabled="isInteractionBlocked"
              @click="format('insertUnorderedList')"
              v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
              ><IconOutlet
                aria-hidden="true"
                size="1em"
                :icon="iconList"
                :fallbackText="iconFallbackText(iconList)"
                v-bind="{ '^size': '1em' }" /></NeuButton
            ><NeuButton
              type="button"
              tone="neutral"
              variant="ghost"
              size="sm"
              :iconOnly="true"
              :ariaLabel="mergedLabels.orderedList"
              :title="mergedLabels.orderedList"
              :disabled="isInteractionBlocked"
              @click="format('insertOrderedList')"
              v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
              ><IconOutlet
                aria-hidden="true"
                size="1em"
                :icon="iconListOrdered"
                :fallbackText="iconFallbackText(iconListOrdered)"
                v-bind="{ '^size': '1em' }" /></NeuButton></div
          ><div
            class="neu-rich-text-editor__toolbar-group"
            role="group"
            :aria-label="mergedLabels.insertGroup"
            ><NeuButton
              type="button"
              tone="neutral"
              variant="ghost"
              size="sm"
              :iconOnly="true"
              :ariaLabel="mergedLabels.addLink"
              :title="mergedLabels.addLink"
              :disabled="isInteractionBlocked"
              @click="addLink()"
              v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
              ><IconOutlet
                aria-hidden="true"
                size="1em"
                :icon="iconLink"
                :fallbackText="iconFallbackText(iconLink)"
                v-bind="{ '^size': '1em' }" /></NeuButton
            ><NeuButton
              type="button"
              tone="neutral"
              variant="ghost"
              size="sm"
              :iconOnly="true"
              :ariaLabel="mergedLabels.addImageUrl"
              :title="mergedLabels.addImageUrl"
              :disabled="isInteractionBlocked"
              @click="addImageUrl()"
              v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
              ><IconOutlet
                aria-hidden="true"
                size="1em"
                :icon="iconImage"
                :fallbackText="iconFallbackText(iconImage)"
                v-bind="{ '^size': '1em' }" /></NeuButton></div
          ><div
            class="neu-rich-text-editor__toolbar-group"
            role="group"
            :aria-label="mergedLabels.clearGroup"
            ><NeuButton
              type="button"
              tone="neutral"
              variant="ghost"
              size="sm"
              :iconOnly="true"
              :ariaLabel="mergedLabels.clearFormat"
              :title="mergedLabels.clearFormat"
              :disabled="isInteractionBlocked"
              @click="format('removeFormat')"
              v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
              ><IconOutlet
                aria-hidden="true"
                size="1em"
                :icon="iconEraser"
                :fallbackText="iconFallbackText(iconEraser)"
                v-bind="{ '^size': '1em' }" /></NeuButton></div></div
        ><template v-if="variables.length"
          ><div class="neu-rich-text-editor__variables" :aria-label="variablesAriaLabel"
            ><span class="neu-rich-text-editor__variables-label">{{ variablesLabel }}</span
            ><template v-for="variable in variables" :key="variable"
              ><button
                class="neu-rich-text-editor__variable"
                type="button"
                :disabled="isInteractionBlocked"
                @click="insertVariable(variable)"
                >{{ ' ' }}{{ variable }}{{ ' ' }}</button
              ></template
            ></div
          ></template
        ><div
          class="neu-rich-text-editor__surface"
          role="textbox"
          aria-multiline="true"
          :id="effectiveId"
          :aria-label="label ? undefined : mergedLabels.toolbar"
          :aria-labelledby="label ? effectiveId + '-label' : undefined"
          :contenteditable="isInteractionBlocked ? 'false' : 'true'"
          :aria-readonly="readonly ? 'true' : undefined"
          :tabindex="disabled ? -1 : 0"
          :data-placeholder="placeholder"
          :aria-describedby="ariaDescribedBy ?? undefined"
          :aria-invalid="hasError ? 'true' : undefined"
          v-html="htmlValue"
          :style="{ 'min-height': minHeight }"
          @input="handleInput()"
          @focus="onFocus()"
          @blur="onBlur()"
          @paste="handlePaste($event)"
          ref="editorRef" /></div
      ><template v-if="hasError"
        ><p class="neu-rich-text-editor__error" role="alert" :id="effectiveId + '-error'"
          >{{ ' ' }}{{ errorMessage }}{{ ' ' }}</p
        ></template
      ><template v-else-if="hint"
        ><p class="neu-rich-text-editor__hint" :id="effectiveId + '-hint'">{{ hint }}</p></template
      ><template v-if="showPreview && sanitizedValue"
        ><details class="neu-rich-text-editor__preview"
          ><summary>{{ previewLabel }}</summary
          ><div
            class="neu-rich-text-editor__preview-content"
            v-html="htmlValue" /></details></template></div
  ></neu-rich-text-editor>
</template>
