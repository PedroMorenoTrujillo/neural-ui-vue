<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue';
const props = withDefaults(
  defineProps<{
    origin: HTMLElement;
    margin: number;
    side?: 'top' | 'bottom' | 'left' | 'right';
    paneId: string;
    backdropClass?: string;
    backdrop?: boolean | null;
    startOnly?: boolean;
    width?: string | null;
    gap?: number;
    align?: 'start' | 'end' | 'bottom';
  }>(),
  { backdrop: true },
);
const emit = defineEmits<{
  outside: [MouseEvent];
  attached: [];
  placed: [boolean];
  keydown: [KeyboardEvent];
}>();
const box = ref<HTMLElement>(),
  pane = ref<HTMLElement>();
function position() {
  const el = pane.value;
  if (!el) return;
  const origin = props.origin.getBoundingClientRect();
  const { clientWidth: w, clientHeight: h } = document.documentElement;
  const m = props.margin;
  const { width, height } = el.getBoundingClientRect();
  const W = w - 2 * m,
    H = h - 2 * m;
  const gap = props.gap ?? 8;
  if (props.side) {
    const side = props.side;
    const horizontal = side === 'left' || side === 'right';
    const before = side === 'left' || side === 'top';
    const start = horizontal ? origin.left : origin.top,
      end = horizontal ? origin.right : origin.bottom;
    const room = (horizontal ? w : h) - end;
    const size = (horizontal ? width : height) + gap;
    const reverse = before ? start >= size || start >= room : room < size && start > room;

    const cx = (origin.left + origin.right) / 2,
      cy = (origin.top + origin.bottom) / 2;
    const dx = Math.min(cx, w - cx),
      dy = Math.min(cy, h - cy);
    const edge = reverse ? 'flex-end' : 'flex-start';
    const boxStyle = box.value!.style;
    const offset = 'translate' + (horizontal ? 'X' : 'Y') + '(' + (reverse ? -gap : gap) + 'px)';
    const x = horizontal ? (reverse ? origin.left - width : origin.right) : cx - width / 2;
    const y = horizontal ? cy - height / 2 : reverse ? origin.top - height : origin.bottom;
    const sx = x + (horizontal ? (reverse ? -gap : gap) : 0),
      sy = y + (!horizontal ? (reverse ? -gap : gap) : 0);
    if (sx < 0 || sy < 0 || sx + Math.round(width) > W || sy + Math.round(height) > H) {
      Object.assign(boxStyle, {
        inset: '0 auto auto 0',
        height: '100%',
        width: '100%',
        alignItems: '',
        justifyContent: '',
      });
      const left = Math.max(m, Math.min(x, W - Math.round(width))),
        top = Math.max(m, Math.min(y, H - Math.round(height)));
      Object.assign(el.style, {
        position: '',
        left: horizontal && reverse ? '' : left + 'px',
        right: horizontal && reverse ? w - left - width + 'px' : '',
        top: !horizontal && reverse ? '' : top + 'px',
        bottom: !horizontal && reverse ? h - top - height + 'px' : '',
        transform: offset,
      });
      return;
    }
    Object.assign(el.style, { left: '', right: '', top: '', bottom: '' });
    Object.assign(boxStyle, {
      width: (horizontal ? (reverse ? origin.left - m : W - origin.right) : 2 * dx) + 'px',
      height: (horizontal ? 2 * dy : reverse ? origin.top - m : h - origin.bottom - m) + 'px',
      left: horizontal ? (reverse ? 'auto' : origin.right + 'px') : cx - dx + 'px',
      right: horizontal && reverse ? w - origin.left + 'px' : 'auto',
      top: horizontal ? cy - dy + 'px' : reverse ? 'auto' : origin.bottom + 'px',
      bottom: !horizontal && reverse ? h - origin.top + 'px' : 'auto',
      alignItems: horizontal ? edge : 'center',
      justifyContent: horizontal ? 'center' : edge,
    });
    Object.assign(el.style, { position: 'static', transform: offset });
    return;
  }
  const candidates =
    props.align === 'bottom'
      ? [
          { end: false, above: false },
          { end: true, above: false },
          { end: false, above: true },
        ]
      : props.align === 'start'
        ? [
            { end: false, above: false },
            { end: false, above: true },
            { end: true, above: false },
            { end: true, above: true },
          ]
        : [
            { end: true, above: false },
            { end: true, above: true },
            { end: false, above: false },
          ];
  const options = candidates
    .filter((c) => !props.startOnly || !c.end)
    .map(({ end, above }) => {
      const x = end ? origin.right - width : origin.left,
        y = above ? origin.top - height : origin.bottom;
      const shifted = y + (above ? -gap : gap);
      const visibleWidth = Math.max(0, Math.min(x + Math.round(width), W) - Math.max(0, x));
      const visibleHeight = Math.max(
        0,
        Math.min(shifted + Math.round(height), H) - Math.max(0, shifted),
      );
      return { end, above, x, y, area: visibleWidth * visibleHeight };
    });
  // Use the first complete fit, then the candidate with the most visible area.
  const best = options.reduce((first, next) => (next.area > first.area ? next : first));
  const push = (start: number, size: number, available: number) =>
    start < m ? m : size > available ? start : Math.min(start, available - size);
  const fits = best.area === Math.round(width) * Math.round(height);
  // A start-only panel cannot flip to the other edge. W already excludes
  // both margins, so convert the right limit back into viewport coordinates.
  const x = props.startOnly && best.x + width > w - m
    ? Math.max(m, w - m - width)
    : fits ? best.x : push(best.x, Math.round(width), W);
  const y = fits ? best.y : push(best.y, Math.round(height), H);
  emit('placed', best.above);
  Object.assign(el.style, {
    top: best.above ? '' : y + 'px',
    bottom: best.above ? h - y - height + 'px' : '',
    left: best.end ? '' : x + 'px',
    right: best.end ? w - x - width + 'px' : '',
    transform: gap ? 'translateY(' + (best.above ? -gap : gap) + 'px)' : '',
  });
}
const keydown = (event: KeyboardEvent) => emit('keydown', event);
const backdropVisible = ref(false);
let frame: number;
onMounted(() => {
  box.value?.showPopover?.();
  position();
  frame = requestAnimationFrame(() => {
    backdropVisible.value = true;
  });
  document.addEventListener('keydown', keydown);
  window.addEventListener('resize', position);
  window.addEventListener('scroll', position, true);
  emit('attached');
});
onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
  document.removeEventListener('keydown', keydown);
  window.removeEventListener('resize', position);
  window.removeEventListener('scroll', position, true);
});
defineExpose({ position });
</script>
<template>
  <Teleport to="body"
    ><div class="cdk-overlay-container"
      ><div
        ref="box"
        popover="manual"
        class="cdk-overlay-popover cdk-overlay-connected-position-bounding-box"
        dir="ltr"
        style="inset: 0 auto auto 0; height: 100%; width: 100%"
        ><div
          v-if="backdrop !== false"
          class="cdk-overlay-backdrop"
          :class="[
            backdropClass ?? 'cdk-overlay-transparent-backdrop',
            { 'cdk-overlay-backdrop-showing': backdropVisible },
          ]"
          @click="emit('outside', $event)"
          ><slot name="backdrop" /></div
        ><div :id="paneId" ref="pane" :style="width ? { width } : undefined" class="cdk-overlay-pane"
          ><slot /></div></div></div
  ></Teleport>
</template>
