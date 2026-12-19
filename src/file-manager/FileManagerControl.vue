<script setup lang="ts">
import { shallowRef, computed, inject, ref, nextTick } from 'vue';
import { NEURAL_LOCALE } from '../foundation/locale';
import NeuButton from '../button/ButtonControl.vue';
import NeuInput from '../input/InputControl.vue';
import NeuUploader from '../uploader/UploaderControl.vue';
import NeuDataView from '../data-view/DataViewControl.vue';
import type { NeuFileEntry, NeuFileRequest } from './types';
const es = inject(NEURAL_LOCALE, 'en-US').toLowerCase().startsWith('es');
const host = ref<HTMLElement>();
const folderId = defineModel<string | null>('folderId', { default: null });
const props = withDefaults(
  defineProps<{ entries: readonly NeuFileEntry[]; readonly?: boolean; rootLabel?: string }>(),
  { readonly: false },
);
const dispatch = defineEmits<{ request: [NeuFileRequest] }>();
const rootLabel = computed(() => props.rootLabel ?? (es ? 'Archivos' : 'Files'));
const trail = computed(() => {
  const byId = new Map(props.entries.map((item) => [item.id, item]));
  const seen = new Set<string>();
  const path: NeuFileEntry[] = [];
  let id = folderId.value;
  while (id !== null) {
    const current = byId.get(id);
    if (!current || current.kind !== 'folder' || seen.has(id)) return [];
    seen.add(id);
    path.push(current);
    id = current.parentId;
  }
  return path.reverse();
});
const parent = computed(() => trail.value.at(-1)?.id ?? null);
function folderKey(id: string | null): string {
  return id === null ? 'root' : 'folder:' + id;
}
const writable = computed(() => !props.readonly && !trail.value.some((folder) => folder.readonly));
const children = computed(() => props.entries.filter((entry) => entry.parentId === parent.value));
const operation = shallowRef<{
  kind: 'create' | 'rename' | 'remove' | 'upload';
  id?: string;
  parent: string | null;
} | null>(null);
const task = computed(() => (operation.value?.parent === parent.value ? operation.value?.kind : null));
const selected = computed(() => children.value.find((entry) => entry.id === operation.value?.id));
const draftName = shallowRef('');
const files = shallowRef<readonly File[]>([]);
const nameError = computed(() => {
  const value = draftName.value.trim();
  if (!value || value === '.' || value === '..' || /[\\/\u0000-\u001f]/.test(value))
    return es ? 'Nombre no válido' : 'Invalid name';
  if (
    children.value.some(
      (e) => e.id !== selected.value?.id && e.name.toLowerCase() === value.toLowerCase(),
    )
  ) {
    return es ? 'Este nombre ya existe' : 'Name already in use';
  }
  return '';
});
const canSubmit = computed(() => {
  if (!writable.value) return false;
  switch (task.value) {
    case 'create':
      return !nameError.value;
    case 'upload':
      return !!files.value.length;
    case 'rename':
      return !!selected.value && !selected.value?.readonly && !nameError.value;
    case 'remove':
      return !!selected.value && !selected.value?.readonly;
    default:
      return false;
  }
});
function open(entry: NeuFileEntry): void {
  if (entry.kind === 'folder') navigate(entry.id);
  else dispatch('request', { kind: 'open', entry });
}
function navigate(id: string | null): void {
  reset();
  folderId.value = id;
}
let origin: HTMLElement | null = null;
function begin(
  kind: 'create' | 'rename' | 'remove' | 'upload',
  entry?: NeuFileEntry,
  event?: Event,
): void {
  origin = null;
  reset();
  origin = event?.currentTarget as HTMLElement | null;
  draftName.value = entry?.name ?? '';
  operation.value = { kind, id: entry?.id, parent: parent.value };
  nextTick(() => {
    const editor = host.value?.querySelector('.editor');
    const control =
      kind === 'remove' ? '.actions button:last-child' : 'input:not([type=file]), button:enabled';
    editor?.querySelector<HTMLElement>(control)?.focus();
  });
}
function submit(): void {
  if (!canSubmit.value) return;
  const name = draftName.value.trim();
  const parentId = parent.value;
  const entry = selected.value;
  switch (task.value) {
    case 'create':
      dispatch('request', { kind: 'create', parentId, name });
      break;
    case 'upload':
      dispatch('request', { kind: 'upload', parentId, files: files.value });
      break;
    case 'remove':
      if (entry) dispatch('request', { kind: 'remove', entry });
      break;
    case 'rename':
      if (entry) dispatch('request', { kind: 'rename', entry, name });
      break;
  }
  reset();
}
function reset(): void {
  const opener = origin;
  origin = null;
  operation.value = null;
  draftName.value = '';
  files.value = [];
  if (opener) {
    nextTick(() => {
      if (task.value) return;
      const fallback = host.value?.querySelector<HTMLElement>(':scope > .actions button, nav button');
      (opener.isConnected ? opener : fallback)?.focus();
    });
  }
}
</script>
<template>
  <neu-file-manager ref="host"
    ><nav :aria-label="rootLabel"
      ><NeuButton variant="ghost" type="button" @click="navigate(null)" v-bind="{ '^variant': 'ghost' }"
        >{{ ' ' }}{{ rootLabel }}{{ ' ' }}</NeuButton
      ><template v-for="folder in trail" :key="folder.id"
        ><span aria-hidden="true">/</span
        ><NeuButton
          variant="ghost"
          type="button"
          @click="navigate(folder.id)"
          v-bind="{ '^variant': 'ghost' }"
          >{{ ' ' }}{{ folder.name }}{{ ' ' }}</NeuButton
        ></template
      ></nav
    ><template v-if="writable"
      ><div class="actions"
        ><NeuButton type="button" @click="begin('create', undefined, $event)"
          >{{ ' ' }}{{ es ? 'Nueva carpeta' : 'New folder' }}{{ ' ' }}</NeuButton
        ><NeuButton
          type="button"
          variant="outline"
          @click="begin('upload', undefined, $event)"
          v-bind="{ '^variant': 'outline' }"
          >{{ ' ' }}{{ es ? 'Subir archivos' : 'Upload files' }}{{ ' ' }}</NeuButton
        ></div
      ><template v-if="task"
        ><div class="editor" @keydown.esc="reset()"
          ><template v-if="task === 'upload'"
            ><NeuUploader
              :label="es ? 'Archivos' : 'Files'"
              :value="files"
              :chooseLabel="es ? 'Elegir archivos' : 'Choose files'"
              :fileCountSingularLabel="es ? 'archivo' : 'file'"
              :fileCountPluralLabel="es ? 'archivos' : 'files'"
              :dropzoneLabel="es ? 'Suelta aquí los archivos' : 'Drop files here'"
              :duplicateFileMessage="
                es ? 'Este archivo ya está en la lista.' : 'This file is already listed.'
              "
              :clearLabel="es ? 'Borrar' : 'Clear'"
              :placeholder="es ? 'Arrastra o elige archivos.' : 'Drop or choose files.'"
              :showProgress="false"
              :listAriaLabel="es ? 'Archivos' : 'Files'"
              :removeAriaLabel="es ? 'Quitar' : 'Remove'"
              @update:value="files = $event" /></template
          ><template v-else-if="task === 'remove'"
            ><strong
              >{{ es ? '¿Eliminar este elemento?' : 'Remove this item?' }}{{ ' '
              }}{{ selected?.name }}</strong
            ></template
          ><template v-else
            ><NeuInput
              :floatingLabel="false"
              :label="es ? 'Nombre' : 'Name'"
              :value="draftName"
              :invalid="!!draftName && !!nameError"
              :errorMessage="nameError"
              @update:value="draftName = $event" /></template
          ><div class="actions"
            ><NeuButton type="button" :disabled="!canSubmit" @click="submit()"
              >{{ ' ' }}{{ es ? 'Confirmar' : 'Confirm' }}{{ ' ' }}</NeuButton
            ><NeuButton
              type="button"
              variant="outline"
              @click="reset()"
              v-bind="{ '^variant': 'outline' }"
              >{{ ' ' }}{{ es ? 'Cancelar' : 'Cancel' }}{{ ' ' }}</NeuButton
            ></div
          ></div
        ></template
      ></template
    ><template v-for="directory in [parent]" :key="folderKey(directory)"
      ><NeuDataView
        :items="children"
        :searchFields="['name']"
        :viewSwitcher="false"
        :searchPlaceholder="es ? 'Buscar en esta carpeta' : 'Search this folder'"
        :searchAriaLabel="es ? 'Buscar' : 'Search'"
        :emptyLabel="es ? 'Sin resultados' : 'No results'"
        :previousLabel="es ? 'Anterior' : 'Previous'"
        :nextLabel="es ? 'Siguiente' : 'Next'"
        ><template #item="{ item }"
          ><div v-for="entry in [item as NeuFileEntry]" :key="entry.id" class="entry"
            ><div class="identity"
              ><small>{{
                entry.kind === 'folder' ? (es ? 'Carpeta' : 'Folder') : es ? 'Archivo' : 'File'
              }}</small
              ><NeuButton
                type="button"
                variant="ghost"
                @click="open(entry)"
                v-bind="{ '^variant': 'ghost' }"
                >{{ ' ' }}{{ entry.name }}{{ ' ' }}</NeuButton
              ></div
            ><template v-if="writable && !entry.readonly"
              ><div class="actions"
                ><NeuButton
                  type="button"
                  variant="outline"
                  size="sm"
                  @click="begin('rename', entry, $event)"
                  v-bind="{ '^variant': 'outline', '^size': 'sm' }"
                  >{{ ' ' }}{{ es ? 'Renombrar' : 'Rename' }}{{ ' ' }}</NeuButton
                ><NeuButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  @click="begin('remove', entry, $event)"
                  v-bind="{ '^variant': 'ghost', '^size': 'sm' }"
                  >{{ ' ' }}{{ es ? 'Eliminar' : 'Remove' }}{{ ' ' }}</NeuButton
                ></div
              ></template
            ></div
          ></template
        ></NeuDataView
      ></template
    ></neu-file-manager
  >
</template>
<style scoped src="./file-manager.css"></style>
