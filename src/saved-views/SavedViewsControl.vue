<script setup lang="ts" generic="T">
import { computed, ref, inject } from 'vue';
const props = defineProps<{ value: T; label?: string; disabled?: boolean; shareable?: boolean }>();
import { NEURAL_LOCALE } from '../foundation/locale';
import NeuButton from '../button/ButtonControl.vue';
const es = inject(NEURAL_LOCALE, 'en').toLowerCase().startsWith('es');
import NeuInput from '../input/InputControl.vue';
import type { NeuSavedView } from './types';
const views = defineModel<readonly NeuSavedView<T>[]>('views', { default: () => [] });
const emit = defineEmits<{ applied: [NeuSavedView<T>]; shared: [NeuSavedView<T>] }>();
const name = ref('');
const duplicate = computed(() =>
  views.value.some((v) => v.name.trim().toLowerCase() === name.value.trim().toLowerCase()),
);
function save() {
  const trimmed = name.value.trim();
  if (!trimmed || props.disabled || duplicate.value) return;
  views.value = [...views.value, { name: trimmed, value: props.value }];
  name.value = '';
}
function remove(index: number) {
  if (!props.disabled) views.value = views.value.filter((_, i) => i !== index);
}
</script>
<template>
  <neu-saved-views
    ><div class="row"
      ><NeuInput
        :floating-label="false"
        :label="label ?? (es ? 'Nombre de la vista' : 'View name')"
        v-model:value="name"
        @keydown.enter.prevent="save"
        :disabled="disabled"
      /><NeuButton :disabled="disabled || !name.trim() || duplicate" @click="save">{{
        ' ' + (es ? 'Guardar vista' : 'Save view') + ' '
      }}</NeuButton></div
    ><span v-if="duplicate" role="status">{{
      es ? 'Ese nombre ya existe.' : 'This name is in use.'
    }}</span
    ><div v-for="(view, i) in views" :key="i" class="view"
      ><NeuButton
        :disabled="disabled"
        @click="emit('applied', view)"
        variant="ghost"
        v-bind="{ '^variant': 'ghost' }"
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
          <path d="M6 4h12v17l-6-4-6 4z" /></svg
        >{{ view.name + ' ' }}</NeuButton
      ><NeuButton
        v-if="shareable"
        :disabled="disabled"
        :title="es ? 'Compartir vista' : 'Share view'"
        :aria-label="(es ? 'Compartir ' : 'Share ') + view.name"
        @click="emit('shared', view)"
        variant="ghost"
        v-bind="{ '^variant': 'ghost' }"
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
          <path d="M12 15V3m-5 5 5-5 5 5M5 11H3v10h18V11h-2" /></svg></NeuButton
      ><NeuButton
        :disabled="disabled"
        :title="es ? 'Eliminar vista' : 'Remove view'"
        :aria-label="(es ? 'Eliminar ' : 'Remove ') + view.name"
        @click="remove(i)"
        variant="ghost"
        v-bind="{ '^variant': 'ghost' }"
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
          <path d="M4 6h16M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7" /></svg></NeuButton></div
  ></neu-saved-views>
</template>
<style scoped src="./saved-views.css"></style>
