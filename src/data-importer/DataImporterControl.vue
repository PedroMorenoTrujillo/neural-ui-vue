<script setup lang="ts">
import { shallowRef, inject, computed, watchEffect } from 'vue';
import { NEURAL_LOCALE } from '../foundation/locale';
import NeuButton from '../button/ButtonControl.vue';
import NeuUploader from '../uploader/UploaderControl.vue';
import NeuTable from '../table/TableControl.vue';
import NeuSelect from '../select/SelectControl.vue';
import NeuInput from '../input/InputControl.vue';
import type { NeuImportColumn, RecordRow } from './types';
import type { NeuTableColumn } from '../table/public/neu-table.types';
import { parseNeuDelimitedRows } from '../internal/neu-delimited-rows';
const es = inject(NEURAL_LOCALE, 'en-US').toLowerCase().startsWith('es');
function linkedValue<T>(source: () => T) {
  const current = shallowRef<T>(source());
  watchEffect(
    () => {
      current.value = source();
    },
    { flush: 'sync' },
  );
  return current;
}
const props = withDefaults(
  defineProps<{
    columns: readonly NeuImportColumn[];
    label?: string;
    confirmLabel?: string;
    disabled?: boolean;
    editable?: boolean;
  }>(),
  { disabled: false, editable: false },
);
const dispatch = defineEmits<{ imported: [readonly RecordRow[]] }>();
const label = computed(() => props.label ?? (es ? 'Importar datos' : 'Import data'));
const confirmLabel = computed(() => props.confirmLabel ?? (es ? 'Importar' : 'Import'));
const uploadFiles = shallowRef<readonly File[]>([]);
const matrix = shallowRef<readonly (readonly string[])[]>([]);
const loading = shallowRef(false);
const failure = shallowRef('');
let revision = 0;
const options = computed(() => [
  { label: es ? 'Sin asignar' : 'Unmapped', value: -1 },
  ...(matrix.value[0] ?? []).map((name, value) => ({ label: value + 1 + ' · ' + name, value })),
]);
const mapped = linkedValue(() => {
  const headers = matrix.value[0]?.map((h) => h.trim().toLowerCase()) ?? [];
  return props.columns.map((c) =>
    headers.findIndex((h) => h === c.key.toLowerCase() || h === c.label.toLowerCase()),
  );
});
const rowKey = (row: { id: number }) => row.id;
const previewColumns = computed<NeuTableColumn<{ id: number; data: RecordRow }, string>[]>(() =>
  props.columns.map((col) => ({
    id: col.key,
    header: col.label,
    value: (row) => row.data[col.key],
  })),
);
const changes = linkedValue(() => {
  matrix.value;
  return new Map<number, string>();
});
const preview = computed(() => {
  const edits = changes.value;
  let invalidCell: { row: number; column: number; label: string; value: string } | null = null;
  const columns = props.columns;
  const mapping = mapped.value;
  const rows: RecordRow[] = [];
  const used = mapping.filter((i) => i >= 0);
  let issue = '';
  let start = 0;
  if (!used.length || columns.some((c, i) => c.required && mapping[i] < 0)) {
    issue = es ? 'Asigna las columnas obligatorias.' : 'Map the required columns.';
  } else if (
    new Set(used).size !== used.length ||
    new Set(columns.map((c) => c.key)).size !== columns.length
  ) {
    issue = es ? 'Cada columna debe ser distinta.' : 'Use each column only once.';
  } else {
    for (const [index, raw] of matrix.value.entries()) {
      if (!index) continue;
      const row: Record<string, string> = Object.create(null);
      for (const [i, column] of columns.entries()) {
        const value =
          mapping[i] < 0 ? '' : (edits.get(index * 100 + mapping[i]) ?? raw[mapping[i]] ?? '');
        row[column.key] = value;
        if (!issue && mapping[i] >= 0) {
          const message =
            column.required && !value.trim()
              ? es
                ? 'Campo obligatorio'
                : 'Required'
              : column.validate?.(value);
          if (message) {
            invalidCell = { row: index, column: mapping[i], label: column.label, value };
            if (index > 5) start = index - 1;
            issue = (es ? 'Fila ' : 'Row ') + (index + 1) + ' · ' + column.label + ' · ' + message;
          }
        }
      }
      rows.push(row);
    }
  }
  const sample = rows.slice(start, start + 5).map((data, index) => ({ id: start + index, data }));
  return { rows, issue, start, sample, invalidCell };
});
const correction = linkedValue(() => preview.value.invalidCell?.value ?? '');
function correct(): void {
  const cell = preview.value.invalidCell;
  if (!props.editable || props.disabled || !cell || correction.value === cell.value) return;
  changes.value = new Map(changes.value).set(cell.row * 100 + cell.column, correction.value);
}
function map(index: number, value: number | null): void {
  mapped.value = mapped.value.map((v, i) => (i === index ? (value ?? -1) : v));
}
function confirm(): void {
  const { issue, rows } = preview.value;
  if (!issue && rows.length && !props.disabled) dispatch('imported', rows);
}
function reject(message: string): void {
  // The uploader retains its previous value on rejection. Invalidate any read in flight too.
  void load([]);
  failure.value = message;
}
async function load(files: readonly File[]): Promise<void> {
  const generation = ++revision;
  uploadFiles.value = files;
  matrix.value = [];
  failure.value = '';
  const file = files[0];
  loading.value = !!file;
  if (!file) return;
  try {
    if (file.size > 2 * 1024 * 1024) throw new RangeError();
    let rows: string[][];
    if (/\.xlsx$/i.test(file.name)) {
      const { readSheet } = await import('read-excel-file/browser');
      const sheet = await readSheet(file, 1);
      if (sheet.length > 5001 || sheet.some((row) => row.length > 100)) throw new RangeError();
      rows = sheet.map((row) =>
        row.map((cell) => (cell instanceof Date ? cell.toISOString() : String(cell ?? ''))),
      );
    } else {
      const content = await file.text();
      const header = content.split(/[\r\n]/, 1)[0].replace(/"(?:[^"]|"")*"/g, '');
      const delimiter = /\.tsv$/i.test(file.name)
        ? '\t'
        : header.split(';').length > header.split(',').length
          ? ';'
          : ',';
      rows = parseNeuDelimitedRows(content, delimiter, 5001, 100);
    }
    if (generation !== revision) return;
    if (
      rows.length < 2 ||
      !rows[0].some((h) => h.trim()) ||
      rows.some((r) => r.length !== rows[0].length)
    )
      throw new SyntaxError();
    matrix.value = rows;
  } catch (error) {
    if (generation !== revision) return;
    failure.value =
      error instanceof RangeError
        ? es
          ? 'Máximo 2 MB, 5000 filas y 100 columnas.'
          : 'Limit of 2 MB, 5000 rows and 100 columns.'
        : es
          ? 'Revisa el formato, la cabecera y las filas del archivo.'
          : 'Check the file format, header and rows.';
  } finally {
    if (generation === revision) loading.value = false;
  }
}
</script>
<template>
  <neu-data-importer
    ><NeuUploader
      accept=".csv,.tsv,.xlsx"
      :multiple="false"
      :disabled="disabled"
      :label="label"
      :value="uploadFiles"
      :chooseLabel="es ? 'Elegir archivo' : 'Choose file'"
      :fileCountSingularLabel="es ? 'archivo' : 'file'"
      :fileCountPluralLabel="es ? 'archivos' : 'files'"
      :clearLabel="es ? 'Borrar' : 'Clear'"
      :placeholder="es ? 'Arrastra un archivo o selecciónalo.' : 'Drop or select a file.'"
      :acceptedTypesLabel="es ? 'Formatos' : 'Formats'"
      :showProgress="false"
      :invalidTypeMessage="es ? 'Formato no admitido.' : 'Unsupported format.'"
      :removeAriaLabel="es ? 'Quitar archivo' : 'Remove file'"
      :listAriaLabel="es ? 'Archivos' : 'Files'"
      :dropzoneLabel="label"
      @update:value="load($event)"
      @filesRejected="reject($event[0].message)"
      v-bind="{ '^accept': '.csv,.tsv,.xlsx' }"
    /><template v-if="loading"
      ><span role="status">{{ es ? 'Leyendo…' : 'Reading…' }}</span></template
    ><template v-if="failure"
      ><span role="alert">{{ failure }}</span></template
    ><template v-if="matrix.length"
      ><div class="mapping"
        ><template v-for="(column, i) in columns" :key="column.key"
          ><NeuSelect
            mode="single"
            :label="column.label + (column.required ? ' *' : '')"
            :options="options"
            :value="mapped[i]"
            :disabled="disabled"
            :fluid="true"
            @update:value="map(i, $event)"
            v-bind="{ '^mode': 'single' }" /></template></div
      ><template v-if="preview"
        ><span role="status">{{ es ? 'Filas' : 'Rows' }}{{ ' · ' }}{{ preview.rows.length }}</span
        ><template v-if="preview.issue"
          ><span role="alert">{{ preview.issue }}</span
          ><template v-if="editable && preview.invalidCell"
            ><div class="mapping"
              ><NeuInput
                :floatingLabel="false"
                :label="
                  (es ? 'Corregir ' : 'Correct ') +
                  preview.invalidCell.label +
                  ' · ' +
                  (preview.invalidCell.row + 1)
                "
                :disabled="disabled"
                @keydown.enter="correct()"
                v-model:value="correction"
              /><NeuButton
                type="button"
                variant="outline"
                :disabled="disabled || correction === preview.invalidCell.value"
                @click="correct()"
                v-bind="{ '^variant': 'outline' }"
                >{{ ' ' }}{{ es ? 'Aplicar corrección' : 'Apply correction' }}{{ ' ' }}</NeuButton
              ></div
            ></template
          ></template
        ><template v-if="preview.rows.length"
          ><span>{{
            preview.start
              ? (es ? 'Vista previa desde la fila ' : 'Preview from row ') + (preview.start + 2)
              : es
                ? 'Vista previa (hasta 5 filas)'
                : 'Preview (up to 5 rows)'
          }}</span
          ><NeuTable :rowKey="rowKey" :data="preview.sample" :columns="previewColumns" /></template
        ><NeuButton
          type="button"
          :disabled="disabled || !!preview.issue || !preview.rows.length"
          @click="confirm()"
          >{{ ' ' }}{{ confirmLabel }}{{ ' ' }}</NeuButton
        ></template
      ></template
    ></neu-data-importer
  >
</template>
<style scoped src="./data-importer.css"></style>
