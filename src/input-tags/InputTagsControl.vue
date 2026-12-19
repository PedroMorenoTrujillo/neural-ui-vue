<script setup lang="ts" generic="T = string, V = T">
import { ref, shallowRef, computed, watch, onMounted, onBeforeUnmount, inject } from 'vue';
import { NEURAL_LOCALE } from '../foundation/locale';
import { vLiveValue } from '../internal/native-state';
import { useNeuId } from '../internal/id';
import type {
  NeuInputTagsItemTemplateContext,
  NeuInputTagsOptionTemplateContext,
  NeuInputTagsGroup,
  NeuInputTagsClearedEvent,
  NeuInputTagsPasteResult,
  NeuInputTagsRemovedEvent,
  NeuInputTagsReorderedEvent,
} from './types';
import {
  NeuOptionActivatedEvent,
  NeuOptionCompareWith,
  NeuOptionDataRequest,
  NeuOptionDisabledAccessor,
  NeuOptionLabelAccessor,
  NeuOptionValueAccessor,
  resolveNeuOptionDisabled,
  resolveNeuOptionLabel,
  resolveNeuOptionValue,
} from '../option-api/neu-option-api';
const props = withDefaults(
  defineProps<{
    options?: readonly T[];
    groups?: readonly NeuInputTagsGroup<T>[];
    optionLabel?: NeuOptionLabelAccessor<T> | null;
    optionValue?: NeuOptionValueAccessor<T, V> | null;
    optionDisabled?: NeuOptionDisabledAccessor<T> | null;
    compareWith?: NeuOptionCompareWith<V>;
    textValue?: ((text: string) => V | null | undefined) | null;
    normalizeToken?: (text: string) => string;
    separators?: readonly string[];
    allowDuplicates?: boolean;
    maxItems?: number | null;
    commitOnBlur?: boolean;
    typeahead?: boolean;
    delay?: number;
    minQueryLength?: number;
    completeOnFocus?: boolean;
    autoOptionFocus?: boolean;
    focusOnHover?: boolean;
    loading?: boolean;
    label?: string;
    hint?: string;
    placeholder?: string;
    removeLabel?: string;
    emptyMessage?: string;
    scrollHeight?: string;
    disabled?: boolean;
    readonly?: boolean;
    hidden?: boolean;
    invalid?: boolean;
    pending?: boolean;
    touched?: boolean;
    dirty?: boolean;
    required?: boolean;
    errors?: readonly unknown[];
    autofocus?: boolean;
    tabindex?: number | null;
    inputId?: string;
    name?: string;
    autocomplete?: string;
    title?: string;
    minlength?: number | null;
    maxlength?: number | null;
    ariaLabel?: string;
    ariaLabelledBy?: string;
    ariaDescribedBy?: string;
    ariaRequired?: boolean;
    size?: 'sm' | 'md' | 'lg';
    variant?: 'outline' | 'solid';
    fluid?: boolean;
  }>(),
  {
    options: () => [],
    groups: () => [],
    optionLabel: null,
    optionValue: null,
    optionDisabled: null,
    compareWith: Object.is,
    textValue: null,
    normalizeToken: (text: string) => text.trim(),
    separators: () => [','],
    allowDuplicates: false,
    maxItems: null,
    commitOnBlur: false,
    typeahead: false,
    delay: 300,
    minQueryLength: 1,
    completeOnFocus: false,
    autoOptionFocus: false,
    focusOnHover: true,
    loading: false,
    label: '',
    hint: '',
    placeholder: 'Add tag...',
    removeLabel: 'Remove',
    emptyMessage: 'No suggestions',
    scrollHeight: '200px',
    disabled: false,
    readonly: false,
    hidden: false,
    invalid: false,
    pending: false,
    touched: false,
    dirty: false,
    required: false,
    errors: () => [],
    autofocus: false,
    tabindex: null,
    inputId: '',
    name: '',
    autocomplete: 'off',
    title: '',
    minlength: null,
    maxlength: null,
    ariaLabel: '',
    ariaLabelledBy: '',
    ariaDescribedBy: '',
    ariaRequired: false,
    size: 'md',
    variant: 'outline',
    fluid: false,
  },
);
const dispatch = defineEmits<{
  suggestionsRequest: [NeuOptionDataRequest];
  optionActivated: [NeuOptionActivatedEvent<T, V>];
  pasteResult: [NeuInputTagsPasteResult<V>];
  itemRemoved: [NeuInputTagsRemovedEvent<V>];
  itemReordered: [NeuInputTagsReorderedEvent<V>];
  cleared: [NeuInputTagsClearedEvent<V>];
  opened: [];
  closed: [];
  focusEntered: [FocusEvent];
  focusLeft: [FocusEvent];
  touch: [];
}>();
const model = defineModel<readonly V[]>('value', { default: () => [] });
const generatedId = useNeuId('neu-input-tags-');
const applicationLocale = inject(NEURAL_LOCALE, 'en');
const compositionMode = !/android (\d+)/.test(
  (typeof navigator === 'undefined' ? '' : navigator.userAgent).toLocaleLowerCase(),
);
const host = ref<HTMLElement>();
const inputElement = ref<HTMLInputElement>();
const spanish = applicationLocale.toLowerCase().startsWith('es');
const tags = computed<readonly V[]>(() => model.value ?? []);
const textDraft = shallowRef('');
const panelOpen = shallowRef(false);
const activeIndex = shallowRef(-1);
const liveMessage = shallowRef('');
const effectiveInputId = computed(() => props.inputId || generatedId);
const panelId = `${generatedId}-panel`;
const hintId = `${generatedId}-hint`;
const isDisabled = computed(() => props.disabled);
const effectiveDescribedBy = computed(
  () => [props.ariaDescribedBy, props.hint ? hintId : ''].filter(Boolean).join(' ') || null,
);
const hostClasses = computed(() => ({
  'neu-input-tags': true,
  'neu-input-tags--disabled': isDisabled.value,
  'neu-input-tags--readonly': props.readonly,
  'neu-input-tags--focus': focusWithin.value,
  'neu-input-tags--invalid': props.invalid,
  'neu-input-tags--solid': props.variant === 'solid',
  'neu-input-tags--fluid': props.fluid,
  'neu-input-tags--size-sm': props.size === 'sm',
  'neu-input-tags--size-lg': props.size === 'lg',
}));
const focusWithin = shallowRef(false);
const focusedChipIndex = shallowRef(-1);
const revisionNumber = shallowRef(0);
let nextRequest = 0;
let searchTimer: ReturnType<typeof setTimeout> | undefined;
let composing = false;
let compositionCommit: string | null = null;
const allOptions = computed<readonly T[]>(() =>
  props.groups.length
    ? props.groups.flatMap((group) => (group.disabled ? [] : group.options))
    : props.options,
);
const groupedOptions = computed(() =>
  props.groups.map((group) => ({
    group,
    options: group.disabled ? [] : filterOptions(group.options),
  })),
);
const visibleOptions = computed(() =>
  props.groups.length
    ? groupedOptions.value.flatMap((entry) => entry.options)
    : filterOptions(props.options),
);
const panelVisible = computed(
  () => props.typeahead && panelOpen.value && !isDisabled.value && !props.readonly,
);
const activeOptionId = computed(() =>
  activeIndex.value >= 0 && panelVisible.value && visibleOptions.value[activeIndex.value]
    ? optionId(activeIndex.value)
    : null,
);
function onInput(event: Event): void {
  if (isDisabled.value || props.readonly) return;
  const next = (event.target as HTMLInputElement).value;
  textDraft.value = next;
  activeIndex.value = -1;
  revisionNumber.value++;
  if (compositionMode && composing) return;
  if (compositionCommit === next) {
    compositionCommit = null;
    return;
  }
  compositionCommit = null;
  scheduleSuggestions(event);
}
function onCompositionStart(): void {
  if (!compositionMode || isDisabled.value || props.readonly) return;
  composing = true;
  compositionCommit = null;
}
function onCompositionEnd(event: Event): void {
  if (!compositionMode || !composing) return;
  composing = false;
  if (isDisabled.value || props.readonly) {
    compositionCommit = null;
    return;
  }
  const next = (event.target as HTMLInputElement).value;
  textDraft.value = next;
  activeIndex.value = -1;
  revisionNumber.value++;
  compositionCommit = next;
  if (hasSeparator(next)) commitDraft(event);
  else scheduleSuggestions(event);
}
function onPaste(event: ClipboardEvent): void {
  if (isDisabled.value || props.readonly || composing) return;
  const text = event.clipboardData?.getData('text') ?? '';
  const tokens = tokenize(text);
  if (!tokens.length) return;
  event.preventDefault();
  const result = resolveTokens(tokens);
  if (result.accepted.length) commit([...tags.value, ...result.accepted]);
  textDraft.value = '';
  activeIndex.value = -1;
  closePanel();
  announceResult(result.accepted.length, result.rejected.length);
  dispatch('pasteResult', { originalEvent: event, ...result });
}
function onKeyDown(event: KeyboardEvent): void {
  if (isDisabled.value || props.readonly || event.isComposing || composing) return;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    if (!panelVisible.value) requestSuggestions(event, 'query');
    const count = visibleOptions.value.length;
    if (count) {
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      activeIndex.value = (activeIndex.value + direction + count) % count;
    }
    event.preventDefault();
    return;
  }
  if (event.key === 'Escape') {
    closePanel();
    return;
  }
  if (event.key === 'Enter') {
    const option = visibleOptions.value[activeIndex.value];
    if (option !== undefined) selectOption(event, option);
    else commitDraft(event);
    event.preventDefault();
    return;
  }
  if (event.key === 'Backspace' && !textDraft.value && tags.value.length) {
    event.preventDefault();
    removeItem(event, tags.value.length - 1);
    return;
  }
  if (props.separators.includes(event.key)) {
    event.preventDefault();
    commitDraft(event);
  }
}
function onChipKeyDown(event: KeyboardEvent, index: number): void {
  if (isDisabled.value || props.readonly) return;
  if (event.key === 'Backspace' || event.key === 'Delete') {
    event.preventDefault();
    removeItem(event, index);
    return;
  }
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  const next = event.key === 'ArrowLeft' ? index - 1 : index + 1;
  if (next < 0 || next >= tags.value.length) {
    focusedChipIndex.value = -1;
    focusInput();
    return;
  }
  focusedChipIndex.value = next;
  removeButtons()[next]?.focus();
}
function onFocusIn(event: FocusEvent): void {
  if (isDisabled.value) return;
  const entering = !focusWithin.value;
  if (entering) {
    focusWithin.value = true;
    dispatch('focusEntered', event);
  }
  if (entering && props.completeOnFocus && props.typeahead) requestSuggestions(event, 'initial');
}
function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget;
  if (next instanceof Node && host.value!.contains(next)) return;
  const wasComposing = composing;
  cancelComposition();
  if (props.commitOnBlur && !wasComposing && !isDisabled.value && !props.readonly) commitDraft(event);
  closePanel();
  focusWithin.value = false;
  focusedChipIndex.value = -1;
  dispatch('touch');
  dispatch('focusLeft', event);
}
function selectOption(originalEvent: Event, option: T): void {
  if (isDisabled.value || props.readonly || optionIsDisabled(option)) return;
  const optionValue = optionValueOf(option);
  const result = resolveValues([{ token: optionLabelOf(option), value: optionValue }]);
  if (!result.accepted.length) {
    announceResult(0, result.rejected.length);
    return;
  }
  commit([...tags.value, ...result.accepted]);
  dispatch('optionActivated', {
    option,
    value: optionValue,
    source: originalEvent.type.startsWith('key') ? 'keyboard' : 'pointer',
    originalEvent,
  });
  textDraft.value = '';
  closePanel();
  liveMessage.value = `${optionLabelOf(option)} ${spanish ? 'añadido' : 'added'}`;
  focusInput();
}
function removeItem(originalEvent: Event, index: number): void {
  if (isDisabled.value || props.readonly) return;
  const current = tags.value;
  const removed = current[index];
  if (removed === undefined) return;
  commit(current.filter((_, itemIndex) => itemIndex !== index));
  dispatch('itemRemoved', { originalEvent, value: removed, index });
  liveMessage.value = `${itemLabel(removed)} ${spanish ? 'eliminado' : 'removed'}`;
  focusInput();
}
function reorder(from: number, to: number, originalEvent: Event = new Event('reorder')): void {
  if (isDisabled.value || props.readonly) return;
  const current = tags.value;
  if (from === to || from < 0 || to < 0 || from >= current.length || to >= current.length) return;
  const next = [...current];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved as V);
  commit(next);
  dispatch('itemReordered', { originalEvent, value: moved as V, from, to });
  liveMessage.value = `${itemLabel(moved as V)} ${spanish ? 'movido a la posición' : 'moved to position'} ${to + 1}`;
}
function clear(originalEvent: Event = new Event('clear')): void {
  if (isDisabled.value || props.readonly || !tags.value.length) return;
  const previousValue = [...tags.value];
  commit([]);
  textDraft.value = '';
  closePanel();
  dispatch('cleared', { originalEvent, previousValue });
  liveMessage.value = spanish ? 'Todas las etiquetas eliminadas' : 'All tags removed';
}
function reset(): void {
  clearSearchTimer();
  cancelComposition();
  textDraft.value = '';
  activeIndex.value = -1;
  focusedChipIndex.value = -1;
  liveMessage.value = '';
  closePanel();
}
function retrySuggestions(originalEvent: Event = new Event('retry')): void {
  requestSuggestions(originalEvent, 'retry');
}
function commitDraft(originalEvent: Event): void {
  if (isDisabled.value || props.readonly || composing) return;
  const tokens = tokenize(textDraft.value);
  if (!tokens.length) return;
  const result = resolveTokens(tokens);
  if (result.accepted.length) commit([...tags.value, ...result.accepted]);
  textDraft.value = '';
  activeIndex.value = -1;
  closePanel();
  announceResult(result.accepted.length, result.rejected.length);
}
function focus(options?: FocusOptions): void {
  if (isDisabled.value) return;
  inputElement.value?.focus(options);
}
function focusInput(): void {
  focus();
}
function itemLabel(value: V): string {
  const option = optionForValue(value);
  return option === null ? String(value ?? '') : optionLabelOf(option);
}
function itemTemplateContext(value: V, index: number): NeuInputTagsItemTemplateContext<T, V> {
  return {
    $implicit: value,
    value,
    option: optionForValue(value),
    index,
    onRemove: (event, itemIndex) => removeItem(event, itemIndex),
  };
}
function optionTemplateContext(option: T, index: number): NeuInputTagsOptionTemplateContext<T, V> {
  return { $implicit: option, option, value: optionValueOf(option), index };
}
function trackValue(index: number, value: V): unknown {
  return value ?? index;
}
function trackOption(index: number, option: T): unknown {
  return optionValueOf(option) ?? index;
}
function optionId(index: number): string {
  return `${panelId}-option-${index}`;
}
function optionIndex(option: T): number {
  return visibleOptions.value.indexOf(option);
}
function onOptionHover(option: T): void {
  if (!props.focusOnHover || optionIsDisabled(option)) return;
  const index = optionIndex(option);
  if (index >= 0) activeIndex.value = index;
}
function optionLabelOf(option: T): string {
  return resolveNeuOptionLabel(option, props.optionLabel);
}
function optionValueOf(option: T): V {
  return resolveNeuOptionValue<T, V>(option, props.optionValue);
}
function optionIsDisabled(option: T): boolean {
  return resolveNeuOptionDisabled(option, props.optionDisabled);
}
function isOptionSelected(option: T): boolean {
  return containsValue(optionValueOf(option));
}
function filterOptions(options: readonly T[]): readonly T[] {
  const query = props.normalizeToken(textDraft.value).toLocaleLowerCase();
  return options.filter(
    (option) =>
      !optionIsDisabled(option) &&
      (!query || optionLabelOf(option).toLocaleLowerCase().includes(query)) &&
      (props.allowDuplicates || !containsValue(optionValueOf(option))),
  );
}
function resolveTokens(tokens: readonly string[]): {
  accepted: readonly V[];
  rejected: readonly string[];
} {
  return resolveValues(
    tokens
      .map((token) => ({ token, value: valueFromToken(token) }))
      .filter((entry): entry is { token: string; value: V } => entry.value !== undefined),
    tokens,
  );
}
function resolveValues(
  entries: readonly { token: string; value: V }[],
  originalTokens: readonly string[] = entries.map((entry) => entry.token),
): { accepted: readonly V[]; rejected: readonly string[] } {
  const accepted: V[] = [];
  const rejected: string[] = originalTokens.filter(
    (token) => !entries.some((entry) => entry.token === token),
  );
  const limit = effectiveMaxItems();
  for (const entry of entries) {
    const duplicate =
      !props.allowDuplicates &&
      [...tags.value, ...accepted].some((candidate) => props.compareWith(candidate, entry.value));
    if (duplicate || (limit !== null && tags.value.length + accepted.length >= limit)) {
      rejected.push(entry.token);
      continue;
    }
    accepted.push(entry.value);
  }
  return { accepted, rejected };
}
function valueFromToken(token: string): V | undefined {
  const normalized = props.normalizeToken(token);
  if (!normalized) return undefined;
  const matched = allOptions.value.find(
    (option) => props.normalizeToken(optionLabelOf(option)) === normalized,
  );
  if (matched !== undefined && !optionIsDisabled(matched)) return optionValueOf(matched);
  const parser = props.textValue;
  if (parser) return parser(normalized) ?? undefined;
  if (allOptions.value.every((option) => typeof option === 'string')) return normalized as unknown as V;
  return undefined;
}
function optionForValue(value: V): T | null {
  return allOptions.value.find((option) => props.compareWith(optionValueOf(option), value)) ?? null;
}
function containsValue(value: V): boolean {
  return tags.value.some((candidate) => props.compareWith(candidate, value));
}
function tokenize(text: string): readonly string[] {
  const separators = props.separators.filter(Boolean);
  if (!separators.length) {
    const normalized = props.normalizeToken(text);
    return normalized ? [normalized] : [];
  }
  const expression = new RegExp(separators.map((separator) => escapeRegExp(separator)).join('|'), 'g');
  return text
    .split(expression)
    .map((token) => props.normalizeToken(token))
    .filter(Boolean);
}
function hasSeparator(text: string): boolean {
  return props.separators.some((separator) => separator && text.includes(separator));
}
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function effectiveMaxItems(): number | null {
  const max = props.maxItems;
  return max === null || !Number.isFinite(max) ? null : Math.max(0, max);
}
function commit(next: readonly V[]): void {
  model.value = [...next];
}
function scheduleSuggestions(originalEvent: Event): void {
  clearSearchTimer();
  if (!props.typeahead || textDraft.value.length < Math.max(0, props.minQueryLength)) {
    closePanel();
    return;
  }
  const revision = revisionNumber.value;
  searchTimer = setTimeout(
    () => {
      if (revision === revisionNumber.value) requestSuggestions(originalEvent, 'query');
    },
    Math.max(0, props.delay),
  );
}
function requestSuggestions(originalEvent: Event, reason: NeuOptionDataRequest['reason']): void {
  if (!props.typeahead || isDisabled.value || props.readonly) return;
  openPanel();
  const requestId = ++nextRequest;
  dispatch('suggestionsRequest', {
    requestId,
    queryRevision: revisionNumber.value,
    query: textDraft.value,
    reason,
  });
  if (props.autoOptionFocus && visibleOptions.value.length) activeIndex.value = 0;
  void originalEvent;
}
function openPanel(): void {
  if (panelOpen.value) return;
  panelOpen.value = true;
  dispatch('opened');
}
function closePanel(): void {
  // Closing must also cancel a queued query, even before the panel opens.
  clearSearchTimer();
  if (!panelOpen.value) return;
  panelOpen.value = false;
  activeIndex.value = -1;
  dispatch('closed');
}
function announceResult(accepted: number, rejected: number): void {
  if (spanish) {
    if (accepted && rejected)
      liveMessage.value = `${accepted} etiquetas añadidas, ${rejected} rechazadas`;
    else if (accepted) liveMessage.value = `${accepted} etiquetas añadidas`;
    else if (rejected) liveMessage.value = `${rejected} etiquetas rechazadas`;
    return;
  }
  if (accepted && rejected) liveMessage.value = `${accepted} tags added, ${rejected} rejected`;
  else if (accepted) liveMessage.value = `${accepted} tags added`;
  else if (rejected) liveMessage.value = `${rejected} tags rejected`;
}
function removeButtons(): readonly HTMLButtonElement[] {
  return Array.from(host.value!.querySelectorAll<HTMLButtonElement>('.neu-input-tags__remove'));
}
function clearSearchTimer(): void {
  if (searchTimer === undefined) return;
  clearTimeout(searchTimer);
  searchTimer = undefined;
}
function cancelComposition(): void {
  composing = false;
  compositionCommit = null;
}
watch(
  () => props.disabled || props.readonly,
  (blocked) => {
    if (blocked) closePanel();
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  cancelComposition();
  clearSearchTimer();
});
onMounted(() => {
  if (props.autofocus && !isDisabled.value) inputElement.value?.focus();
});
defineExpose({
  draft: textDraft,
  panelOpen,
  activeIndex,
  liveMessage,
  effectiveInputId,
  panelId,
  hintId,
  isDisabled,
  effectiveDescribedBy,
  hostClasses,
  allOptions,
  groupedOptions,
  availableOptions: visibleOptions,
  panelVisible,
  activeOptionId,
  onInput,
  onCompositionStart,
  onCompositionEnd,
  onPaste,
  onKeyDown,
  onChipKeyDown,
  onFocusIn,
  onFocusOut,
  selectOption,
  removeItem,
  reorder,
  clear,
  reset,
  retrySuggestions,
  commitDraft,
  focus,
  focusInput,
  itemLabel,
  itemTemplateContext,
  optionTemplateContext,
  trackValue,
  trackOption,
  optionId,
  optionIndex,
  onOptionHover,
  optionLabelOf,
  optionValueOf,
  optionIsDisabled,
  isOptionSelected,
});
</script>
<template>
  <neu-input-tags
    ref="host"
    :class="hostClasses"
    :hidden="hidden"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
    ><template v-if="label"
      ><label class="neu-input-tags__label" :for="effectiveInputId">{{ label }}</label></template
    ><div class="neu-input-tags__control" @click="focusInput()"
      ><template v-for="(item, index) in tags" :key="trackValue(index, item) as PropertyKey"
        ><span class="neu-input-tags__item"
          ><template v-if="$slots.item"
            ><slot name="item" v-bind="itemTemplateContext(item, index)" /></template
          ><template v-else
            ><span class="neu-input-tags__item-label">{{ itemLabel(item) }}</span
            ><button
              type="button"
              class="neu-input-tags__remove"
              :disabled="isDisabled || readonly"
              :aria-label="removeLabel + ' ' + itemLabel(item)"
              @click="removeItem($event, index)"
              @keydown="onChipKeyDown($event, index)"
              ><template v-if="$slots.removeIcon"><slot name="removeIcon" /></template
              ><template v-else>{{ ' × ' }}</template></button
            ></template
          ></span
        ></template
      ><input
        class="neu-input-tags__input"
        type="text"
        role="combobox"
        :id="effectiveInputId"
        v-bind="{ '^autocomplete': autocomplete || null }"
        :placeholder="tags.length ? '' : placeholder"
        v-live-value="textDraft"
        :disabled="isDisabled"
        :readonly="readonly"
        :required="required && tags.length === 0"
        :minlength="minlength ?? undefined"
        :maxlength="maxlength ?? undefined"
        :title="title || undefined"
        :name="name || undefined"
        :tabindex="tabindex ?? undefined"
        :aria-label="ariaLabel || (label || ariaLabelledBy ? undefined : placeholder)"
        :aria-labelledby="ariaLabelledBy || undefined"
        :aria-describedby="effectiveDescribedBy ?? undefined"
        :aria-required="ariaRequired || required ? 'true' : undefined"
        :aria-invalid="invalid ? 'true' : undefined"
        :aria-expanded="panelVisible"
        :aria-controls="panelVisible ? panelId : undefined"
        :aria-activedescendant="activeOptionId ?? undefined"
        :aria-busy="pending || loading ? 'true' : undefined"
        @select="$event.stopPropagation()"
        @compositionstart="onCompositionStart()"
        @compositionend="onCompositionEnd($event)"
        @input="onInput($event)"
        @keydown="onKeyDown($event)"
        @paste="onPaste($event)"
        ref="inputElement" /></div
    ><template v-if="panelVisible"
      ><div class="neu-input-tags__panel" :style="{ 'max-height': scrollHeight }"
        ><template v-if="$slots.header"><slot name="header" /></template
        ><div
          class="neu-input-tags__options"
          role="listbox"
          :id="panelId"
          :aria-label="label || ariaLabel || placeholder"
          :aria-busy="loading ? 'true' : undefined"
          ><template v-if="groups.length"
            ><template v-for="(entry, $index) in groupedOptions" :key="entry.group.label"
              ><div class="neu-input-tags__group" role="presentation"
                ><template v-if="$slots.group"
                  ><slot
                    name="group"
                    v-bind="{ $implicit: entry.group, group: entry.group }" /></template
                ><template v-else>{{ ' ' }}{{ entry.group.label }}{{ ' ' }}</template></div
              ><template
                v-for="(option, $index) in entry.options"
                :key="trackOption($index, option) as PropertyKey"
                ><button
                  type="button"
                  class="neu-input-tags__option"
                  role="option"
                  :id="optionId(optionIndex(option))"
                  :aria-selected="isOptionSelected(option)"
                  :disabled="optionIsDisabled(option)"
                  :class="{
                    'neu-input-tags__option--active': activeIndex === optionIndex(option),
                    'neu-input-tags__option--disabled': optionIsDisabled(option),
                  }"
                  @mouseenter="onOptionHover(option)"
                  @mousedown="$event.preventDefault()"
                  @click="selectOption($event, option)"
                  ><template v-if="$slots.option"
                    ><slot
                      name="option"
                      v-bind="optionTemplateContext(option, optionIndex(option))" /></template
                  ><template v-else>{{ ' ' }}{{ optionLabelOf(option) }}{{ ' ' }}</template></button
                ></template
              ></template
            ></template
          ><template v-else
            ><template
              v-for="(option, index) in visibleOptions"
              :key="trackOption(index, option) as PropertyKey"
              ><button
                type="button"
                class="neu-input-tags__option"
                role="option"
                :id="optionId(index)"
                :aria-selected="isOptionSelected(option)"
                :disabled="optionIsDisabled(option)"
                :class="{
                  'neu-input-tags__option--active': activeIndex === index,
                  'neu-input-tags__option--disabled': optionIsDisabled(option),
                }"
                @mouseenter="onOptionHover(option)"
                @mousedown="$event.preventDefault()"
                @click="selectOption($event, option)"
                ><template v-if="$slots.option"
                  ><slot name="option" v-bind="optionTemplateContext(option, index)" /></template
                ><template v-else>{{ ' ' }}{{ optionLabelOf(option) }}{{ ' ' }}</template></button
              ></template
            ></template
          ></div
        ><template v-if="!loading && visibleOptions.length === 0"
          ><div class="neu-input-tags__empty" role="status">{{ emptyMessage }}</div></template
        ><template v-if="$slots.footer"><slot name="footer" /></template></div></template
    ><template v-if="hint"
      ><div class="neu-input-tags__hint" :id="hintId">{{ hint }}</div></template
    ><span class="neu-input-tags__live" role="status" aria-live="polite">{{
      liveMessage
    }}</span></neu-input-tags
  >
</template>
<style lang="scss" src="./neu-input-tags.component.scss"></style>
