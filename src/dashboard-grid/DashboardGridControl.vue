<script setup lang="ts">
import { inject, onBeforeUnmount, ref, watch, Fragment, type VNode } from 'vue';
import { NEURAL_LOCALE } from '../foundation/locale';
import { useNeuId } from '../internal/id';
import { useComponentStyles } from '../internal/component-styles';
import styles from './neu-dashboard-grid.component.scss?inline';
import type { NeuDashboardTileConfig } from './types';
useComponentStyles('dashboard-grid', styles);
const props = withDefaults(
  defineProps<{ tiles?: readonly NeuDashboardTileConfig[]; columns?: number }>(),
  { tiles: () => [], columns: 3 },
);
const emit = defineEmits<{ orderChange: [readonly NeuDashboardTileConfig[]] }>();
const es = inject(NEURAL_LOCALE, 'en').toLowerCase().startsWith('es');
const id = useNeuId('cdk-drop-list-');
const host = ref<HTMLElement>();
function moveLabel(title: string) {
  return es
    ? 'Mover ' + title + '; usa las flechas para reordenar'
    : 'Move ' + title + '; use arrow keys to reorder';
}
function propose(key: string, index: number) {
  const order = [...props.tiles],
    from = order.findIndex((t) => t.id === key);
  if (from < 0 || index < 0 || index >= order.length || from === index) return;
  order.splice(index, 0, order.splice(from, 1)[0]);
  emit('orderChange', order);
}
function handleKey(event: KeyboardEvent, key: string) {
  const rtl = host.value?.ownerDocument.defaultView?.getComputedStyle(host.value).direction === 'rtl';
  const delta =
    event.key === 'ArrowUp'
      ? -1
      : event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft'
          ? rtl
            ? 1
            : -1
          : event.key === 'ArrowRight'
            ? rtl
              ? -1
              : 1
            : 0;
  if (!delta) return;
  event.preventDefault();
  propose(key, props.tiles.findIndex((t) => t.id === key) + delta);
}
function project(nodes: VNode[] = []) {
  const slots = new Map<string | undefined, VNode[]>();
  function append(node: VNode) {
    if (node.type === Fragment && Array.isArray(node.children)) {
      (node.children as VNode[]).forEach(append);
      return;
    }
    const tile = props.tiles.find((t) => t.id === node.props?.['data-tile-id'])?.id;
    if (!slots.has(tile)) slots.set(tile, []);
    slots.get(tile)!.push(node);
  }
  nodes.forEach(append);
  return slots;
}
const Content = (props: { nodes?: VNode[] }) => props.nodes ?? [];
type PointerInput = MouseEvent | TouchEvent;
let cancel: (() => void) | undefined;
onBeforeUnmount(() => cancel?.());
watch(
  () => props.tiles,
  () => cancel?.(),
  { flush: 'sync' },
);
function start(event: PointerInput, tile: NeuDashboardTileConfig) {
  if (cancel || ('button' in event ? event.button !== 0 : event.touches.length !== 1)) return;
  const button = event.currentTarget as HTMLElement;
  const item = button.parentElement!,
    grid = item.parentElement!,
    doc = item.ownerDocument;
  const initial = 'touches' in event ? event.touches[0] : event;
  const listeners = new AbortController();
  const options = { signal: listeners.signal, capture: true, passive: false };
  const anchor = doc.createComment('tile');
  let preview: HTMLElement | undefined,
    placeholder: HTMLElement | undefined,
    cancelled = false;
  function restore() {
    listeners.abort();
    cancel = undefined;
    if (!preview) return;
    preview.hidePopover?.();
    preview.remove();
    placeholder?.remove();
    anchor.replaceWith(item);
    grid.classList.remove('cdk-drop-list-dragging');
    grid.style.removeProperty('scroll-snap-type');
  }
  cancel = restore;
  function move(e: PointerInput) {
    const point = 'touches' in e ? e.touches[0] : e;
    const x = point.clientX,
      y = point.clientY;
    if (!preview) {
      if (Math.abs(x - initial.clientX) + Math.abs(y - initial.clientY) < 5) return;
      button.blur();
      preview = doc.createElement('div');
      preview.className = 'neu-dg__preview cdk-drag-preview';
      preview.textContent = tile.title ?? tile.id;
      preview.dir = doc.defaultView?.getComputedStyle(grid).direction ?? 'ltr';
      preview.style.cssText =
        'pointer-events:none;margin:0 auto 0 0;position:fixed!important;top:0;left:0;z-index:1000;touch-action:none;-webkit-user-drag:none;-webkit-tap-highlight-color:transparent;user-select:none';
      preview.setAttribute('popover', 'manual');
      doc.body.append(preview);
      preview.showPopover?.();
      placeholder = doc.createElement('div');
      placeholder.className = 'neu-dg__placeholder cdk-drag-placeholder';
      placeholder.style.pointerEvents = 'none';
      item.replaceWith(anchor, placeholder);
      grid.classList.add('cdk-drop-list-dragging');
      grid.style.scrollSnapType = 'none';
      doc.addEventListener(
        'keydown',
        (key) => {
          if (key.key === 'Escape') {
            key.preventDefault();
            cancelled = true;
          }
        },
        options,
      );
    }
    if (e.cancelable) e.preventDefault();
    preview.style.transform = 'translate3d(' + Math.round(x) + 'px, ' + Math.round(y) + 'px, 0px)';
    const over = doc.elementFromPoint(x, y)?.closest('.neu-dg__tile');
    if (over?.parentElement === grid && placeholder) {
      const rows = Array.from(grid.children);
      if (rows.indexOf(over) > rows.indexOf(placeholder)) over.after(placeholder);
      else over.before(placeholder);
    }
  }
  function finish() {
    if (!preview || !placeholder) return restore();
    const index = Array.from(grid.children).indexOf(placeholder);
    const destination = placeholder.getBoundingClientRect();
    listeners.abort();
    const moving = preview;
    moving.classList.add('cdk-drag-animating');
    moving.style.transform =
      'translate3d(' + Math.round(destination.x) + 'px, ' + Math.round(destination.y) + 'px, 0px)';
    Promise.allSettled(moving.getAnimations().map((anim) => anim.finished)).then(() => {
      if (cancel !== restore) return;
      restore();
      if (!cancelled) propose(tile.id, index);
    });
  }
  doc.addEventListener('mousemove', move, options);
  doc.addEventListener('touchmove', move, options);
  doc.addEventListener('mouseup', finish, options);
  doc.addEventListener('touchend', finish, options);
  doc.addEventListener('touchcancel', restore, options);
  doc.defaultView?.addEventListener('blur', restore, { signal: listeners.signal });
}
</script>
<template>
  <neu-dashboard-grid class="neu-dg" ref="host" :style="{ '--neu-dg-cols': columns }">
    <template v-for="content in [project($slots.default?.())]" :key="id">
      <div class="neu-dg__projection-source" aria-hidden="true"
        ><Content :nodes="content.get(undefined)"
      /></div>
      <div
        class="cdk-drop-list neu-dg__grid"
        cdkdroplist=""
        cdkdroplistorientation="mixed"
        role="list"
        :id="id"
      >
        <div
          v-for="tile in tiles"
          :key="tile.id"
          class="cdk-drag neu-dg__tile"
          role="listitem"
          cdkdrag=""
          :style="{ '--tile-cols': tile.cols ?? 1, '--tile-rows': tile.rows ?? 1 }"
        >
          <button
            type="button"
            class="cdk-drag-handle neu-dg__tile-handle"
            cdkdraghandle=""
            :aria-label="moveLabel(tile.title || tile.id)"
            style="
              touch-action: none;
              -webkit-user-drag: none;
              -webkit-tap-highlight-color: transparent;
              user-select: none;
            "
            @keydown="handleKey($event, tile.id)"
            @mousedown="start($event, tile)"
            @touchstart="start($event, tile)"
          >
            <span v-if="tile.title" class="neu-dg__tile-title">{{ tile.title }}</span><span
              class="neu-dg__handle-icon"
              aria-hidden="true"
              >⠿</span
            >
          </button>
          <div class="neu-dg__tile-content" tabindex="0"
            ><div class="neu-dg__tile-slot" :data-slot-id="tile.id"
              ><Content :nodes="content.get(tile.id)" /></div
          ></div>
        </div>
      </div>
    </template>
  </neu-dashboard-grid>
</template>
