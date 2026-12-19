<script setup lang="ts">
import { computed, watch, inject, ref, shallowRef } from 'vue';
import { vTextValue } from '../internal/native-state';
import { NEURAL_LOCALE } from '../foundation/locale';
import { useNeuId } from '../internal/id';

import { isMentionValue, mentionToken } from './neu-mention-token';
import type { NeuMentionSuggestion } from './types';
const inputId = useNeuId('neu-mention-');
const defaultSuggestionsLabel = inject(NEURAL_LOCALE, 'en').toLowerCase().startsWith('es')
  ? 'Sugerencias de menciones'
  : 'Mention suggestions';
const textarea = ref<HTMLTextAreaElement>();
const props = withDefaults(
  defineProps<{
    suggestionsLabel?: string;
    label: string;
    suggestions?: readonly NeuMentionSuggestion[];
    disabled?: boolean;
    readonly?: boolean;
    required?: boolean;
    invalid?: boolean;
  }>(),
  { suggestions: () => [], disabled: false, readonly: false, required: false, invalid: false },
);
const dispatch = defineEmits<{
  queryChange: [string | null];
  suggestionSelected: [NeuMentionSuggestion];
  touch: [];
}>();
const model = defineModel<string>('value', { default: '' });
const activeToken = shallowRef<ReturnType<typeof mentionToken>>(null);
const activeIndex = shallowRef(0);
let dismissedToken: ReturnType<typeof mentionToken> = null;
let composing = false;
const listId = inputId + '-suggestions';
const matching = computed(() => {
  const token = activeToken.value;
  if (!token || props.disabled || props.readonly) return [];
  const normalized = token.query.toLowerCase();
  const unique = new Set<string>();
  return props.suggestions.filter((item) => {
    if (!isMentionValue(item.value) || !item.label.trim() || unique.has(item.value)) return false;
    if (
      !item.value.toLowerCase().startsWith(normalized) &&
      !item.label.toLowerCase().startsWith(normalized)
    )
      return false;
    unique.add(item.value);
    return true;
  });
});
const activeOption = computed(() => Math.min(activeIndex.value, matching.value.length - 1));
function focus(options?: FocusOptions): void {
  textarea.value!.focus(options);
}
function reset(): void {
  composing = false;
  dismiss();
}
function handleInput(event: Event): void {
  if (composing || (event as InputEvent).isComposing || props.disabled || props.readonly) return;
  const field = textarea.value!;
  model.value = field.value;
  readCaret();
}
function readCaret(fromSelectionChange = false): void {
  if (composing || props.disabled || props.readonly) return;
  if (!fromSelectionChange) dismissedToken = null;
  const field = textarea.value!;
  const next = mentionToken(field.value, field.selectionStart, field.selectionEnd);
  const previous = activeToken.value;
  const last = previous ?? dismissedToken;
  if (next?.start === last?.start && next?.end === last?.end && next?.query === last?.query) return;
  dismissedToken = null;
  activeToken.value = next;
  if (previous?.query !== next?.query || previous?.start !== next?.start) {
    activeIndex.value = 0;
    dispatch('queryChange', next?.query ?? null);
  }
}
function startComposition(): void {
  composing = true;
  dismiss();
}
function endComposition(event: Event): void {
  if (!composing) return;
  composing = false;
  handleInput(event);
}
function blur(): void {
  composing = false;
  dismiss();
  dispatch('touch');
}
function dismiss(rememberSelection = false): void {
  const token = activeToken.value;
  dismissedToken = rememberSelection ? token : null;
  if (!token) return;
  activeToken.value = null;
  activeIndex.value = 0;
  dispatch('queryChange', null);
}
function onKeydown(event: KeyboardEvent): void {
  if (composing || event.isComposing) return;
  if (event.key === 'Escape' && activeToken.value) {
    event.preventDefault();
    event.stopPropagation();
    dismiss(true);
    return;
  }

  const items = matching.value;
  if (!items.length || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const active = activeOption.value;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    const index = (active + step + items.length) % items.length;
    activeIndex.value = index;
    textarea
      .value!.ownerDocument.getElementById(listId + '-' + index)
      ?.scrollIntoView?.({ block: 'nearest' });
  } else if (event.key === 'Enter') {
    event.preventDefault();
    choose(items[active]);
  }
}
function onKeyup(event: KeyboardEvent): void {
  if (
    ['ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key) ||
    ((event.key === 'ArrowUp' || event.key === 'ArrowDown') &&
      (!matching.value.length || event.shiftKey))
  )
    readCaret();
}
function choose(item: NeuMentionSuggestion): void {
  const field = textarea.value!;
  const active = activeToken.value;
  const current = mentionToken(field.value, field.selectionStart, field.selectionEnd);
  if (
    !active ||
    !current ||
    current.start !== active.start ||
    current.query !== active.query ||
    !matching.value.includes(item)
  )
    return;
  const remaining = field.value.slice(current.end);
  const suffix = remaining && /^[\s.,!?;:)\]}]/.test(remaining) ? '' : ' ';
  const insertion = '@' + item.value + suffix;
  field.setRangeText(insertion, current.start, current.end, 'end');
  model.value = field.value;
  dismiss();
  dispatch('suggestionSelected', item);
}
watch([() => props.disabled, () => props.readonly, activeToken], ([disabled, readonly, token]) => {
  if ((disabled || readonly) && token) dismiss();
});
defineExpose({ focus, reset });
</script>
<template>
  <neu-mention
    ><label class="neu-mention__label" :for="inputId">{{ label }}</label
    ><textarea
      class="neu-mention__field"
      rows="4"
      :id="inputId"
      ref="textarea"
      v-text-value="model"
      :disabled="disabled"
      :readOnly="readonly"
      :required="required"
      :aria-invalid="invalid ? 'true' : undefined"
      :aria-autocomplete="disabled || readonly ? undefined : 'list'"
      :aria-controls="matching.length ? listId : undefined"
      :aria-activedescendant="activeOption >= 0 ? listId + '-' + activeOption : undefined"
      @input="handleInput($event)"
      @click="readCaret()"
      @select="readCaret(true)"
      @keydown="onKeydown($event)"
      @keyup="onKeyup($event)"
      @compositionstart="startComposition()"
      @compositionend="endComposition($event)"
      @blur="blur()"
    /><template v-if="matching.length"
      ><ul
        class="neu-mention__suggestions"
        role="listbox"
        :id="listId"
        :aria-label="suggestionsLabel ?? defaultSuggestionsLabel"
        ><template v-for="(item, index) in matching" :key="item.value"
          ><li
            class="neu-mention__option"
            role="option"
            :id="listId + '-' + index"
            :aria-selected="index === activeOption"
            @pointerdown="$event.preventDefault()"
            @mousedown="$event.preventDefault()"
            @click="choose(item)"
            >{{ item.label }}</li
          ></template
        ></ul
      ></template
    ></neu-mention
  >
</template>
<style scoped lang="scss" src="./neu-mention.component.scss"></style>
