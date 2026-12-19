<script setup lang="ts">
import { shallowRef, computed, inject, watchEffect, onBeforeUnmount } from 'vue';
import NeuButton from '../button/ButtonControl.vue';
import NeuSlider from '../slider/SliderControl.vue';
import { NEURAL_LOCALE } from '../foundation/locale';
import {
  cropAspectRatio,
  cropPosition,
  cropRect,
  exportSize,
  type CropRect,
  type ImageSize,
} from './neu-image-cropper.geometry';

interface ImageSource {
  readonly file: File;
  readonly url: string;
}

interface LoadedImage {
  readonly source: ImageSource;
  readonly element: HTMLImageElement;
  readonly size: ImageSize;
}

interface CropPosition {
  readonly horizontal: number;
  readonly vertical: number;
}

interface DragPosition {
  readonly pointerId: number;
  readonly x: number;
  readonly y: number;
  readonly position: CropPosition;
  readonly horizontalScale: number;
  readonly verticalScale: number;
}

type CropError = 'unsupported' | 'tooLarge' | 'loadFailed' | 'exportFailed';

const CENTER: CropPosition = { horizontal: 50, vertical: 50 };
const MAX_FILE_BYTES = 32 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 40_000_000;

const EN = {
  empty: 'Choose an image to adjust the crop.',
  loading: 'Loading image…',
  preview: 'Crop preview',
  instructions: 'Drag the image or use the controls to adjust the crop.',
  zoom: 'Zoom',
  horizontal: 'Horizontal position',
  vertical: 'Vertical position',
  cancel: 'Cancel',
  apply: 'Apply crop',
  unsupported: 'Choose a raster image, such as JPEG, PNG or WebP.',
  tooLarge: 'Choose an image up to 32 MB and 40 megapixels.',
  loadFailed: 'The image could not be opened.',
  exportFailed: 'The cropped image could not be created.',
};

const ES: typeof EN = {
  empty: 'Elige una imagen para ajustar el recorte.',
  loading: 'Cargando imagen…',
  preview: 'Vista previa del recorte',
  instructions: 'Arrastra la imagen o utiliza los controles para ajustar el recorte.',
  zoom: 'Zoom',
  horizontal: 'Posición horizontal',
  vertical: 'Posición vertical',
  cancel: 'Cancelar',
  apply: 'Aplicar recorte',
  unsupported: 'Elige una imagen de mapa de bits, como JPEG, PNG o WebP.',
  tooLarge: 'Elige una imagen de hasta 32 MB y 40 megapíxeles.',
  loadFailed: 'No se pudo abrir la imagen.',
  exportFailed: 'No se pudo crear la imagen recortada.',
};

function axisDragScale(imageSize: number, cropSize: number, displaySize: number): number {
  const travel = imageSize - cropSize;
  return travel > 0 && displaySize > 0 ? (100 * cropSize) / (travel * displaySize) : 0;
}

/** Adjusts a local raster image and emits the confirmed crop as a PNG Blob. */

