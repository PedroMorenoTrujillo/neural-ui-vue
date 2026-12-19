<script setup lang="ts">
import { computed, ref, watch, nextTick, shallowRef } from 'vue';
const props = withDefaults(
  defineProps<{
    welcomeMessage?: string;
    prompt?: string;
    response?: string;
    ariaLabel?: string;
    inputAriaLabel?: string;
    disabled?: boolean;
    readonly?: boolean;
    output?: readonly NeuTerminalLine[];
  }>(),
  { welcomeMessage: '', prompt: '$', ariaLabel: 'Terminal', inputAriaLabel: 'Terminal command' },
);
import { vLiveValue } from '../internal/native-state';
import type { NeuTerminalLine, NeuTerminalCommand } from './types';
const emit = defineEmits<{ commandSubmit: [NeuTerminalCommand] }>();
const localEntries = shallowRef<LocalEntry[]>([]),
  terminal = ref<HTMLElement>(),
  commandInput = ref<HTMLInputElement>();
const externalLines = computed(() => props.output ?? []);
const entries = computed<TerminalEntry[]>(() => {
  const external = externalLines.value;
  const local = localEntries.value;
  const projected: TerminalEntry[] = [];
  let localIndex = 0;
  for (let index = 0; index <= external.length; index++) {
    while (localIndex < local.length && local[localIndex].afterOutput <= index) {
      projected.push(local[localIndex++]);
    }
    if (index < external.length) {
      const line = external[index];
      projected.push({
        id: -index - 1,
        type: 'output',
        text: line.text,
        kind: line.kind ?? 'output',
      });
    }
  }
  while (localIndex < local.length) projected.push(local[localIndex++]);
  return projected;
});
const draft = ref('');
let history: string[] = [];
let historyIndex = -1;

let isComposing = false;
let nextId = 0;
function onKeydown(event: KeyboardEvent): void {
  if (isComposing || event.isComposing || event.keyCode === 229) return;
  if (event.key === 'Enter') {
    event.preventDefault();
    submit();
    return;
  }
  if (event.key === 'ArrowUp') {
    event.preventDefault();
    selectHistory(-1);
    return;
  }
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    selectHistory(1);
  }
}

function onCompositionStart(): void {
  isComposing = true;
}

function onCompositionEnd(): void {
  isComposing = false;
}

function submit(): void {
  if (props.disabled || props.readonly || isComposing) return;
  const command = draft.value.trim();
  if (!command) return;
  localEntries.value = [
    ...localEntries.value,
    { id: ++nextId, type: 'command', text: command, afterOutput: externalLines.value.length },
  ];
  history.push(command);
  historyIndex = history.length;
  draft.value = '';
  emit('commandSubmit', { command });
  scrollToEnd();
}

function appendOutput(text: string, kind: NeuTerminalLine['kind'] = 'output'): void {
  localEntries.value = [
    ...localEntries.value,
    { id: ++nextId, type: 'output', text, kind, afterOutput: externalLines.value.length },
  ];
  scrollToEnd();
}

function clear(): void {
  localEntries.value = [];
}

function focusInput(): void {
  if (!props.disabled) commandInput.value?.focus();
}

function selectHistory(direction: -1 | 1): void {
  if (!history.length) return;
  historyIndex = Math.max(0, Math.min(history.length, historyIndex + direction));
  draft.value = history[historyIndex] ?? '';
}

interface TerminalEntry {
  id: number;
  type: 'command' | 'output';
  text: string;
  kind?: NeuTerminalLine['kind'];
}

interface LocalEntry extends TerminalEntry {
  afterOutput: number;
}
function scrollToEnd() {
  nextTick(() => {
    const el = terminal.value;
    if (el) el.scrollTop = el.scrollHeight;
  });
}
watch(
  externalLines,
  (lines, old) => {
    if (!lines.length && old?.length) clear();
    scrollToEnd();
  },
  { immediate: true },
);
watch(
  () => props.response,
  (r) => {
    if (r && localEntries.value.some((e) => e.type === 'command')) appendOutput(r);
  },
);
defineExpose({
  entries,
  draft,
  commandInput,
  submit,
  appendOutput,
  clear,
  focusInput,
  onKeydown,
  onCompositionStart,
  onCompositionEnd,
});
</script>
<template>
  <neu-terminal class="neu-terminal-host"
    ><section ref="terminal" class="neu-terminal" :aria-label="ariaLabel" @click="focusInput"
      ><p v-if="welcomeMessage" class="neu-terminal__welcome">{{ welcomeMessage }}</p
      ><div class="neu-terminal__transcript" role="log" aria-live="polite" aria-relevant="additions text"
        ><template v-for="entry in entries" :key="entry.id"
          ><div v-if="entry.type === 'command'" class="neu-terminal__command"
            ><span class="neu-terminal__prompt">{{ prompt }}</span
            ><span>{{ entry.text }}</span></div
          ><div v-else class="neu-terminal__output" :class="'neu-terminal__output--' + entry.kind">{{
            ' ' + entry.text + ' '
          }}</div></template
        ></div
      ><div class="neu-terminal__input-row"
        ><span class="neu-terminal__prompt" aria-hidden="true">{{ prompt }}</span
        ><input
          ref="commandInput"
          class="neu-terminal__input"
          type="text"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          :disabled="disabled"
          :readonly="readonly"
          :aria-label="inputAriaLabel"
          v-live-value="draft"
          @input="draft = ($event.target as HTMLInputElement).value"
          @compositionstart="onCompositionStart"
          @compositionend="onCompositionEnd"
          @keydown="onKeydown" /></div></section
  ></neu-terminal>
</template>
<style lang="scss" src="./neu-terminal.component.scss"></style>
