<script setup lang="ts">
import { shallowRef, inject, ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';
import { NEURAL_LOCALE } from '../foundation/locale';
import NeuButton from '../button/ButtonControl.vue';
import NeuInput from '../input/InputControl.vue';
import type { PDFDocumentProxy, PDFDocumentLoadingTask, PDFWorker, RenderTask } from 'pdfjs-dist';
const es = inject(NEURAL_LOCALE, 'en-US').toLowerCase().startsWith('es');
const surface = ref<HTMLCanvasElement>();
const toggle = ref<InstanceType<typeof NeuButton>>();
const field = ref<InstanceType<typeof NeuInput>>();
const props = withDefaults(
  defineProps<{ source: Blob | Uint8Array; workerSrc: string; filename?: string }>(),
  { filename: 'document.pdf' },
);
const dispatch = defineEmits<{ pageChange: [number]; loadError: [string] }>();
const searchOpen = shallowRef(false);
function toggleSearch(): void {
  searchOpen.value = !searchOpen.value;
  if (!searchOpen.value) {
    search++;
    if (documentProxy) message.value = '';
    toggle.value?.$el.focus();
    return;
  }
  nextTick(() => field.value?.focus());
}
const count = shallowRef(0);
const pageNumber = shallowRef(0);
const zoom = shallowRef(100);
const searchTerm = shallowRef('');
const message = shallowRef('');
const error = shallowRef('');
const pageText = shallowRef('');
let documentProxy: PDFDocumentProxy | undefined;
let task: PDFDocumentLoadingTask | undefined;
let worker: PDFWorker | undefined;
let port: Worker | undefined;
let render: RenderTask | undefined;
let objectUrl: string | undefined;
let printFrame: HTMLIFrameElement | undefined;
let generation = 0;
let drawing = 0;
let search = 0;
function release(): void {
  generation++;
  drawing++;
  search++;
  render?.cancel();
  render = undefined;
  printFrame?.remove();
  printFrame = undefined;
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = undefined;
  documentProxy = undefined;
  const session = { task, worker, port };
  task = undefined;
  worker = undefined;
  port = undefined;
  const close = () => {
    session.worker?.destroy();
    session.port?.terminate();
  };
  if (session.task) void session.task.destroy().then(close, close);
  else close();
}
function fail(): void {
  message.value = '';
  error.value = es ? 'No se pudo mostrar el PDF.' : 'Could not display the PDF.';
  dispatch('loadError', error.value);
}
async function load(source: Blob | Uint8Array, src: string): Promise<void> {
  release();
  const id = generation;
  pageNumber.value = 0;
  count.value = 0;
  zoom.value = 100;
  searchTerm.value = '';
  pageText.value = '';
  error.value = '';
  message.value = es ? 'Cargando…' : 'Loading…';
  try {
    const url = new URL(src, document.baseURI);
    if (!src || url.origin !== location.origin || !['https:', 'http:'].includes(url.protocol))
      throw Error();
    const pdf = await import('pdfjs-dist');
    const data =
      source instanceof Blob ? new Uint8Array(await source.arrayBuffer()) : new Uint8Array(source);
    if (id !== generation) return;
    objectUrl = URL.createObjectURL(new Blob([data.slice()], { type: 'application/pdf' }));
    port = new Worker(url, { type: 'module' });
    worker = pdf.PDFWorker.create({ port: port });
    port.onerror = () => {
      if (id === generation) {
        release();
        count.value = 0;
        fail();
      }
    };
    task = pdf.getDocument({
      data,
      worker: worker,
      enableXfa: false,
      useWorkerFetch: false,
    });
    const doc = await task.promise;
    if (id !== generation) return;
    documentProxy = doc;
    count.value = doc.numPages;
    message.value = '';
    go(1);
  } catch {
    if (id === generation) {
      release();
      fail();
    }
  }
}
function go(page: number): void {
  if (page < 1 || page > count.value) return;
  search++;
  message.value = '';
  pageNumber.value = page;
  dispatch('pageChange', page);
  surface.value!.parentElement?.scrollTo(0, 0);
  void paint();
}
function scale(step: number): void {
  zoom.value = Math.max(50, Math.min(250, zoom.value + step));
  void paint();
}
async function pageContent(doc: PDFDocumentProxy, index: number): Promise<string> {
  const page = await doc.getPage(index);
  return (await page.getTextContent()).items.map((item) => ('str' in item ? item.str : '')).join(' ');
}
async function paint(): Promise<void> {
  const doc = documentProxy;
  if (!doc) return;
  const id = ++drawing;
  render?.cancel();
  const canvas = surface.value!;
  error.value = '';
  pageText.value = '';
  canvas.width = 0;
  try {
    const index = pageNumber.value;
    const p = await doc.getPage(index);
    if (id !== drawing) return;
    const base = p.getViewport({ scale: 1 });
    const width = canvas.parentElement?.clientWidth || 800;
    const viewport = p.getViewport({
      scale: Math.min(
        (((width * zoom.value) / 100) * Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2)) /
          base.width,
        4096 / Math.max(base.width, base.height),
      ),
    });
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    render = p.render({ canvas, viewport });
    await render.promise;
    if (id !== drawing) return;
    const text = await pageContent(doc, index);
    if (id === drawing) pageText.value = text;
  } catch {
    if (id === drawing) fail();
  }
}
async function find(): Promise<void> {
  const doc = documentProxy,
    query = searchTerm.value.trim().toLowerCase();
  if (!doc || !query) return;
  const id = ++search;
  message.value = es ? 'Buscando…' : 'Searching…';
  try {
    for (let step = 0; step < doc.numPages; step++) {
      const index = ((pageNumber.value + step) % doc.numPages) + 1;
      const text = await pageContent(doc, index);
      if (id !== search) return;
      if (text.toLowerCase().includes(query)) {
        go(index);
        message.value = (es ? 'Coincidencia en página ' : 'Match on page ') + index;
        return;
      }
    }
    message.value = es ? 'Sin resultados' : 'No results';
  } catch {
    if (id === search) fail();
  }
}
function download(): void {
  if (!objectUrl) return;
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = props.filename;
  link.click();
}
function print(): void {
  if (!objectUrl) return;
  printFrame?.remove();
  const frame = document.createElement('iframe');
  printFrame = frame;
  frame.hidden = true;
  frame.src = objectUrl;
  frame.onload = () => frame.contentWindow?.print();
  document.body.append(frame);
}
onMounted(() =>
  watch([() => props.source, () => props.workerSrc], ([source, worker]) => void load(source, worker), {
    immediate: true,
  }),
);
onBeforeUnmount(release);
</script>
<template>
  <neu-pdf-viewer
    ><header
      ><span class="filename" :title="filename">{{ filename }}</span
      ><NeuButton
        type="button"
        class="tool"
        tone="neutral"
        size="sm"
        variant="ghost"
        :ariaLabel="es ? 'Buscar en el documento' : 'Search document'"
        :title="es ? 'Buscar en el documento' : 'Search document'"
        :aria-expanded="searchOpen"
        @click="toggleSearch()"
        ref="toggle"
        v-bind="{ '^tone': 'neutral', '^size': 'sm', '^variant': 'ghost' }"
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
          <path d="M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6" /></svg></NeuButton
      ><NeuButton
        type="button"
        class="tool"
        tone="neutral"
        size="sm"
        variant="ghost"
        :ariaLabel="es ? 'Descargar' : 'Download'"
        :title="es ? 'Descargar' : 'Download'"
        :disabled="!count"
        @click="download()"
        v-bind="{ '^tone': 'neutral', '^size': 'sm', '^variant': 'ghost' }"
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
          <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" /></svg></NeuButton
      ><NeuButton
        type="button"
        class="tool"
        tone="neutral"
        size="sm"
        variant="ghost"
        :ariaLabel="es ? 'Imprimir' : 'Print'"
        :title="es ? 'Imprimir' : 'Print'"
        :disabled="!count"
        @click="print()"
        v-bind="{ '^tone': 'neutral', '^size': 'sm', '^variant': 'ghost' }"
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
          <path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1" /></svg></NeuButton></header
    ><template v-if="searchOpen"
      ><div class="search" @keydown.esc="toggleSearch()"
        ><NeuInput
          size="sm"
          :floatingLabel="false"
          :label="es ? 'Buscar en el documento' : 'Search document'"
          @keydown.enter="find()"
          ref="field"
          v-model:value="searchTerm"
          v-bind="{ '^size': 'sm' }"
        /><NeuButton
          type="button"
          size="sm"
          :ariaLabel="es ? 'Buscar siguiente' : 'Find next'"
          :disabled="!count || !searchTerm.trim()"
          @click="find()"
          v-bind="{ '^size': 'sm' }"
          >{{ ' ' }}{{ es ? 'Buscar' : 'Find' }}{{ ' ' }}</NeuButton
        ></div
      ></template
    ><template v-if="message"
      ><span role="status">{{ message }}</span></template
    ><template v-if="error"
      ><span role="alert">{{ error }}</span></template
    ><div class="sheet" tabindex="0" role="region" :aria-label="filename" :hidden="!count"
      ><canvas :style="{ 'inline-size': zoom == null ? undefined : zoom + '%' }" ref="surface">{{
        pageText
      }}</canvas></div
    ><footer
      ><div class="group"
        ><NeuButton
          type="button"
          class="tool"
          tone="neutral"
          size="sm"
          variant="ghost"
          :ariaLabel="es ? 'Anterior' : 'Previous'"
          :title="es ? 'Anterior' : 'Previous'"
          :disabled="pageNumber <= 1"
          @click="go(pageNumber - 1)"
          v-bind="{ '^tone': 'neutral', '^size': 'sm', '^variant': 'ghost' }"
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
            <path d="m15 6-6 6 6 6" /></svg></NeuButton
        ><span role="status">{{ pageNumber }}{{ ' / ' }}{{ count }}</span
        ><NeuButton
          type="button"
          class="tool"
          tone="neutral"
          size="sm"
          variant="ghost"
          :ariaLabel="es ? 'Siguiente' : 'Next'"
          :title="es ? 'Siguiente' : 'Next'"
          :disabled="pageNumber >= count"
          @click="go(pageNumber + 1)"
          v-bind="{ '^tone': 'neutral', '^size': 'sm', '^variant': 'ghost' }"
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
            <path d="m9 6 6 6-6 6" /></svg></NeuButton></div
      ><div class="group"
        ><NeuButton
          type="button"
          class="tool"
          tone="neutral"
          size="sm"
          variant="ghost"
          :ariaLabel="es ? 'Reducir' : 'Zoom out'"
          :title="es ? 'Reducir' : 'Zoom out'"
          :disabled="zoom <= 50 || !count"
          @click="scale(-25)"
          v-bind="{ '^tone': 'neutral', '^size': 'sm', '^variant': 'ghost' }"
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
            <path d="M5 12h14" /></svg></NeuButton
        ><span>{{ zoom }}{{ '%' }}</span
        ><NeuButton
          type="button"
          class="tool"
          tone="neutral"
          size="sm"
          variant="ghost"
          :ariaLabel="es ? 'Ampliar' : 'Zoom in'"
          :title="es ? 'Ampliar' : 'Zoom in'"
          :disabled="zoom >= 250 || !count"
          @click="scale(25)"
          v-bind="{ '^tone': 'neutral', '^size': 'sm', '^variant': 'ghost' }"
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
            <path d="M5 12h14M12 5v14" /></svg></NeuButton></div></footer
  ></neu-pdf-viewer>
</template>
<style scoped src="./pdf-viewer.css"></style>