const props = withDefaults(
  defineProps<{ file?: File | null; aspectRatio?: number; locale?: string | undefined }>(),
  { file: null, aspectRatio: 1, locale: undefined },
);
const dispatch = defineEmits<{ cropped: [Blob]; cancelRequested: [] }>();
const defaultLocale = inject(NEURAL_LOCALE, 'en');
const browser = typeof document !== 'undefined';
let disposed = false;
onBeforeUnmount(() => {
  disposed = true;
});
const messages = computed(() =>
  (props.locale ?? defaultLocale).toLowerCase().startsWith('es') ? ES : EN,
);
const ratio = computed(() => cropAspectRatio(props.aspectRatio));
const currentSource = shallowRef<ImageSource | null>(null);
const error = shallowRef<CropError | null>(null);
const exporting = shallowRef(false);
const position = shallowRef<CropPosition>(CENTER);
const zoom = shallowRef(100);
const loaded = shallowRef<LoadedImage | null>(null);
let generation = 0;
let activeDrag: DragPosition | null = null;
const crop = computed(() => {
  const image = loaded.value;
  if (!image) return null;
  const { horizontal, vertical } = position.value;
  return {
    image,
    rect: cropRect(image.size, ratio.value, zoom.value, horizontal, vertical),
  };
});
const offset = computed(() => {
  const geometry = crop.value;
  if (!geometry) return null;
  const { rect, image } = geometry;
  return `translate(${(-100 * rect.x) / image.size.width}%, ${(-100 * rect.y) / image.size.height}%)`;
});
function imageLoaded(element: HTMLImageElement, source: ImageSource): void {
  if (source !== currentSource.value || source.file !== props.file || element.currentSrc !== source.url)
    return;
  const { naturalWidth: width, naturalHeight: height } = element;
  if (width < 1 || height < 1) {
    error.value = 'loadFailed';
    return;
  }
  if (width * height > MAX_IMAGE_PIXELS) {
    error.value = 'tooLarge';
    return;
  }
  loaded.value = { source, element, size: { width, height } };
}
function imageFailed(element: HTMLImageElement, source: ImageSource): void {
  if (source === currentSource.value && source.file === props.file && element.src === source.url) {
    error.value = 'loadFailed';
  }
}
function setHorizontal(horizontal: number): void {
  position.value = { ...position.value, horizontal: cropPosition(horizontal) };
}
function setVertical(vertical: number): void {
  position.value = { ...position.value, vertical: cropPosition(vertical) };
}
function startDrag(event: PointerEvent, bounds: DOMRect, rect: CropRect, image: ImageSize): void {
  if (!event.isPrimary || event.button !== 0 || exporting.value) return;
  activeDrag = {
    pointerId: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    position: position.value,
    horizontalScale: axisDragScale(image.width, rect.width, bounds.width),
    verticalScale: axisDragScale(image.height, rect.height, bounds.height),
  };
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}
function moveDrag(event: PointerEvent): void {
  const drag = activeDrag;
  if (drag?.pointerId !== event.pointerId || exporting.value) return;
  position.value = {
    horizontal: cropPosition(drag.position.horizontal - (event.clientX - drag.x) * drag.horizontalScale),
    vertical: cropPosition(drag.position.vertical - (event.clientY - drag.y) * drag.verticalScale),
  };
}
function endDrag(event: PointerEvent): void {
  if (activeDrag?.pointerId === event.pointerId) activeDrag = null;
}
function cancel(): void {
  generation++;
  activeDrag = null;
  exporting.value = false;
  dispatch('cancelRequested');
}
function apply(): void {
  const geometry = crop.value;
  if (!geometry || exporting.value || geometry.image.source.file !== props.file) return;
  const { image, rect } = geometry;
  const operation = ++generation;
  const requestedRatio = ratio.value;
  error.value = null;
  exporting.value = true;

  const complete = (blob: Blob | null) => {
    if (disposed || generation !== operation) return;
    exporting.value = false;
    if (image.source.file !== props.file || requestedRatio !== ratio.value) return;
    if (blob) dispatch('cropped', blob);
    else error.value = 'exportFailed';
  };

  try {
    const canvas = document.createElement('canvas');
    const size = exportSize(rect);
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext('2d');
    if (!context) {
      complete(null);
      return;
    }
    context.imageSmoothingQuality = 'high';
    context.drawImage(
      image.element,
      rect.x,
      rect.y,
      rect.width,
      rect.height,
      0,
      0,
      size.width,
      size.height,
    );
    canvas.toBlob(complete, 'image/png');
  } catch {
    complete(null);
  }
}

