<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue';
import OverlayRoot from '../../../internal/OverlayRoot.vue';
const props = defineProps<{ origin: HTMLElement; id: string }>();
const emit = defineEmits<{ cancel: [] }>();
const box = ref<HTMLElement>(),
  panel = ref<HTMLElement>();
let observer: ResizeObserver | undefined;
let viewportWidth = 0;
let frame: number;
const showing = ref(false);
const listeners = new AbortController();
function form() {
  return panel.value?.querySelector('form');
}
function focus(last: boolean) {
  const elements = Array.from(
    form()?.querySelectorAll<HTMLElement>('button,input,select,textarea,a[href],[tabindex]') ?? [],
  ).filter((el) => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length);
  elements.at(last ? -1 : 0)?.focus();
}
function position() {
  const pane = panel.value,
    editor = form();
  if (!pane || !editor) return;
  const viewport = window.visualViewport;
  const w = Math.max(0, (viewport?.width ?? innerWidth) - 16),
    h = Math.max(0, (viewport?.height ?? innerHeight) - 16);
  editor.style.maxInlineSize = w + 'px';
  editor.style.maxBlockSize = h + 'px';
  pane.style.maxWidth = w + 'px';
  pane.style.maxHeight = h + 'px';
  const bounds = editor.getBoundingClientRect(),
    anchor = props.origin.getBoundingClientRect();
  const x = (viewport?.offsetLeft ?? 0) + 8,
    y = (viewport?.offsetTop ?? 0) + 8;
  const left = Math.max(x, Math.min(anchor.left, x + w - bounds.width));
  const tops = [anchor.bottom, anchor.top].map((point, i) => {
    const top = Math.max(y, Math.min(point - (i ? bounds.height : 0), y + h - bounds.height));
    const visible = Math.min(h, top + Math.round(bounds.height)) - top;
    return { point, top, visible };
  });
  const best = tops[1].visible > tops[0].visible ? tops[1] : tops[0];
  pane.style.left = anchor.left + 'px';
  pane.style.top = best.point + 'px';
  const dx = left - anchor.left,
    dy = best.top - best.point;
  pane.style.transform = [dx ? 'translateX(' + dx + 'px)' : '', dy ? 'translateY(' + dy + 'px)' : '']
    .filter(Boolean)
    .join(' ');
}
function outside(e: Event) {
  if (e.target instanceof Element && e.target.closest('.cdk-overlay-pane')) return;
  if (
    e.type === 'scroll' &&
    [document, document.body, document.documentElement].some((el) => e.target === el) &&
    document.activeElement?.matches(
      '.cdk-overlay-container input,.cdk-overlay-container textarea,.cdk-overlay-container [contenteditable=true]',
    )
  )
    return;
  emit('cancel');
}
onMounted(() => {
  box.value?.showPopover?.();
  frame = requestAnimationFrame(() => (showing.value = true));
  position();
  const editor = form();
  if (editor) {
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(position);
      observer.observe(editor);
    }
    editor.focus({ preventScroll: true });
  }
  viewportWidth = window.visualViewport?.width ?? innerWidth;
  const signal = listeners.signal;
  for (const name of ['scroll', 'wheel', 'touchmove'])
    document.addEventListener(name, outside, { capture: true, passive: true, signal });
  window.addEventListener(
    'resize',
    () => {
      if (viewportWidth !== (window.visualViewport?.width ?? innerWidth)) emit('cancel');
      else position();
    },
    { signal },
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (
        e.key === 'Escape' &&
        !e.defaultPrevented &&
        box.value?.matches(':popover-open') &&
        !box.value.nextElementSibling
      )
        emit('cancel');
    },
    { signal },
  );
});
onBeforeUnmount(() => {
  listeners.abort();
  cancelAnimationFrame(frame);
  observer?.disconnect();
});
</script>
<template>
  <OverlayRoot :origin="origin">
    <div
      ref="box"
      popover="manual"
      class="cdk-overlay-popover cdk-overlay-connected-position-bounding-box"
      dir="ltr"
      style="inset: 0 auto auto 0; height: 100%; width: 100%"
    >
      <div
        class="cdk-overlay-backdrop cdk-overlay-transparent-backdrop"
        :class="{ 'cdk-overlay-backdrop-showing': showing }"
        @click="emit('cancel')" />
      <div class="cdk-overlay-pane" :id="id" ref="panel">
        <div
          tabindex="0"
          class="cdk-visually-hidden cdk-focus-trap-anchor"
          aria-hidden="true"
          @focus="focus(true)"
        />
        <slot />
        <div
          tabindex="0"
          class="cdk-visually-hidden cdk-focus-trap-anchor"
          aria-hidden="true"
          @focus="focus(false)"
        /> </div></div
  ></OverlayRoot>
</template>
