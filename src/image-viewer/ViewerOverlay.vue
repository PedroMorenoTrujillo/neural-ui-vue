<script setup lang="ts">
import { computed, shallowRef, watch, ref, useSlots } from 'vue';
import IconOutlet from '../internal/IconOutlet.vue';
import { neuStructuralIconPath, neuSemanticIconText } from '../internal/neu-icon-fallbacks';

import { useModalFocus } from '../focus-trap/directives';
import { onMounted, onBeforeUnmount } from 'vue';
import type { GalleryHost, NeuImageViewerItem } from './types';
const props = defineProps<{
  data: {
    items: readonly NeuImageViewerItem[];
    initialIndex: number;
    ariaLabel: string;
    close: () => void;
  };
  gallery?: GalleryHost;
}>();
const _data = props.data,
  _galleryHost = props.gallery;
const host = ref<HTMLElement>();
let release: (() => void) | undefined;
onMounted(() => {
  release = useModalFocus(host.value!, { escape: _data.close });
});
onBeforeUnmount(() => release?.());
const iconFallbackPath = neuStructuralIconPath;
const iconFallbackText = neuSemanticIconText;
const iconChevronLeft = 'previous';
const iconChevronRight = 'next';
const iconDownload = 'download';
const iconFlipHorizontal = 'flip-horizontal';
const iconFlipVertical = 'flip-vertical';
const iconResetTransform = 'reset-transform';
const iconRotateCcw = 'rotate-counterclockwise';
const iconRotateCw = 'rotate-clockwise';
const iconX = 'close';
const iconZoomIn = 'zoom-in';
const iconZoomOut = 'zoom-out';
const _index = shallowRef(_data.initialIndex);
const _scale = shallowRef(1);
const _panX = shallowRef(0);
const _panY = shallowRef(0);
const _rotation = shallowRef(0);
const _flips = shallowRef({ x: 1, y: 1 });
let _pointerStart: { id: number; x: number; y: number; panX: number; panY: number } | null = null;
const _items = computed(() => _galleryHost?.items() ?? _data.items);
const _activeIndex = computed(() => _galleryHost?.index() ?? _index.value);
const _current = computed(() => _items.value[_activeIndex.value] ?? { src: '', alt: '' });
const _transform = computed(
  () =>
    `translate(${_panX.value}px, ${_panY.value}px) scale(${_scale.value}) rotate(${_rotation.value}deg) scale(${_flips.value.x}, ${_flips.value.y})`,
);
const _downloadName = computed(() => _current.value.src.split('/').pop()?.split('?')[0] || 'image');
function _navigate(dir: -1 | 1): void {
  if (!_canNavigate(dir)) return;
  if (_galleryHost) _galleryHost.navigate(dir);
  else _index.value = Math.max(0, Math.min(_items.value.length - 1, _index.value + dir));
}
function _zoom(delta: number): void {
  const previous = _scale.value;
  const maximum = Math.max(1, _galleryHost?.maxZoom() ?? 5);
  const next = Math.round(Math.max(0.25, Math.min(maximum, previous + delta)) * 100) / 100;
  if (next === previous) return;
  _scale.value = next;
  if (next <= 1) _resetPan();
  _galleryHost?.onZoom(next);
}
function _resetZoom(): void {
  _scale.value = 1;
  _resetPan();
}
function _resetTransform(): void {
  const previousScale = _scale.value;
  const previousRotation = _rotation.value;
  const previousFlips = _flips.value;
  _resetZoom();
  _rotation.value = 0;
  _flips.value = { x: 1, y: 1 };
  _pointerStart = null;
  if (previousScale !== 1) _galleryHost?.onZoom(1);
  if (previousRotation !== 0) _galleryHost?.onRotation(0);
  if (previousFlips.x !== 1 || previousFlips.y !== 1) {
    _galleryHost?.onFlip({ x: 1, y: 1 });
  }
}
function _rotate(delta: number): void {
  const next = (_rotation.value + delta + 360) % 360;
  if (next === _rotation.value) return;
  _rotation.value = next;
  _galleryHost?.onRotation(next);
}
function _flipAxis(axis: 'x' | 'y'): void {
  const next = { ..._flips.value, [axis]: -_flips.value[axis] };
  _flips.value = next;
  _galleryHost?.onFlip(next);
}
function _resetPan(): void {
  _panX.value = 0;
  _panY.value = 0;
}
function _onWheel(e: WheelEvent): void {
  if (!e.deltaY) return;
  const before = _scale.value;
  _zoom(e.deltaY < 0 ? 0.1 : -0.1);
  if (_scale.value !== before) e.preventDefault();
}
function _onPointerDown(e: PointerEvent): void {
  if (e.button !== 0 || _pointerStart) return;
  _pointerStart = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    panX: _panX.value,
    panY: _panY.value,
  };
  if (e.currentTarget instanceof HTMLElement && e.currentTarget.setPointerCapture) {
    e.currentTarget.setPointerCapture(e.pointerId);
  }
}
function _onPointerMove(e: PointerEvent): void {
  const start = _pointerStart;
  if (!start || start.id !== e.pointerId || _scale.value <= 1) return;
  _panX.value = start.panX + e.clientX - start.x;
  _panY.value = start.panY + e.clientY - start.y;
}
function _onPointerUp(e: PointerEvent): void {
  const start = _pointerStart;
  _pointerStart = null;
  if (!start || start.id !== e.pointerId) return;
  if (_scale.value > 1 || !_galleryHost) return;
  const distance = e.clientX - start.x;
  if (Math.abs(distance) > 36) _navigate(distance > 0 ? -1 : 1);
}
function _onPointerCancel(): void {
  _pointerStart = null;
}
function _onBackdropClick(_e: MouseEvent): void {
  _data.close();
}
function _onKey(e: KeyboardEvent): void {
  switch (e.key) {
    case 'ArrowLeft':
      e.preventDefault();
      _navigate(-1);
      break;
    case 'ArrowRight':
      e.preventDefault();
      _navigate(1);
      break;
    case 'Escape':
      if (!e.defaultPrevented) _data.close();
      break;
    case '+':
      e.preventDefault();
      _zoom(0.25);
      break;
    case '-':
      e.preventDefault();
      _zoom(-0.25);
      break;
  }
}
function _canNavigate(direction: -1 | 1): boolean {
  if (_galleryHost) return _galleryHost.canNavigate(direction);
  const next = _activeIndex.value + direction;
  return next >= 0 && next < _items.value.length;
}
function _onImageError(): void {
  _galleryHost?.onImageError(_activeIndex.value);
}
function _label(
  name:
    | 'toolbar'
    | 'zoomIn'
    | 'zoomOut'
    | 'rotateLeft'
    | 'rotateRight'
    | 'flipHorizontal'
    | 'flipVertical'
    | 'reset'
    | 'close'
    | 'previous'
    | 'next'
    | 'download',
): string {
  const defaults = {
    toolbar: 'Image controls',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    rotateLeft: 'Rotate left',
    rotateRight: 'Rotate right',
    flipHorizontal: 'Flip horizontally',
    flipVertical: 'Flip vertically',
    reset: 'Reset zoom',
    close: 'Close image viewer',
    previous: 'Previous image',
    next: 'Next image',
    download: 'Download image',
  };
  return _galleryHost?.labels()[name] ?? defaults[name];
}
watch(_current, _resetTransform);
defineExpose({
  scale: _scale,
  transform: _transform,
  zoom: _zoom,
  rotate: _rotate,
  flip: _flipAxis,
  resetTransform: _resetTransform,
});
</script>
<template>
  <neu-image-viewer-overlay
    ref="host"
    class="neu-iv"
    aria-modal="true"
    role="dialog"
    :aria-label="_data.ariaLabel"
    tabindex="0"
    @keydown="_onKey"
    @click="_onBackdropClick"
    ><div class="neu-iv__overlay" @click="$event.stopPropagation()"
      ><div class="neu-iv__toolbar"
        ><span class="neu-iv__counter">{{ _activeIndex + 1 }}{{ ' / ' }}{{ _items.length }}</span
        ><div class="neu-iv__toolbar-actions" role="group" :aria-label="_label('toolbar')"
          ><button
            type="button"
            class="neu-iv__btn"
            :aria-label="_label('zoomIn')"
            :title="_label('zoomIn')"
            @click="_zoom(0.25)"
            ><IconOutlet
              size="1.5rem"
              v-bind="{ '^size': '1.5rem' }"
              :icon="iconZoomIn"
              :fallbackPath="iconFallbackPath(iconZoomIn)"
              :fallbackText="iconFallbackText(iconZoomIn)" /></button
          ><button
            type="button"
            class="neu-iv__btn"
            :aria-label="_label('zoomOut')"
            :title="_label('zoomOut')"
            @click="_zoom(-0.25)"
            ><IconOutlet
              size="1.5rem"
              v-bind="{ '^size': '1.5rem' }"
              :icon="iconZoomOut"
              :fallbackPath="iconFallbackPath(iconZoomOut)"
              :fallbackText="iconFallbackText(iconZoomOut)" /></button
          ><template v-if="_galleryHost"
            ><button
              type="button"
              class="neu-iv__btn"
              :aria-label="_label('rotateLeft')"
              :title="_label('rotateLeft')"
              @click="_rotate(-90)"
              ><IconOutlet
                size="1.5rem"
                v-bind="{ '^size': '1.5rem' }"
                :icon="iconRotateCcw"
                :fallbackPath="iconFallbackPath(iconRotateCcw)"
                :fallbackText="iconFallbackText(iconRotateCcw)" /></button
            ><button
              type="button"
              class="neu-iv__btn"
              :aria-label="_label('rotateRight')"
              :title="_label('rotateRight')"
              @click="_rotate(90)"
              ><IconOutlet
                size="1.5rem"
                v-bind="{ '^size': '1.5rem' }"
                :icon="iconRotateCw"
                :fallbackPath="iconFallbackPath(iconRotateCw)"
                :fallbackText="iconFallbackText(iconRotateCw)" /></button
            ><button
              type="button"
              class="neu-iv__btn"
              :aria-label="_label('flipHorizontal')"
              :title="_label('flipHorizontal')"
              @click="_flipAxis('x')"
              ><IconOutlet
                size="1.5rem"
                v-bind="{ '^size': '1.5rem' }"
                :icon="iconFlipHorizontal"
                :fallbackPath="iconFallbackPath(iconFlipHorizontal)"
                :fallbackText="iconFallbackText(iconFlipHorizontal)" /></button
            ><button
              type="button"
              class="neu-iv__btn"
              :aria-label="_label('flipVertical')"
              :title="_label('flipVertical')"
              @click="_flipAxis('y')"
              ><IconOutlet
                size="1.5rem"
                v-bind="{ '^size': '1.5rem' }"
                :icon="iconFlipVertical"
                :fallbackPath="iconFallbackPath(iconFlipVertical)"
                :fallbackText="iconFallbackText(iconFlipVertical)" /></button
            ><a
              class="neu-iv__btn"
              :href="_current.src"
              :download="_downloadName"
              :aria-label="_label('download')"
              :title="_label('download')"
              ><IconOutlet
                size="1.5rem"
                v-bind="{ '^size': '1.5rem' }"
                :icon="iconDownload"
                :fallbackPath="iconFallbackPath(iconDownload)"
                :fallbackText="iconFallbackText(iconDownload)" /></a></template
          ><button
            type="button"
            class="neu-iv__btn"
            :aria-label="_label('reset')"
            :title="_label('reset')"
            @click="_resetTransform()"
            ><IconOutlet
              size="1.5rem"
              v-bind="{ '^size': '1.5rem' }"
              :icon="iconResetTransform"
              :fallbackPath="iconFallbackPath(iconResetTransform)"
              :fallbackText="iconFallbackText(iconResetTransform)" /></button
          ><button
            type="button"
            class="neu-iv__btn neu-iv__btn--close"
            :aria-label="_label('close')"
            :title="_label('close')"
            @click="_data.close()"
            ><IconOutlet
              size="1.5rem"
              v-bind="{ '^size': '1.5rem' }"
              :icon="iconX"
              :fallbackPath="iconFallbackPath(iconX)"
              :fallbackText="iconFallbackText(iconX)" /></button></div></div
      ><div
        class="neu-iv__stage"
        @wheel="_onWheel($event)"
        @pointerdown="_onPointerDown($event)"
        @pointermove="_onPointerMove($event)"
        @pointerup="_onPointerUp($event)"
        @pointercancel="_onPointerCancel()"
        ><img
          class="neu-iv__img"
          draggable="false"
          :src="_current.src"
          :alt="_current.alt"
          :style="{ transform: _transform }"
          @error="_onImageError()" /></div
      ><template v-if="_galleryHost?.captionTemplate()"
        ><div class="neu-iv__caption"
          ><component
            :is="_galleryHost?.captionTemplate()"
            :$implicit="_current"
            :index="_activeIndex" /></div></template
      ><template v-else-if="_current.caption"
        ><div class="neu-iv__caption">{{ _current.caption }}</div></template
      ><template v-if="_items.length > 1"
        ><button
          type="button"
          class="neu-iv__arrow neu-iv__arrow--prev"
          :aria-label="_label('previous')"
          :disabled="!_canNavigate(-1)"
          @click="_navigate(-1)"
          ><IconOutlet
            size="1.5rem"
            v-bind="{ '^size': '1.5rem' }"
            :icon="iconChevronLeft"
            :fallbackPath="iconFallbackPath(iconChevronLeft)"
            :fallbackText="iconFallbackText(iconChevronLeft)" /></button
        ><button
          type="button"
          class="neu-iv__arrow neu-iv__arrow--next"
          :aria-label="_label('next')"
          :disabled="!_canNavigate(1)"
          @click="_navigate(1)"
          ><IconOutlet
            size="1.5rem"
            v-bind="{ '^size': '1.5rem' }"
            :icon="iconChevronRight"
            :fallbackPath="iconFallbackPath(iconChevronRight)"
            :fallbackText="iconFallbackText(iconChevronRight)" /></button></template></div
  ></neu-image-viewer-overlay>
</template>
<style lang="scss" src="./neu-image-viewer.component.scss"></style>