watchEffect((onCleanup) => {
  const file = props.file;
  generation++;
  activeDrag = null;
  loaded.value = null;
  currentSource.value = null;
  error.value = null;
  exporting.value = false;
  position.value = CENTER;
  zoom.value = 100;
  if (!browser || !file) return;
  if (file.type && (!file.type.startsWith('image/') || file.type === 'image/svg+xml')) {
    error.value = 'unsupported';
    return;
  }
  if (file.size > MAX_FILE_BYTES) {
    error.value = 'tooLarge';
    return;
  }

  const urls = document.defaultView?.URL;
  if (!urls?.createObjectURL) {
    error.value = 'loadFailed';
    return;
  }
  try {
    const url = urls.createObjectURL(file);
    currentSource.value = { file, url };
    onCleanup(() => urls.revokeObjectURL(url));
  } catch {
    error.value = 'loadFailed';
  }
});
</script>
<template>
  <neu-image-cropper
    ><template v-if="currentSource"
      ><template v-if="!error || crop"
        ><div
          class="neu-image-cropper__viewport"
          :role="crop ? 'img' : undefined"
          :aria-label="crop ? messages.preview : undefined"
          :class="{ 'neu-image-cropper__viewport--ready': crop }"
          :style="{ '--neu-crop-ratio': ratio }"
          @pointerdown="
            crop &&
            startDrag(
              $event,
              ($event.currentTarget as HTMLElement).getBoundingClientRect(),
              crop.rect,
              crop.image.size,
            )
          "
          @pointermove="moveDrag($event)"
          @pointerup="endDrag($event)"
          @pointercancel="endDrag($event)"
          @lostpointercapture="endDrag($event)"
          ><img
            class="neu-image-cropper__image"
            alt=""
            draggable="false"
            decoding="async"
            :src="currentSource.url"
            :class="{ 'neu-image-cropper__image--ready': crop }"
            :style="{
              width:
                (crop ? (crop.image.size.width / crop.rect.width) * 100 : null) == null
                  ? undefined
                  : (crop ? (crop.image.size.width / crop.rect.width) * 100 : null) + '%',
              height:
                (crop ? (crop.image.size.height / crop.rect.height) * 100 : null) == null
                  ? undefined
                  : (crop ? (crop.image.size.height / crop.rect.height) * 100 : null) + '%',
              transform: offset ?? undefined,
            }"
            @load="imageLoaded($event.currentTarget as HTMLImageElement, currentSource!)"
            @error="imageFailed($event.currentTarget as HTMLImageElement, currentSource!)"
          /><template v-if="!crop"
            ><span role="status">{{ messages.loading }}</span></template
          ></div
        ></template
      ></template
    ><template v-else-if="!error"
      ><p class="neu-image-cropper__hint">{{ messages.empty }}</p></template
    ><template v-if="crop"
      ><p class="neu-image-cropper__hint">{{ messages.instructions }}</p
      ><div class="neu-image-cropper__controls"
        ><NeuSlider
          unit="%"
          :label="messages.zoom"
          :minValue="100"
          :maxValue="300"
          :step="1"
          :disabled="exporting"
          :value="zoom"
          @update:value="zoom = $event"
          v-bind="{ '^unit': '%' }" /><NeuSlider
          :label="messages.horizontal"
          :showValue="false"
          :disabled="exporting || crop.rect.width >= crop.image.size.width"
          :value="position.horizontal"
          @update:value="setHorizontal($event)" /><NeuSlider
          :label="messages.vertical"
          :showValue="false"
          :disabled="exporting || crop.rect.height >= crop.image.size.height"
          :value="position.vertical"
          @update:value="setVertical($event)" /></div></template
    ><template v-if="error"
      ><p class="neu-image-cropper__error" role="alert">{{ messages[error] }}</p></template
    ><div class="neu-image-cropper__actions"
      ><NeuButton
        type="button"
        variant="outline"
        @neuClick="cancel()"
        v-bind="{ '^variant': 'outline' }"
        >{{ messages.cancel }}</NeuButton
      ><NeuButton type="button" :disabled="!crop || exporting" @neuClick="apply()"
        >{{ ' ' }}{{ messages.apply }}{{ ' ' }}</NeuButton
      ></div
    ></neu-image-cropper
  >
</template>
<style scoped src="./neu-image-cropper.component.css"></style>
