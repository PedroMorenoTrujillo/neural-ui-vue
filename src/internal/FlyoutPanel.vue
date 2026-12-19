<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import OverlayRoot from './OverlayRoot.vue';
const props = defineProps<{
  origin: HTMLElement;
  id: string;
  side: boolean;
  rtl: boolean;
  margin: number;
  gap: number;
}>();
const emit = defineEmits<{ attach: [HTMLElement]; keyboard: [KeyboardEvent] }>();
const box = ref<HTMLElement>(),
  panel = ref<HTMLElement>();
function position() {
  const pane = panel.value;
  if (!pane) return;
  const origin = props.origin.getBoundingClientRect();
  const { width, height } = pane.getBoundingClientRect();
  const { margin, gap, rtl, side } = props;
  const { clientWidth: w, clientHeight: h } = document.documentElement;
  const W = w - 2 * margin,
    H = h - 2 * margin;
  const candidates = [false, true].map((flip) => {
    const end = side ? rtl !== flip : rtl;
    const above = !side && flip;
    const x = side
      ? end
        ? origin.left - width
        : origin.right
      : end
        ? origin.right - width
        : origin.left;
    const y = side ? origin.top : above ? origin.top - height : origin.bottom;
    const dx = side ? (end ? -gap : gap) : 0,
      dy = side ? 0 : above ? -gap : gap;
    const left = x + dx,
      top = y + dy;
    const area =
      Math.max(0, Math.min(W, left + Math.round(width)) - Math.max(0, left)) *
      Math.max(0, Math.min(H, top + Math.round(height)) - Math.max(0, top));
    return { x, y, dx, dy, end, above, area };
  });
  const best = candidates[1].area > candidates[0].area ? candidates[1] : candidates[0];
  const push = (start: number, size: number, available: number) =>
    start < margin ? margin : size > available ? start : Math.min(start, available - size);
  const fits = best.area === Math.round(width) * Math.round(height);
  const x = fits ? best.x : push(best.x, Math.round(width), W);
  const y = fits ? best.y : push(best.y, Math.round(height), H);
  Object.assign(pane.style, {
    top: best.above ? '' : y + 'px',
    bottom: best.above ? h - y - height + 'px' : '',
    left: best.end ? '' : x + 'px',
    right: best.end ? w - x - width + 'px' : '',
    transform: best.dx
      ? 'translateX(' + best.dx + 'px)'
      : best.dy
        ? 'translateY(' + best.dy + 'px)'
        : '',
  });
}
const listeners = new AbortController();
onMounted(() => {
  box.value?.showPopover?.();
  position();
  const { signal } = listeners;
  document.addEventListener(
    'keydown',
    (e) => {
      if (!box.value?.nextElementSibling) emit('keyboard', e);
    },
    { signal },
  );
  window.addEventListener('resize', position, { signal });
  window.addEventListener('scroll', position, { capture: true, signal });
  if (panel.value) emit('attach', panel.value);
});
watch(
  () => [props.origin, props.side, props.rtl],
  () => nextTick(position),
);
onBeforeUnmount(() => listeners.abort());
</script>
<template>
  <OverlayRoot :origin="origin"
    ><div
      ref="box"
      popover="manual"
      class="cdk-overlay-popover cdk-overlay-connected-position-bounding-box"
      dir="ltr"
      style="inset: 0 auto auto 0; height: 100%; width: 100%"
      ><div ref="panel" :id="id" class="cdk-overlay-pane"><slot /></div></div
  ></OverlayRoot>
</template>
