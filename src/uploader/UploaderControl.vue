<script setup lang="ts">
import { ref, computed, inject, shallowRef, watch, onBeforeUnmount } from 'vue';
import { NEURAL_LOCALE } from '../foundation/locale';
import { useNeuId } from '../internal/id';
import NeuButton from '../button/ButtonControl.vue';
import NeuProgressBar from '../progress-bar/ProgressBarControl.vue';
import IconOutlet from '../internal/IconOutlet.vue';
import { neuIconUpload as iconUpload } from '../internal/neu-semantic-icons';
import { neuSemanticIconText } from '../internal/neu-icon-fallbacks';
import { ChunkTransfer } from './chunk-transfer';
import type {
  NeuChunkTransport,
  NeuUploaderError,
  NeuUploaderFileItem,
  NeuUploaderFileStatus,
  NeuUploaderSize,
} from './neu-uploader.types';

const FILE_STATUS_LABELS: Record<'en' | 'es', Record<NeuUploaderFileStatus, string>> = {
  en: {
    idle: 'Selected',
    paused: 'Paused',
    uploading: 'Uploading',
    success: 'Uploaded',
    error: 'Error',
  },
  es: {
    idle: 'Seleccionado',
    paused: 'En pausa',
    uploading: 'Subiendo',
    success: 'Subido',
    error: 'Error',
  },
};
const props = withDefaults(
  defineProps<{
    label?: string;
    hint?: string;
    errorMessage?: string;
    placeholder?: string;
    pickerDescription?: string;
    dropzoneLabel?: string;
    chooseLabel?: string;
    clearLabel?: string;
    progressLabel?: string;
    showPickerText?: boolean;
    showProgress?: boolean;
    listAriaLabel?: string;
    removeAriaLabel?: string;
    acceptedTypesLabel?: string;
    maxFileSizeTextLabel?: string;
    fileCountSingularLabel?: string;
    fileCountPluralLabel?: string;
    emptySelectionMessage?: string;
    invalidTypeMessage?: string;
    maxFileSizeMessage?: string;
    duplicateFileMessage?: string;
    maxFilesMessage?: string;
    accept?: string;
    multiple?: boolean;
    dropzone?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    hidden?: boolean;
    invalid?: boolean;
    pending?: boolean;
    touched?: boolean;
    dirty?: boolean;
    required?: boolean;
    errors?: readonly unknown[];
    size?: NeuUploaderSize;
    maxFiles?: number | null;
    maxFileSize?: number | null;
    progress?: number | null;
    fileStates?: Record<
      string,
      { status?: NeuUploaderFileStatus; progress?: number | null; error?: string }
    >;
    retryLabel?: string;
    retryAriaLabel?: string;
    uploadChunk?: NeuChunkTransport;
    chunkSize?: number;
    pauseLabel?: string;
    resumeLabel?: string;
    inputId?: string;
  }>(),
  {
    label: '',
    hint: '',
    errorMessage: '',
    placeholder: 'Drag files here or select them from your device.',
    pickerDescription: 'Use the button below to choose files from your device.',
    dropzoneLabel: 'Drop files here to add them',
    chooseLabel: 'Choose files',
    clearLabel: 'Clear',
    progressLabel: 'Upload in progress',
    showPickerText: false,
    showProgress: true,
    listAriaLabel: 'Selected files',
    removeAriaLabel: 'Remove file',
    acceptedTypesLabel: 'Allowed types',
    maxFileSizeTextLabel: 'Max size',
    fileCountSingularLabel: 'file',
    fileCountPluralLabel: 'files',
    emptySelectionMessage: 'No file was selected.',
    invalidTypeMessage: 'File {{fileName}} does not match the allowed file types.',
    maxFileSizeMessage: 'File {{fileName}} exceeds the allowed maximum size.',
    duplicateFileMessage: 'File {{fileName}} has already been selected.',
    maxFilesMessage: 'You can only select up to {{maxFiles}} files.',
    accept: '',
    multiple: true,
    dropzone: true,
    disabled: false,
    readonly: false,
    hidden: false,
    invalid: false,
    pending: false,
    touched: false,
    dirty: false,
    required: false,
    errors: () => [],
    size: 'md',
    maxFiles: null,
    maxFileSize: null,
    progress: null,
    fileStates: () => ({}),
    retryLabel: 'Retry',
    retryAriaLabel: 'Retry upload for',
    chunkSize: 1024 * 1024,
  },
);
const dispatch = defineEmits<{
  filesSelected: [readonly File[]];
  fileRemoved: [File];
  uploaded: [File];
  fileRetry: [NeuUploaderFileItem];
  filesRejected: [NeuUploaderError[]];
  cleared: [];
  touch: [];
}>();
const fileInput = ref<HTMLInputElement>();
const model = defineModel<readonly File[]>('value', { default: () => [] });
const locale = inject(NEURAL_LOCALE, 'en-US');
const generatedId = useNeuId('neu-uploader-');
const effectiveId = computed(() => props.inputId ?? generatedId);
const pauseText = computed(
  () => props.pauseLabel ?? (locale.toLowerCase().startsWith('es') ? 'Pausar' : 'Pause'),
);
const resumeText = computed(
  () => props.resumeLabel ?? (locale.toLowerCase().startsWith('es') ? 'Reanudar' : 'Resume'),
);
const fileStatusLabels = FILE_STATUS_LABELS[/^es(?:-|$)/i.test(locale) ? 'es' : 'en'];
const internalErrors = shallowRef<readonly NeuUploaderError[]>([]);
type State = { status?: NeuUploaderFileStatus; progress?: number | null; error?: string };
const internalFileStates = shallowRef<Record<string, State>>({});
function setFileState(id: string, state: State) {
  const states = internalFileStates.value;
  internalFileStates.value = { ...states, [id]: { ...states[id], ...state } };
}
function removeInternalState(id: string) {
  const { [id]: _, ...other } = internalFileStates.value;
  internalFileStates.value = other;
}
function setFiles(files: readonly File[]) {
  model.value = files;
}
const iconFallbackText = neuSemanticIconText;
const transfers = new Map<File, ChunkTransfer>();
function reconcileTransfers(files: readonly File[]): void {
  for (const [file, transfer] of transfers) {
    if (!files.includes(file)) {
      transfer.pause();
      transfers.delete(file);
    }
  }
}
function toggleTransfer(item: NeuUploaderFileItem, event: Event): void {
  event.stopPropagation();
  if (isInteractionBlocked.value) return;
  const transfer = transfers.get(item.file);
  if (item.status === 'paused') void transfer?.resume();
  else transfer?.pause();
}
const isDragOver = shallowRef(false);
const fileIds = new WeakMap<File, string>();
let nextFileId = 0;
let touchSent = false;
const isDisabledFinal = computed(() => props.disabled);
const isInteractionBlocked = computed(() => props.disabled || props.readonly);
const fileItems = computed<readonly NeuUploaderFileItem[]>(() =>
  (model.value ?? []).map((file) => withExternalState(toItem(file))),
);
const hasError = computed(() => props.invalid || props.errors.length > 0 || !!displayErrorMessage.value);
const shouldShowProgress = computed(() => props.showProgress && props.progress !== null);
const pickerButtonAriaLabel = computed(() =>
  props.showPickerText && props.chooseLabel ? null : props.chooseLabel,
);
const describedBy = computed(() => {
  if (hasError.value) {
    return `${effectiveId.value}-error`;
  }
  return props.hint ? `${effectiveId.value}-hint` : null;
});
const headlineText = computed(() =>
  isDragOver.value && props.dropzone ? props.dropzoneLabel : props.chooseLabel,
);
const descriptionText = computed(() => {
  const parts: string[] = [props.dropzone ? props.placeholder : props.pickerDescription];
  if (props.accept) {
    parts.push(`${props.acceptedTypesLabel}: ${props.accept}`);
  }
  if (props.maxFileSize !== null) {
    parts.push(`${props.maxFileSizeTextLabel}: ${formatBytes(props.maxFileSize ?? 0)}`);
  }
  return parts.join(' · ');
});
// Keep the visible instruction in the name, including during drag-over.
// The supplied label can identify the destination (e.g. an inventory).
const dropzoneName = computed(() => {
  const instruction = descriptionText.value.trim();
  const context = props.dropzoneLabel.trim();
  if (!instruction || context.includes(instruction)) return context;
  if (!context || instruction.includes(context)) return instruction;
  return isDragOver.value ? context + ' ' + instruction : instruction + ' ' + context;
});
const summaryText = computed(() => {
  const totalSize = fileItems.value.reduce((acc, item) => acc + item.size, 0);
  const fileCount = fileItems.value.length;
  return `${fileCount} ${fileCount === 1 ? props.fileCountSingularLabel : props.fileCountPluralLabel} · ${formatBytes(totalSize)}`;
});
const displayErrorMessage = computed(() => {
  if (props.errorMessage) {
    return props.errorMessage;
  }
  const [first] = internalErrors.value;
  return first?.message ?? '';
});
function openFilePicker(): void {
  if (isInteractionBlocked.value) {
    return;
  }
  fileInput.value!.click();
}
function onDropzoneKey(event: Event): void {
  if (isInteractionBlocked.value) return;
  event.preventDefault();
  openFilePicker();
}
function onBoundaryFocusIn(): void {
  if (!props.disabled) touchSent = false;
}
function onBoundaryFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget as Node | null;
  if (next && (event.currentTarget as HTMLElement).contains(next)) return;
  markTouched();
}
function focus(options?: FocusOptions): void {
  if (props.disabled) return;
  const selector = props.dropzone ? '.neu-uploader__dropzone' : '.neu-uploader__picker-trigger';
  fileInput.value!.closest('neu-uploader')?.querySelector<HTMLElement>(selector)?.focus(options);
}
function reset(): void {
  isDragOver.value = false;
  internalErrors.value = [];
  internalFileStates.value = {};
  fileInput.value!.value = '';
  touchSent = false;
}
function onNativeInputChange(event: Event): void {
  const input = event.target as HTMLInputElement;
  consumeFiles(input.files);
  input.value = '';
}
function onDragOver(event: DragEvent): void {
  if (!props.dropzone || isInteractionBlocked.value) {
    return;
  }
  event.preventDefault();
  isDragOver.value = true;
}
function onDragLeave(event: DragEvent): void {
  if (!props.dropzone) {
    return;
  }
  event.preventDefault();
  isDragOver.value = false;
}
function onDrop(event: DragEvent): void {
  if (!props.dropzone || isInteractionBlocked.value) {
    return;
  }
  event.preventDefault();
  isDragOver.value = false;
  consumeFiles(event.dataTransfer?.files ?? null);
}
function removeFile(id: string, event?: Event): void {
  event?.stopPropagation();
  if (isInteractionBlocked.value) return;
  const current = fileItems.value;
  const match = current.find((item) => item.id === id);
  if (!match) {
    return;
  }

  const next = model.value.filter((file) => file !== match.file);
  internalErrors.value = [];
  reconcileTransfers(next);
  setFiles(next);
  removeInternalState(id);
  dispatch('fileRemoved', match.file);
  markTouched();
}
function retryFile(id: string, event?: Event): void {
  event?.stopPropagation();
  if (isInteractionBlocked.value) return;
  const item = fileItems.value.find((current) => current.id === id);
  if (!item) return;
  setFileState(id, { status: 'uploading', error: undefined });
  void transfers.get(item.file)?.resume();
  dispatch('fileRetry', item);
  markTouched();
}
function clearFiles(event?: Event): void {
  event?.stopPropagation();
  if (isInteractionBlocked.value || model.value.length === 0) return;
  reconcileTransfers([]);
  setFiles([]);
  internalErrors.value = [];
  internalFileStates.value = {};
  fileInput.value!.value = '';
  dispatch('cleared');
  markTouched();
}
function formatBytes(bytes: number): string {
  if (bytes === 0) {
    return '0 B';
  }

  const units = ['B', 'KB', 'MB', 'GB'];
  const base = 1024;
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(base)), units.length - 1);
  const size = bytes / Math.pow(base, exponent);
  return `${size.toFixed(size >= 10 || exponent === 0 ? 0 : 1)} ${units[exponent]}`;
}
function consumeFiles(list: FileList | null): void {
  if (isInteractionBlocked.value) return;
  if (!list || list.length === 0) {
    reportErrors([
      {
        code: 'empty-selection',
        message: props.emptySelectionMessage,
      },
    ]);
    return;
  }

  const incoming = Array.from(list);
  const current = model.value;
  const nextFiles = props.multiple ? [...current] : [];
  const errors: NeuUploaderError[] = [];
  const accepted: File[] = [];

  for (const file of incoming) {
    if (!isAcceptedType(file)) {
      errors.push({
        code: 'accept',
        file,
        message: interpolate(props.invalidTypeMessage, { fileName: file.name }),
      });
      continue;
    }

    if (props.maxFileSize !== null && file.size > (props.maxFileSize ?? 0)) {
      errors.push({
        code: 'max-file-size',
        file,
        message: interpolate(props.maxFileSizeMessage, { fileName: file.name }),
      });
      continue;
    }

    if (nextFiles.includes(file)) {
      errors.push({
        code: 'duplicate',
        file,
        message: interpolate(props.duplicateFileMessage, { fileName: file.name }),
      });
      continue;
    }

    if (props.maxFiles !== null && nextFiles.length >= (props.maxFiles ?? 0)) {
      errors.push({
        code: 'max-files',
        file,
        message: interpolate(props.maxFilesMessage, {
          maxFiles: String(props.maxFiles ?? 0),
        }),
      });
      continue;
    }

    nextFiles.push(file);
    accepted.push(file);

    if (!props.multiple) {
      break;
    }
  }

  internalErrors.value = errors;
  if (accepted.length > 0) {
    reconcileTransfers(nextFiles);
    setFiles([...nextFiles]);
    const upload = props.uploadChunk;
    if (upload) {
      const size =
        Number.isSafeInteger(props.chunkSize) && props.chunkSize > 0 ? props.chunkSize : 1024 * 1024;
      for (const file of accepted) {
        const transfer = new ChunkTransfer(file, size, upload, () => dispatch('uploaded', file));
        transfers.set(file, transfer);
        void transfer.resume();
      }
    }
    dispatch('filesSelected', accepted);
    markTouched();
  }

  if (errors.length > 0) {
    dispatch('filesRejected', errors);
  }
}
function toItem(file: File): NeuUploaderFileItem {
  return {
    id: fileId(file),
    file,
    name: file.name,
    size: file.size,
    type: file.type,
    progress: props.progress,
    status: props.progress !== null ? 'uploading' : 'idle',
  };
}
function withExternalState(item: NeuUploaderFileItem): NeuUploaderFileItem {
  return {
    ...item,
    ...(internalFileStates.value[item.id] ?? {}),
    ...(props.fileStates[item.id] ?? {}),
    ...transfers.get(item.file)?.state.value,
  };
}
function fileId(file: File): string {
  const existing = fileIds.get(file);
  if (existing) return existing;
  const id = `neu-file-${++nextFileId}`;
  fileIds.set(file, id);
  return id;
}
function reportErrors(errors: NeuUploaderError[]): void {
  internalErrors.value = errors;
  dispatch('filesRejected', errors);
  markTouched();
}
function markTouched(): void {
  if (touchSent) return;
  touchSent = true;
  dispatch('touch');
}
function interpolate(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{{${key}}}`, () => value),
    template,
  );
}
function isAcceptedType(file: File): boolean {
  const accept = props.accept.trim();
  if (!accept) {
    return true;
  }

  const acceptedTypes = accept
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  const fileName = file.name.toLowerCase();
  const mimeType = file.type.toLowerCase();

  return acceptedTypes.some((rule) => {
    if (rule.startsWith('.')) {
      return fileName.endsWith(rule);
    }

    if (rule.endsWith('/*')) {
      const prefix = rule.slice(0, -1);
      return mimeType.startsWith(prefix);
    }

    return mimeType === rule;
  });
}
watch(
  model,
  (files) => {
    internalErrors.value = [];
    internalFileStates.value = {};
    reconcileTransfers(files ?? []);
  },
  { flush: 'sync' },
);
onBeforeUnmount(() => reconcileTransfers([]));
defineExpose({
  setFileState,
  fileInput,
  isDisabledFinal,
  isInteractionBlocked,
  hasError,
  shouldShowProgress,
  pickerButtonAriaLabel,
  describedBy,
  headlineText,
  descriptionText,
  summaryText,
  displayErrorMessage,
  openFilePicker,
  onDropzoneKey,
  onBoundaryFocusIn,
  onBoundaryFocusOut,
  focus,
  reset,
  onNativeInputChange,
  onDragOver,
  onDragLeave,
  onDrop,
  removeFile,
  retryFile,
  clearFiles,
  formatBytes,
});
</script>
<template>
  <neu-uploader
    class="neu-uploader-host"
    :class="{ 'neu-uploader-host--sm': size === 'sm', 'neu-uploader-host--lg': size === 'lg' }"
    :hidden="hidden"
    @focusin="onBoundaryFocusIn"
    @focusout="onBoundaryFocusOut"
    ><template v-if="label"
      ><label class="neu-uploader__label" :for="effectiveId">{{ label }}</label></template
    ><input
      class="neu-uploader__native-input"
      type="file"
      :id="effectiveId"
      :accept="accept || undefined"
      :multiple="multiple"
      :disabled="isInteractionBlocked"
      :aria-label="label ? undefined : chooseLabel"
      :aria-describedby="describedBy ?? undefined"
      :aria-invalid="hasError ? 'true' : undefined"
      @change="onNativeInputChange($event)"
      ref="fileInput"
    /><div
      class="neu-uploader"
      :class="{
        'neu-uploader--disabled': isInteractionBlocked,
        'neu-uploader--drag-over': isDragOver,
        'neu-uploader--error': hasError,
        'neu-uploader--has-files': fileItems.length > 0,
        'neu-uploader--picker-only': !dropzone,
      }"
      ><template v-if="dropzone"
        ><div
          class="neu-uploader__dropzone"
          role="button"
          :tabindex="isInteractionBlocked ? -1 : 0"
          :aria-disabled="isInteractionBlocked ? 'true' : undefined"
          :aria-label="dropzoneName"
          :aria-describedby="describedBy ?? undefined"
          @click="openFilePicker()"
          @keydown.enter="onDropzoneKey($event)"
          @keydown.space="onDropzoneKey($event)"
          @dragover="onDragOver($event)"
          @dragleave="onDragLeave($event)"
          @drop="onDrop($event)"
          ><div class="neu-uploader__empty-icon" aria-hidden="true"
            ><svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" /></svg></div
          ><div class="neu-uploader__copy"
            ><template v-if="headlineText && headlineText !== chooseLabel"
              ><p class="neu-uploader__headline">{{ headlineText }}</p></template
            ><p class="neu-uploader__description">{{ descriptionText }}</p></div
          ></div
        ><div class="neu-uploader__actions"
          ><NeuButton
            type="button"
            tone="brand"
            variant="solid"
            size="sm"
            :disabled="isInteractionBlocked"
            @click="
              openFilePicker();
              $event.stopPropagation();
            "
            v-bind="{ '^tone': 'brand', '^variant': 'solid', '^size': 'sm' }"
            >{{ ' ' }}{{ chooseLabel }}{{ ' ' }}</NeuButton
          ><template v-if="fileItems.length > 0"
            ><NeuButton
              type="button"
              tone="brand"
              variant="outline"
              size="sm"
              :disabled="isInteractionBlocked"
              @click="clearFiles($event)"
              v-bind="{ '^tone': 'brand', '^variant': 'outline', '^size': 'sm' }"
              >{{ ' ' }}{{ clearLabel }}{{ ' ' }}</NeuButton
            ></template
          ></div
        ></template
      ><template v-else
        ><NeuButton
          type="button"
          tone="brand"
          variant="solid"
          size="sm"
          class="neu-uploader__picker-trigger"
          :disabled="isInteractionBlocked"
          :ariaLabel="pickerButtonAriaLabel ?? ''"
          :aria-describedby="describedBy ?? undefined"
          @click="openFilePicker()"
          v-bind="{ '^tone': 'brand', '^variant': 'solid', '^size': 'sm' }"
          ><IconOutlet
            size="1em"
            aria-hidden="true"
            :icon="iconUpload"
            :fallbackText="iconFallbackText(iconUpload)"
            v-bind="{ '^size': '1em' }"
          /><template v-if="showPickerText && chooseLabel"
            >{{ ' ' }}{{ chooseLabel }}{{ ' ' }}</template
          ></NeuButton
        ></template
      ><template v-if="shouldShowProgress"
        ><div class="neu-uploader__progress"
          ><NeuProgressBar
            size="sm"
            :value="progress ?? 0"
            :label="progressLabel"
            :showValue="true"
            v-bind="{ '^size': 'sm' }" /></div></template
      ><template v-if="fileItems.length > 0"
        ><div class="neu-uploader__summary"
          ><span>{{ summaryText }}</span
          ><template v-if="maxFiles !== null"
            ><span>{{ fileItems.length }}{{ '/' }}{{ maxFiles }}</span></template
          ></div
        ><ul class="neu-uploader__list" :aria-label="listAriaLabel"
          ><template v-for="item in fileItems" :key="item.id"
            ><li :class="['neu-uploader__item', 'neu-uploader__item--' + item.status]"
              ><template v-if="$slots.preview"
                ><slot name="preview" :item="item" :$implicit="item" /></template
              ><div class="neu-uploader__item-main"
                ><span class="neu-uploader__item-name">{{ item.name }}</span
                ><span class="neu-uploader__item-meta"
                  >{{ ' ' }}{{ formatBytes(item.size) }}{{ ' · ' }}{{ fileStatusLabels[item.status]
                  }}{{ ' '
                  }}<template v-if="item.error">{{ ' · ' }}{{ item.error }}{{ ' ' }}</template></span
                ><template v-if="item.progress !== null"
                  ><NeuProgressBar
                    size="sm"
                    :value="item.progress"
                    :label="item.name"
                    :showValue="true"
                    v-bind="{ '^size': 'sm' }" /></template></div
              ><template v-if="uploadChunk && (item.status === 'uploading' || item.status === 'paused')"
                ><NeuButton
                  type="button"
                  size="sm"
                  variant="outline"
                  :disabled="isInteractionBlocked"
                  :ariaLabel="(item.status === 'paused' ? resumeText : pauseText) + ' ' + item.name"
                  @click="toggleTransfer(item, $event)"
                  v-bind="{ '^size': 'sm', '^variant': 'outline' }"
                  >{{ ' ' }}{{ item.status === 'paused' ? resumeText : pauseText }}{{ ' ' }}</NeuButton
                ></template
              ><template v-if="item.status === 'error'"
                ><button
                  class="neu-uploader__retry"
                  type="button"
                  :disabled="isInteractionBlocked"
                  :aria-label="retryAriaLabel + ' ' + item.name"
                  @click="retryFile(item.id, $event)"
                  >{{ ' ' }}{{ retryLabel }}{{ ' ' }}</button
                ></template
              ><button
                class="neu-uploader__remove"
                type="button"
                :disabled="isInteractionBlocked"
                :aria-label="removeAriaLabel + ' ' + item.name"
                @click="removeFile(item.id, $event)"
                ><svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line
                    x1="6"
                    y1="6"
                    x2="18"
                    y2="18"
                  /></svg></button></li></template></ul></template></div
    ><template v-if="hasError"
      ><p class="neu-uploader__error" role="alert" :id="effectiveId + '-error'"
        >{{ ' ' }}{{ displayErrorMessage }}{{ ' ' }}</p
      ></template
    ><template v-else-if="hint"
      ><p class="neu-uploader__hint" :id="effectiveId + '-hint'">{{ hint }}</p></template
    ></neu-uploader
  >
</template>
<style lang="scss" src="./neu-uploader.component.scss"></style>
