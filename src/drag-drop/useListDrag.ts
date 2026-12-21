import { onBeforeUnmount, watch } from 'vue';
import './drag-drop.css';
import { useNeuId } from '../internal/id';
import type { NeuDropEvent } from './types';

type PointerInput = MouseEvent | TouchEvent;
function point(event: PointerInput) {
  const input = 'touches' in event ? (event.touches[0] ?? event.changedTouches[0]) : event;
  return { x: input.clientX, y: input.clientY };
}
const handleAttrs = (disabled: boolean) => ({
  class: 'cdk-drag-handle neu-drag-handle',
  style: disabled
    ? undefined
    : 'touch-action:none;-webkit-user-drag:none;-webkit-tap-highlight-color:transparent;user-select:none',
});
const groupAttrs = { class: 'neu-drag-drop-group' };
const itemsOf = (zone: HTMLElement) =>
  Array.from(zone.querySelectorAll<HTMLElement>(':scope > .cdk-drag'));
const shift = (y: number) => 'translate3d(0px, ' + Math.round(y) + 'px, 0px)';

interface Columns {
  group: string;
  list: string;
  handle: string;
  hooks?: {
    start: (e: PointerInput) => void;
    move: (e: PointerInput, position: Point, distance: Point) => void;
    change: (previous: HTMLElement, current: HTMLElement) => void;
    finish: (e: PointerInput, distance: Point) => void;
    settings: (list: HTMLElement) => { orientation?: string; sortingDisabled?: boolean };
  };
  targets?: {
    accept: (data: unknown, id: string) => boolean;
    start: (data: unknown) => void;
    end: () => void;
  };
}
type Point = { x: number; y: number };
// The ordered lists use only pointer handles. Keyboard moves use the native toolbar buttons.
export function useListDrag<K extends string>(
  keys: readonly K[],
  scope: string,
  enabled: () => boolean,
  drop: (event: NeuDropEvent<unknown, string>, key: K) => void,
  wholeItem = false,
  columns?: Columns,
) {
  const ids = new Map(keys.map((k) => [k, useNeuId('cdk-drop-list-')]));
  const pointer = createPointerDrag(keys, scope, enabled, drop, wholeItem, columns, ids);
  const cancel = pointer.cancel;
  onBeforeUnmount(() => cancel?.());
  watch(enabled, (active) => {
    if (!active) cancel?.();
  });
  function zoneAttrs(key: K, label: string, role: string) {
    const disabled = !enabled();
    return {
      class: [
        'cdk-drop-list neu-drop-zone',
        { 'cdk-drop-list-disabled neu-drop-zone--disabled': disabled },
      ],
      role,
      'aria-label': label,
      id: ids.get(key),
      tabindex: disabled ? -1 : 0,
      'aria-keyshortcuts': disabled ? undefined : 'Enter Space Escape',
      'data-neu-drop-state': 'idle',
    };
  }
  return { zoneAttrs, dragAttrs: pointer.dragAttrs, groupAttrs, handleAttrs };
}
export function createPointerDrag<K extends string>(
  keys: readonly K[],
  scope: string,
  enabled: () => boolean,
  drop: (event: NeuDropEvent<unknown, string>, key: K) => void,
  wholeItem: boolean,
  columns: Columns | undefined,
  ids = new Map<K, string>(),
) {
  let cancel: (() => void) | undefined;
  const hooks = columns?.hooks;
  function dragAttrs(data: unknown, locked: boolean, role: string) {
    const disabled = locked || !enabled();
    const start = (event: PointerInput) => {
      if (disabled || cancel || ('button' in event ? event.button !== 0 : event.touches.length !== 1))
        return;
      const target = event.target as HTMLElement;
      if (!hooks && !wholeItem && !target.closest(columns?.handle ?? '.neu-drag-handle')) return;
      const el = event.currentTarget as HTMLElement;
      const zone = el.parentElement!;
      if (columns) el.style.setProperty('-webkit-tap-highlight-color', 'transparent');
      const group = zone.closest(columns?.group ?? '.neu-drag-drop-group')!;
      const zones =
        wholeItem || !group
          ? [zone]
          : Array.from(group.querySelectorAll<HTMLElement>(columns?.list ?? '.neu-drop-zone'));
      const doc = el.ownerDocument;
      const anchor = doc.createComment('drag origin');
      const initial = point(event),
        bounds = el.getBoundingClientRect();
      const rows = itemsOf(zone);
      const styled = new Set(rows.filter((row) => row.hasAttribute('style')));
      const rects = rows.map((item) => item.getBoundingClientRect());
      const previousIndex = rows.indexOf(el);
      const listeners = new AbortController();
      const options = { signal: listeners.signal, capture: true, passive: false };
      let preview: HTMLElement | undefined, placeholder: HTMLElement | undefined;
      let current = zone,
        index = previousIndex;
      function restore() {
        listeners.abort();
        cancel = undefined;
        if (!preview) {
          if (columns) el.style.removeProperty('-webkit-tap-highlight-color');
          return;
        }
        columns?.targets?.end();
        preview.hidePopover?.();
        preview.remove();
        el.classList.remove('cdk-drag-placeholder');
        el.style.removeProperty('pointer-events');
        el.style.removeProperty('display');
        placeholder?.remove();
        anchor.replaceWith(el);
        for (const row of rows) {
          if (row.style.transform) row.style.removeProperty('transform');
          if (current !== zone && !styled.has(row) && row.hasAttribute('style') && !row.style.length)
            row.removeAttribute('style');
        }
        el.style.removeProperty('-webkit-tap-highlight-color');
        for (const list of zones) {
          list.classList.remove(
            'cdk-drop-list-dragging',
            'cdk-drop-list-receiving',
            'neu-drop-zone--hover',
          );
          if (!wholeItem && (!columns || columns.targets)) list.dataset.neuDropState = 'idle';
          list.style.removeProperty('scroll-snap-type');
        }
      }
      cancel = restore;
      let distance = { x: 0, y: 0 };
      function move(e: PointerInput) {
        const { x, y } = point(e),
          dx = x - initial.x,
          dy = y - initial.y;
        const starting = !preview;
        distance = { x: dx, y: dy };
        if (!preview) {
          if (Math.abs(dx) + Math.abs(dy) < 5) return;
          columns?.targets?.start(data);
          hooks?.start(e);
          if (columns) (doc.activeElement as HTMLElement)?.blur();
          else el.blur();
          preview = el.cloneNode(true) as HTMLElement;
          preview.classList.add('cdk-drag-preview');
          preview.removeAttribute('id');
          preview.style.cssText =
            '-webkit-tap-highlight-color:transparent;pointer-events:none;margin:0 auto 0 0;position:fixed!important;top:0;left:0;z-index:1000;touch-action:none;-webkit-user-drag:none;user-select:none';
          preview.style.width = bounds.width + 'px';
          preview.style.height = bounds.height + 'px';
          preview.dir = doc.defaultView?.getComputedStyle(el).direction ?? 'ltr';
          preview.setAttribute('popover', 'manual');
          doc.body.append(preview);
          preview.showPopover?.();
          el.classList.add('cdk-drag-placeholder');
          el.style.setProperty('-webkit-tap-highlight-color', 'transparent');
          el.style.pointerEvents = 'none';
        }
        if (e.cancelable) e.preventDefault();
        preview.style.transform =
          'translate3d(' +
          Math.round(bounds.left + (hooks && starting ? 0 : dx)) +
          'px, ' +
          Math.round(bounds.top + (hooks && starting ? 0 : dy)) +
          'px, 0px)';
        const next =
          zones.find((list) => {
            if (columns?.targets && !(hooks && list === zone) && !columns.targets.accept(data, list.id))
              return false;
            const r = list.getBoundingClientRect();
            return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
          }) ?? current;
        if (next !== current) {
          placeholder?.remove();
          anchor.replaceWith(el);
          placeholder = undefined;
          hooks?.change(current, next);
          current = next;
          for (const row of rows) {
            row.style.removeProperty('transform');
            if (!styled.has(row) && row.hasAttribute('style') && !row.style.length)
              row.removeAttribute('style');
          }
          // Touch events keep targeting the original node. Detaching it prevents
          // subsequent moves, end and cancel from reaching the document.
          if (columns && current !== zone && !('touches' in event)) el.replaceWith(anchor);
          else el.style.display = current === zone ? '' : 'none';
          if (current !== zone) {
            placeholder = el.cloneNode(true) as HTMLElement;
            placeholder.style.display = '';
            if (columns?.targets && !hooks)
              Object.assign(placeholder.style, {
                touchAction: 'none',
                webkitUserDrag: 'none',
                userSelect: 'none',
              });
          }
        }
        for (const list of zones) {
          const hover = list === current && list !== zone;
          list.classList.toggle('cdk-drop-list-dragging', list === current);
          list.classList.toggle(
            'cdk-drop-list-receiving',
            list !== current &&
              (!columns?.targets || list === zone || columns.targets.accept(data, list.id)),
          );
          if (!columns || columns.targets) list.classList.toggle('neu-drop-zone--hover', hover);
          if (!wholeItem && (!columns || columns.targets))
            list.dataset.neuDropState = hover ? 'hover' : 'idle';
          list.style.scrollSnapType = list === current ? 'none' : '';
        }
        const settings = hooks?.settings(current);
        const horizontal = settings?.orientation === 'horizontal';
        const mixed = settings?.orientation === 'mixed';
        const axis = horizontal ? x : y;
        const low = horizontal ? 'left' : 'top',
          high = horizontal ? 'right' : 'bottom';
        if (current === zone && settings?.sortingDisabled) index = previousIndex;
        else if (current === zone && mixed) {
          const hit = rects.findIndex((r) => x >= r.left && x < r.right && y >= r.top && y < r.bottom);
          if (hit >= 0 && hit !== index) {
            if (!anchor.parentNode) el.before(anchor);
            index = hit;
            zone.insertBefore(el, hit > previousIndex ? rows[hit].nextSibling : rows[hit]);
          }
        } else if (current === zone) {
          const hit = rects.findIndex((r) => axis >= r[low] && axis < r[high]);
          if (hit >= 0) index = hit;
          else if (axis < rects[0][low]) index = 0;
          else if (axis >= rects.at(-1)![high]) index = rects.length - 1;
          const gap = rects.length > 1 ? rects[1][low] - rects[0][high] : 0;
          for (const [i, row] of rows.entries()) {
            const offset =
              i === previousIndex
                ? index > previousIndex
                  ? rects[index][high] - bounds[high]
                  : rects[index][low] - bounds[low]
                : i > previousIndex && i <= index
                  ? -((horizontal ? bounds.width : bounds.height) + gap)
                  : i < previousIndex && i >= index
                    ? (horizontal ? bounds.width : bounds.height) + gap
                    : 0;
            row.style.transform = offset
              ? horizontal
                ? 'translate3d(' + Math.round(offset) + 'px, 0px, 0px)'
                : shift(offset)
              : '';
          }
        } else if (placeholder) {
          const others = itemsOf(current).filter((row) => row !== placeholder);
          index = settings?.sortingDisabled
            ? -1
            : others.findIndex((row) => {
                const r = row.getBoundingClientRect();
                return mixed ? x >= r.left && x < r.right && y >= r.top && y < r.bottom : axis < r[high];
              });
          if (index < 0) index = others.length;
          current.insertBefore(placeholder, others[index] ?? null);
        }
        if (!starting) hooks?.move(e, { x, y }, distance);
      }
      function finish(e: PointerInput) {
        restore();
        if (!preview) return;
        hooks?.finish(e, distance);
        const key = columns
          ? (current.id as K)
          : wholeItem
            ? keys[0]
            : keys.find((k) => ids.get(k) === current.id);
        if (key !== undefined)
          drop(
            {
              data,
              scope: [scope],
              effect: 'move',
              targetData: key,
              interaction: 'pointer',
              previousIndex,
              currentIndex: index,
              originalEvent: e,
            },
            key,
          );
      }
      doc.addEventListener('mousemove', move, options);
      doc.addEventListener('mouseup', finish, options);
      doc.addEventListener('touchmove', move, options);
      doc.addEventListener('touchend', finish, options);
      doc.addEventListener('touchcancel', restore, options);
      doc.defaultView?.addEventListener('blur', restore, { signal: listeners.signal });
    };
    if (wholeItem || columns)
      return {
        class: ['cdk-drag', { 'cdk-drag-disabled': disabled }],
        onMousedown: start,
        onTouchstart: start,
      };
    return {
      class: ['cdk-drag neu-draggable', { 'cdk-drag-disabled neu-draggable--disabled': disabled }],
      role,
      tabindex: -1,
      'data-neu-drag-state': 'idle',
      onMousedown: start,
      onTouchstart: start,
    };
  }
  return { dragAttrs, cancel: () => cancel?.() };
}
