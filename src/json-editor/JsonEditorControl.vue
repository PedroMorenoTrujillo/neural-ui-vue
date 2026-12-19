<script setup lang="ts">
import { computed, ref, inject, watch, shallowRef } from 'vue';
const props = withDefaults(
  defineProps<{ label?: string; rows?: number; readonly?: boolean; validate?: Validator }>(),
  { rows: 9 },
);
import { NEURAL_LOCALE } from '../foundation/locale';
import NeuButton from '../button/ButtonControl.vue';
const es = inject(NEURAL_LOCALE, 'en').toLowerCase().startsWith('es');
import NeuTextarea from '../textarea/TextareaControl.vue';
type Validator = (data: unknown) => string | null;
const value = defineModel<string>('value', { default: '{}' });
const emit = defineEmits<{ committed: [unknown] }>();
const keysPath = shallowRef<readonly string[]>([]);
watch(value, () => {
  keysPath.value = [];
});
function parse(text: string): { ok: true; data: unknown } | { ok: false } {
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}
function nodeAt(root: unknown, keys: readonly string[]): unknown {
  let node = root;
  for (const key of keys) {
    if (node === null || typeof node !== 'object' || !Object.hasOwn(node, key)) return undefined;
    node = (node as Record<string, unknown>)[key];
  }
  return node;
}
const pointer = computed(() =>
  keysPath.value.map((k) => '/' + k.replaceAll('~', '~0').replaceAll('/', '~1')).join(''),
);
const node = computed(() => {
  const root = parse(value.value);
  return root.ok ? nodeAt(root.data, keysPath.value) : undefined;
});
const original = computed(() =>
  keysPath.value.length ? JSON.stringify(node.value, null, 2) : value.value,
);
const draft = ref(original.value);
watch(original, (v) => {
  draft.value = v;
});
const dirty = computed(() => draft.value !== original.value);
const parsed = computed(() => parse(draft.value));
const keys = computed(() => {
  const n = node.value;
  return n && typeof n === 'object' ? Object.keys(n) : [];
});
const candidate = computed(() => {
  const part = parsed.value;
  const path = keysPath.value;
  if (!part.ok || !path.length) return part;
  const root = parse(value.value);
  if (!root.ok) return root;
  const parent = nodeAt(root.data, path.slice(0, -1));
  const key = path[path.length - 1];
  if (!parent || typeof parent !== 'object' || !Object.hasOwn(parent, key))
    return { ok: false } as const;
  (parent as Record<string, unknown>)[key] = part.data;
  return root;
});
const problem = computed(() => {
  const result = candidate.value;
  if (!result.ok) return es ? 'JSON no válido. Revisa la sintaxis.' : 'Invalid JSON. Check the syntax.';
  try {
    return props.validate?.(result.data) ?? '';
  } catch {
    return es ? 'No se ha podido validar el documento.' : 'Unable to validate the document.';
  }
});
function up(): void {
  if (!dirty.value) keysPath.value = keysPath.value.slice(0, -1);
}
function enter(key: string): void {
  if (!dirty.value) keysPath.value = [...keysPath.value, key];
}
function format(): void {
  const part = parsed.value;
  if (part.ok && !props.readonly) draft.value = JSON.stringify(part.data, null, 2);
}
function apply(): void {
  const next = candidate.value;
  if (props.readonly || !next.ok || problem.value || !dirty.value) return;
  value.value = keysPath.value.length ? JSON.stringify(next.data, null, 2) : draft.value;
  keysPath.value = [];
  draft.value = value.value;
  emit('committed', next.data);
}
</script>
<template>
  <neu-json-editor
    ><div class="tree"
      ><div class="path"
        ><template v-if="keysPath.length"
          ><NeuButton
            :aria-label="es ? 'Subir un nivel' : 'Up one level'"
            :disabled="dirty"
            @click="up"
            size="sm"
            tone="neutral"
            variant="ghost"
            v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
            ><svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M19 12H5m7-7-7 7 7 7" /></svg></NeuButton
          ><code>{{ pointer }}</code></template
        ><template v-else
          ><svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M9 4H5v6l-2 2 2 2v6h4m6-16h4v6l2 2-2 2v6h-4" /></svg
          ><strong>{{ es ? 'Documento' : 'Document' }}</strong></template
        ></div
      ><div v-if="keys.length" class="keys"
        ><NeuButton
          v-for="key in keys"
          :key="key"
          :disabled="dirty"
          @click="enter(key)"
          size="sm"
          variant="ghost"
          v-bind="{ '^size': 'sm', '^variant': 'ghost' }"
          >{{ ' ' + (key || '""')
          }}<svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="m9 6 6 6-6 6" /></svg></NeuButton></div></div
    ><NeuTextarea
      :label="label ?? (es ? 'Contenido JSON' : 'JSON content')"
      :rows="rows"
      :readonly="readonly"
      v-model:value="draft"
      :invalid="!!problem"
      :error-message="problem"
    /><div v-if="!readonly" class="actions"
      ><NeuButton
        :disabled="!parsed.ok"
        @click="format"
        size="sm"
        tone="neutral"
        variant="outline"
        v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'outline' }"
        ><svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M4 5h16M8 10h12M8 15h12M4 20h16" /></svg
        >{{ ' ' + (es ? 'Formatear' : 'Format') + ' ' }}</NeuButton
      ><NeuButton
        v-if="dirty"
        @click="draft = original"
        size="sm"
        tone="neutral"
        variant="ghost"
        v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
        >{{ ' ' + (es ? 'Descartar' : 'Discard') + ' ' }}</NeuButton
      ><NeuButton :disabled="!!problem || !dirty" @click="apply" size="sm" v-bind="{ '^size': 'sm' }">{{
        ' ' + (es ? 'Aplicar cambios' : 'Apply changes') + ' '
      }}</NeuButton></div
    ></neu-json-editor
  >
</template>
<style scoped src="./json-editor.css"></style>
