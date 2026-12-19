<script setup lang="ts">
import { computed, shallowRef, watch, ref, useSlots } from 'vue';
import IconOutlet from '../internal/IconOutlet.vue';
import { neuStructuralIconPath, neuSemanticIconText } from '../internal/neu-icon-fallbacks';

import { vNeuImageViewer, imageViewerFor, type ViewerSession } from '../image-viewer/directive';
import type {
  NeuGalleryItem,
  NeuGalleryItemContext,
  NeuGalleryCaptionContext,
  GalleryHost,
} from '../image-viewer/types';
const slots = useSlots();
const session = shallowRef<ViewerSession>();
const previewButton = ref<HTMLElement>();
const props = withDefaults(
  defineProps<{
    items?: readonly NeuGalleryItem[];
    activeIndex?: number | null;
    initialIndex?: number;
    circular?: boolean;
    showThumbnails?: boolean;
    thumbnailPosition?: 'bottom' | 'start';
    showItemNavigators?: boolean;
    showCounter?: boolean;
    previewEnabled?: boolean;
    objectFit?: 'cover' | 'contain';
    imageLoading?: 'eager' | 'lazy';
    maxZoom?: number;
    ariaLabel?: string;
    thumbnailLabel?: string;
    previewLabel?: string;
    toolbarLabel?: string;
    zoomOutLabel?: string;
    zoomInLabel?: string;
    rotateLeftLabel?: string;
    rotateRightLabel?: string;
    flipHorizontalLabel?: string;
    flipVerticalLabel?: string;
    resetLabel?: string;
    previousLabel?: string;
    nextLabel?: string;
    closeLabel?: string;
    downloadLabel?: string;
  }>(),
  {
    items: () => [],
    activeIndex: null,
    initialIndex: 0,
    circular: false,
    showThumbnails: true,
    thumbnailPosition: 'bottom',
    showItemNavigators: true,
    showCounter: false,
    previewEnabled: true,
    objectFit: 'contain',
    imageLoading: 'lazy',
    maxZoom: 3,
    ariaLabel: 'Image gallery',
    thumbnailLabel: 'Gallery thumbnails',
    previewLabel: 'Image preview',
    toolbarLabel: 'Image controls',
    zoomOutLabel: 'Zoom out',
    zoomInLabel: 'Zoom in',
    rotateLeftLabel: 'Rotate left',
    rotateRightLabel: 'Rotate right',
    flipHorizontalLabel: 'Flip horizontally',
    flipVerticalLabel: 'Flip vertically',
    resetLabel: 'Reset image',
    previousLabel: 'Previous image',
    nextLabel: 'Next image',
    closeLabel: 'Close preview',
    downloadLabel: 'Download image',
  },
);
const dispatch = defineEmits<{
  activeIndexChange: [number];
  previewChange: [boolean];
  zoomChange: [number];
  rotationChange: [number];
  flipChange: [{ x: number; y: number }];
  imageError: [{ item: NeuGalleryItem; index: number }];
}>();
const iconFallbackPath = neuStructuralIconPath;
const iconChevronLeft = 'previous';
const iconChevronRight = 'next';
const _localIndex = shallowRef<number | null>(null);
const _previewOpen = shallowRef(false);
let _pointerStart: { x: number; y: number } | null = null;
const activeIndex = computed(() => clamp(props.activeIndex ?? _localIndex.value ?? props.initialIndex));
const activeItem = computed(() => props.items[activeIndex.value] ?? { src: '', alt: '' });
const zoomLevel = computed(() => session.value?.scale ?? 1);
const transform = computed(() => session.value?.transform ?? '');
const canPrev = computed(() => props.items.length > 1 && (props.circular || activeIndex.value > 0));
const canNext = computed(
  () => props.items.length > 1 && (props.circular || activeIndex.value < props.items.length - 1),
);
const itemContext = computed<NeuGalleryItemContext>(() => ({
  $implicit: activeItem.value,
  index: activeIndex.value,
  active: true,
}));
const captionContext = computed<NeuGalleryCaptionContext>(() => ({
  $implicit: activeItem.value,
  index: activeIndex.value,
}));
const downloadName = computed(() => activeItem.value.src.split('/').pop()?.split('?')[0] || 'image');
function setActiveIndex(index: number, user = false): void {
  const next = clamp(index);
  if (next === activeIndex.value) return;
  if (props.activeIndex == null) _localIndex.value = next;
  if (user) dispatch('activeIndexChange', next);
}
function previous(): void {
  setActiveIndex(activeIndex.value - 1, true);
}
function next(): void {
  setActiveIndex(activeIndex.value + 1, true);
}
function openPreview(trigger?: EventTarget | null): void {
  if (!props.previewEnabled) return;
  (trigger as { focus?: (options?: FocusOptions) => void } | null)?.focus?.({
    preventScroll: true,
  });
  imageViewerFor(previewButton.value)?.open();
}
function closePreview(): void {
  imageViewerFor(previewButton.value)?.close();
}
function onPreviewOpened(): void {
  if (_previewOpen.value) return;
  _previewOpen.value = true;
  dispatch('previewChange', true);
}
function onPreviewClosed(): void {
  if (!_previewOpen.value) return;
  _previewOpen.value = false;
  dispatch('previewChange', false);
}
function zoom(delta: number): void {
  session.value?.zoom(delta);
}
function rotate(delta: number): void {
  session.value?.rotate(delta);
}
function flip(axis: 'x' | 'y'): void {
  session.value?.flip(axis);
}
function resetTransform(): void {
  session.value?.resetTransform();
}
function onKeydown(event: KeyboardEvent): void {
  const movement: Record<string, number> = {
    ArrowLeft: -1,
    ArrowRight: 1,
    Home: -Infinity,
    End: Infinity,
  };
  if (!(event.key in movement)) return;
  event.preventDefault();
  if (event.key === 'ArrowLeft') previous();
  else if (event.key === 'ArrowRight') next();
  else setActiveIndex(event.key === 'Home' ? 0 : props.items.length - 1, true);
}
function onPreviewKeydown(event: KeyboardEvent): void {
  onKeydown(event);
}
function onPointerDown(event: PointerEvent): void {
  _pointerStart = { x: event.clientX, y: event.clientY };
}
function onPointerUp(event: PointerEvent): void {
  const start = _pointerStart;
  _pointerStart = null;
  if (!start) return;
  const distance = event.clientX - start.x;
  if (Math.abs(distance) > 36) distance > 0 ? previous() : next();
}
function onPointerCancel(): void {
  _pointerStart = null;
}
function onImageError(): void {
  const item = props.items[activeIndex.value];
  if (item) dispatch('imageError', { item, index: activeIndex.value });
}
function clamp(index: number): number {
  const length = props.items.length;
  if (!length) return 0;
  const value = Number.isFinite(index) ? Math.trunc(index) : 0;
  if (props.circular) return ((value % length) + length) % length;
  return Math.max(0, Math.min(length - 1, value));
}
const gallery: GalleryHost = {
  gallery: true,
  items: () => props.items,
  index: () => activeIndex.value,
  navigate: (direction) => (direction < 0 ? previous() : next()),
  canNavigate: (direction) => (direction < 0 ? canPrev.value : canNext.value),
  maxZoom: () => props.maxZoom,
  captionTemplate: () => slots.caption,
  labels: () => ({
    toolbar: props.toolbarLabel,
    zoomIn: props.zoomInLabel,
    zoomOut: props.zoomOutLabel,
    rotateLeft: props.rotateLeftLabel,
    rotateRight: props.rotateRightLabel,
    flipHorizontal: props.flipHorizontalLabel,
    flipVertical: props.flipVerticalLabel,
    reset: props.resetLabel,
    close: props.closeLabel,
    previous: props.previousLabel,
    next: props.nextLabel,
    download: props.downloadLabel,
  }),
  onZoom: (value) => dispatch('zoomChange', value),
  onRotation: (value) => dispatch('rotationChange', value),
  onFlip: (value) => dispatch('flipChange', value),
  onImageError: (index) => {
    const item = props.items[index];
    if (item) dispatch('imageError', { item, index });
  },
};
defineExpose({
  activeIndex,
  activeItem,
  zoomLevel,
  transform,
  canPrev,
  canNext,
  itemContext,
  captionContext,
  downloadName,
  setActiveIndex,
  previous,
  next,
  openPreview,
  closePreview,
  zoom,
  rotate,
  flip,
  resetTransform,
  onKeydown,
  onPreviewKeydown,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onImageError,
  isPreviewOpen: _previewOpen,
});
</script>
<template>
  <neu-gallery class="neu-gallery" :class="{ 'neu-gallery--fullscreen': _previewOpen }"
    ><template v-if="items.length"
      ><section
        class="neu-gallery__surface"
        :aria-label="ariaLabel"
        :class="{
          'neu-gallery__surface--start':
            showThumbnails && items.length > 1 && thumbnailPosition === 'start',
        }"
        @keydown="onKeydown($event)"
        ><div
          class="neu-gallery__stage"
          @pointerdown="onPointerDown($event)"
          @pointerup="onPointerUp($event)"
          @pointercancel="onPointerCancel()"
          ><template v-if="showItemNavigators && items.length > 1"
            ><button
              type="button"
              class="neu-gallery__nav neu-gallery__nav--prev"
              :disabled="!canPrev"
              :aria-label="previousLabel"
              @click="previous()"
              ><IconOutlet
                size="1.25rem"
                v-bind="{ '^size': '1.25rem' }"
                :icon="iconChevronLeft"
                :fallbackPath="iconFallbackPath(iconChevronLeft)" /></button></template
          ><template v-if="previewEnabled"
            ><button
              type="button"
              class="neu-gallery__preview"
              ref="previewButton"
              v-neu-image-viewer="{
                items,
                index: activeIndex,
                gallery,
                opened: onPreviewOpened,
                closed: onPreviewClosed,
                session: (s) => (session = s),
              }"
              :aria-label="previewLabel"
              ><template v-if="$slots.item"><slot name="item" v-bind="itemContext" /></template
              ><template v-else
                ><img
                  class="neu-gallery__image"
                  :src="activeItem.src"
                  :alt="activeItem.alt"
                  :loading="imageLoading"
                  :class="{ 'neu-gallery__image--contain': objectFit === 'contain' }"
                  @error="onImageError()" /></template></button></template
          ><template v-else
            ><div class="neu-gallery__preview neu-gallery__preview--static"
              ><template v-if="$slots.item"><slot name="item" v-bind="itemContext" /></template
              ><template v-else
                ><img
                  class="neu-gallery__image"
                  :src="activeItem.src"
                  :alt="activeItem.alt"
                  :loading="imageLoading"
                  :class="{ 'neu-gallery__image--contain': objectFit === 'contain' }"
                  @error="onImageError()" /></template></div></template
          ><template v-if="showItemNavigators && items.length > 1"
            ><button
              type="button"
              class="neu-gallery__nav neu-gallery__nav--next"
              :disabled="!canNext"
              :aria-label="nextLabel"
              @click="next()"
              ><IconOutlet
                size="1.25rem"
                v-bind="{ '^size': '1.25rem' }"
                :icon="iconChevronRight"
                :fallbackPath="iconFallbackPath(iconChevronRight)" /></button></template
          ><template v-if="showCounter || $slots.caption || activeItem.caption"
            ><div class="neu-gallery__meta"
              ><template v-if="showCounter"
                ><span class="neu-gallery__stage-counter"
                  >{{ activeIndex + 1 }}{{ ' / ' }}{{ items.length }}</span
                ></template
              ><template v-if="$slots.caption"
                ><div class="neu-gallery__caption"
                  ><slot name="caption" v-bind="captionContext" /></div></template
              ><template v-else-if="activeItem.caption"
                ><p class="neu-gallery__caption">{{ activeItem.caption }}</p></template
              ></div
            ></template
          ></div
        ><template v-if="showThumbnails && items.length > 1"
          ><div
            class="neu-gallery__thumbnails"
            role="group"
            :aria-label="thumbnailLabel"
            :class="{ 'neu-gallery__thumbnails--start': thumbnailPosition === 'start' }"
            ><template v-for="(item, index) in items" :key="index"
              ><button
                type="button"
                class="neu-gallery__thumbnail"
                :aria-pressed="index === activeIndex"
                :aria-label="item.alt || thumbnailLabel + ' ' + (index + 1)"
                :class="{ 'neu-gallery__thumbnail--active': index === activeIndex }"
                @click="setActiveIndex(index, true)"
                ><img
                  alt=""
                  loading="lazy"
                  :src="item.src" /></button></template></div></template></section></template
  ></neu-gallery>
</template>
<style lang="scss" src="./neu-gallery.component.scss"></style>
