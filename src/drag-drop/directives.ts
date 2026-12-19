import type { ObjectDirective, App, DirectiveBinding } from 'vue';
import { nextNeuId } from '../internal/id';
import { createPointerDrag } from './useListDrag';
import type {
  NeuDragScope,
  NeuDragEffect,
  NeuDragEvent,
  NeuDragEndEvent,
  NeuDragMoveEvent,
  NeuDropOrientation,
  NeuDropEvent,
  NeuDropAccept,
} from './types';
type Disabled = { disabled?: boolean };
interface Common extends Disabled {
  scope?: NeuDragScope;
  effect?: NeuDragEffect;
  role?: string | null;
  ariaLabel?: string | null;
  tabIndex?: number;
}
export interface NeuDraggableOptions<T = unknown> extends Common {
  data: T;
  keyboardEnabled?: boolean;
  pointerEnabled?: boolean;
  dragStart?: (e: NeuDragEvent<T>) => void;
  dragEnd?: (e: NeuDragEndEvent<T>) => void;
  dragMove?: (e: NeuDragMoveEvent<T>) => void;
}
export interface NeuDropZoneOptions<T = unknown, Z = unknown> extends Common {
  data?: Z;
  accept?: NeuDropAccept<T, Z> | null;
  sortingDisabled?: boolean;
  orientation?: NeuDropOrientation;
  dragEnter?: (e: NeuDropEvent<T, Z>) => void;
  dragLeave?: (e: NeuDropEvent<T, Z>) => void;
  drop?: (e: NeuDropEvent<T, Z>) => void;
}
type NodeState = {
  host: HTMLElement;
  events: AbortController;
  registry: Registry;
  options: Common;
  group?: HTMLElement;
  destroy?: () => void;
};
type Source = NodeState & { options: NeuDraggableOptions };
type Zone = NodeState & { options: NeuDropZoneOptions };
type Session = { source: Source; event: NeuDragEvent<unknown> };
type Registry = { sources: Set<Source>; zones: Set<Zone>; session?: Session };
const apps = new WeakMap<App, Registry>(),
  nodes = new WeakMap<HTMLElement, NodeState>(),
  groups = new WeakMap<HTMLElement, boolean>(),
  handles = new WeakMap<HTMLElement, boolean>();
const app = (binding: DirectiveBinding): App => binding.instance!.$.appContext.app;
function registry(b: DirectiveBinding) {
  const key = app(b);
  let r = apps.get(key);
  if (!r) {
    r = { sources: new Set(), zones: new Set() };
    apps.set(key, r);
  }
  return r;
}
function scope(o: Common) {
  const s = o.scope ?? 'default';
  return typeof s === 'string' ? [s] : [...s];
}
function disabled(n: NodeState) {
  return !!(n.options.disabled || (n.group && groups.get(n.group)));
}
function accepts(z: Zone, e: NeuDragEvent<unknown>) {
  return (
    !disabled(z) &&
    e.scope.some((k) => scope(z.options).includes(k)) &&
    (z.options.accept?.(e.data, z.options.data) ?? true)
  );
}
function dropData(
  z: Zone,
  e: NeuDragEvent<unknown>,
  originalEvent: NeuDragEvent<unknown>['originalEvent'],
): NeuDropEvent<unknown> {
  return { ...e, effect: z.options.effect ?? 'move', targetData: z.options.data, originalEvent };
}
const shortcuts = 'Enter Space Escape';
function props(o: Common, source: boolean, off = !!o.disabled, active = false) {
  const role = o.role === undefined ? 'button' : o.role;
  const hidden = source && (role === 'presentation' || role === 'none');
  const keyboard = !source || (o as NeuDraggableOptions).keyboardEnabled !== false;
  const name = source ? 'neu-draggable' : 'neu-drop-zone',
    cdk = source ? 'cdk-drag' : 'cdk-drop-list';
  const disabledRole =
    !role || hidden || ['group', 'listbox', 'list'].includes(role) || (source && role === 'listitem');
  return {
    class: [
      name,
      cdk,
      ...(active ? [name + '--active'] : []),
      ...(off ? [name + '--disabled'] : []),
      ...(off || (source && (o as NeuDraggableOptions).pointerEnabled === false)
        ? [cdk + '-disabled']
        : []),
    ].join(' '),
    role,
    tabindex: hidden ? null : off ? -1 : (o.tabIndex ?? 0),
    'aria-label': hidden ? null : o.ariaLabel,
    'aria-disabled': off && !disabledRole ? 'true' : null,
    'aria-pressed': keyboard && source && role === 'button' ? String(active) : null,
    'aria-keyshortcuts': keyboard && !off ? shortcuts : null,
    [source ? 'data-neu-drag-state' : 'data-neu-drop-state']: active ? 'active' : 'idle',
  };
}
function sync(n: NodeState, source: boolean) {
  const session = n.registry.session;
  const active = !!session && (source ? session.source === n : accepts(n as Zone, session.event));
  const attrs = props(n.options, source, disabled(n), active);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'class') {
      const classes = String(value).split(' ');
      const name = source ? 'neu-draggable' : 'neu-drop-zone';
      for (const c of [
        name + '--active',
        name + '--disabled',
        source ? 'cdk-drag-disabled' : 'cdk-drop-list-disabled',
      ])
        n.host.classList.toggle(c, classes.includes(c));
      n.host.classList.add(...classes);
    } else if (value == null) n.host.removeAttribute(key);
    else n.host.setAttribute(key, String(value));
  }
}
function refresh(r: Registry) {
  for (const s of r.sources) sync(s, true);
  for (const z of r.zones) sync(z, false);
}
function finish(r: Registry, e: KeyboardEvent | null, cancelled: boolean, restore = true) {
  const s = r.session;
  if (!s) return;
  r.session = undefined;
  refresh(r);
  s.source.options.dragEnd?.({ ...s.event, originalEvent: e, distance: { x: 0, y: 0 }, cancelled });
  if (restore) s.source.host.focus();
}
function key(n: NodeState, source: boolean, e: KeyboardEvent) {
  if (e.target !== n.host) return;
  const r = n.registry,
    s = r.session;
  if (e.key === 'Escape' && s && (!source || s.source === n)) {
    e.preventDefault();
    e.stopPropagation();
    finish(r, e, true);
    return;
  }
  if (disabled(n) || !['Enter', ' '].includes(e.key)) return;
  if (source) {
    const src = n as Source,
      o = src.options;
    if (o.keyboardEnabled === false) return;
    e.preventDefault();
    e.stopPropagation();
    if (s?.source === src) {
      finish(r, e, true);
      return;
    }
    finish(r, e, true, false);
    const event: NeuDragEvent<unknown> = {
      data: o.data,
      effect: o.effect ?? 'move',
      scope: scope(o),
      interaction: 'keyboard',
      originalEvent: e,
    };
    r.session = { source: src, event };
    refresh(r);
    o.dragStart?.(event);
  } else if (s && accepts(n as Zone, s.event)) {
    e.preventDefault();
    e.stopPropagation();
    const zone = n as Zone;
    zone.options.drop?.(dropData(zone, s.event, e));
    finish(r, e, false);
  }
}
function mount(host: HTMLElement, b: DirectiveBinding, source: boolean) {
  const r = registry(b),
    events = new AbortController();
  const n: NodeState = { host, options: { ...b.value }, events, registry: r };
  nodes.set(host, n);
  if (source) r.sources.add(n as Source);
  else {
    r.zones.add(n as Zone);
    host.id = nextNeuId(app(b), 'cdk-drop-list-');
  }
  sync(n, source);
  host.addEventListener('keydown', (e) => key(n, source, e), { signal: events.signal });
  if (source) pointer(n as Source);
}
function syncHandles(n: NodeState) {
  for (const el of n.host.querySelectorAll<HTMLElement>('.neu-drag-handle')) {
    const off =
      handles.get(el) ||
      n.options.disabled ||
      (n.options as NeuDraggableOptions).pointerEnabled === false;
    for (const [k, v] of Object.entries(handleStyles)) Object.assign(el.style, { [k]: off ? '' : v });
  }
}
function attach(host: HTMLElement, source: boolean) {
  const n = nodes.get(host)!;
  n.group = host.parentElement?.closest<HTMLElement>('.neu-drag-drop-group') ?? undefined;
  sync(n, source);
  if (source) syncHandles(n);
}
function remove(host: HTMLElement) {
  const n = nodes.get(host)!;
  n.events.abort();
  n.destroy?.();
  const r = n.registry;
  r.sources.delete(n as Source);
  r.zones.delete(n as Zone);
  if (r.session?.source === n) {
    r.session = undefined;
    refresh(r);
  }
  nodes.delete(host);
}
function directive<T extends Common>(source: boolean): ObjectDirective<HTMLElement, T> {
  return {
    getSSRProps: (b) => ({
      ...props(b.value, source),
      ...(!source ? { id: nextNeuId(app(b), 'cdk-drop-list-') } : {}),
    }),
    beforeMount(el, b) {
      mount(el, b, source);
    },
    mounted(el) {
      attach(el, source);
    },
    updated(el, b) {
      const n = nodes.get(el)!;
      n.options = { ...b.value };
      sync(n, source);
      if (source) syncHandles(n);
    },
    beforeUnmount: remove,
  };
}
export const vNeuDraggable = directive<NeuDraggableOptions>(true);
export const vNeuDropZone = directive<NeuDropZoneOptions>(false);
function group(el: HTMLElement, b: DirectiveBinding<Disabled | undefined>) {
  const off = !!b.value?.disabled;
  groups.set(el, off);
  el.classList.add('neu-drag-drop-group');
  const r = registry(b);
  if (off && r.session?.source.group === el) finish(r, null, true, false);
  else refresh(r);
}
export const vNeuDragDropGroup: ObjectDirective<HTMLElement, Disabled | undefined> = {
  getSSRProps: () => ({ class: 'neu-drag-drop-group' }),
  beforeMount: group,
  updated: group,
  beforeUnmount: (el) => {
    groups.delete(el);
  },
};
const handleClass = 'cdk-drag-handle neu-drag-handle';
const handleStyles = {
  touchAction: 'none',
  webkitUserDrag: 'none',
  webkitTapHighlightColor: 'transparent',
  userSelect: 'none',
};
function handle(el: HTMLElement, b: DirectiveBinding<Disabled | undefined>) {
  const off = !!b.value?.disabled;
  handles.set(el, off);
  el.classList.add(...handleClass.split(' '));
  for (const [k, v] of Object.entries(handleStyles)) Object.assign(el.style, { [k]: off ? '' : v });
}
export const vNeuDragHandle: ObjectDirective<HTMLElement, Disabled | undefined> = {
  getSSRProps: (b) => ({ class: handleClass, style: b.value?.disabled ? undefined : handleStyles }),
  beforeMount: handle,
  updated: handle,
  beforeUnmount: (el) => {
    handles.delete(el);
  },
};
function pointer(n: Source) {
  const el = n.host,
    signal = n.events.signal;
  let busy = false;
  const start = (e: MouseEvent | TouchEvent) => {
    const o = n.options;
    if (
      disabled(n) ||
      o.pointerEnabled === false ||
      busy ||
      ('button' in e ? e.button !== 0 : e.touches.length !== 1)
    )
      return;
    const grip = (e.target as Element).closest<HTMLElement>('.neu-drag-handle');
    if (el.querySelector('.neu-drag-handle') && (!grip || handles.get(grip))) return;
    const base: NeuDragEvent<unknown> = {
      data: o.data,
      effect: o.effect ?? 'move',
      scope: scope(o),
      interaction: 'pointer',
      originalEvent: e,
    };
    const parent = el.parentElement;
    if (!parent || !nodes.has(parent)) {
      freeDrag(n, e, base);
      return;
    }
    const zone = (id: string) => [...n.registry.zones].find((z) => z.host.id === id)!;
    const pointer = createPointerDrag<string>(
      [],
      '',
      () => true,
      (event, id) => {
        const target = zone(id);
        if (target && accepts(target, base))
          target.options.drop?.({
            ...dropData(target, base, event.originalEvent),
            previousIndex: event.previousIndex,
            currentIndex: event.currentIndex,
          });
      },
      false,
      {
        group: '.neu-drag-drop-group',
        list: '.neu-drop-zone',
        handle: '.neu-drag-handle',
        targets: {
          accept: (_, id) => !!zone(id) && zone(id).group === n.group && accepts(zone(id), base),
          start: () => {
            busy = true;
          },
          end: () => {
            busy = false;
          },
        },
        hooks: {
          start: (ev) => o.dragStart?.({ ...base, originalEvent: ev }),
          move: (ev, pointerPosition, distance) =>
            o.dragMove?.({ ...base, originalEvent: ev, pointerPosition, distance }),
          change: (previous, current) => {
            const from = zone(previous.id),
              to = zone(current.id);
            if (accepts(from, base)) from.options.dragLeave?.(dropData(from, base, null));
            if (accepts(to, base)) to.options.dragEnter?.(dropData(to, base, null));
          },
          settings: (list) => zone(list.id).options,
          // Angular 2.5.4 ends the pointer gesture before the destination acknowledges the drop.
          finish: (ev, distance) =>
            o.dragEnd?.({ ...base, originalEvent: ev, distance, cancelled: true }),
        },
      },
    );
    n.destroy = pointer.cancel;
    pointer.dragAttrs(o.data, false, 'button').onMousedown(e);
  };
  el.addEventListener('mousedown', start, { signal });
  el.addEventListener('touchstart', start, { signal, passive: false });
}
const positions = new WeakMap<HTMLElement, { x: number; y: number; transform: string }>();
function freeDrag(source: Source, event: MouseEvent | TouchEvent, base: NeuDragEvent<unknown>) {
  const el = source.host,
    doc = el.ownerDocument,
    events = new AbortController();
  const settings = { signal: events.signal, passive: false, capture: true };
  const pos = (e: MouseEvent | TouchEvent) => {
    const a = 'touches' in e ? (e.touches[0] ?? e.changedTouches[0]) : e;
    return { x: a.clientX, y: a.clientY };
  };
  const initial = pos(event);
  const origin = positions.get(el) ?? { x: 0, y: 0, transform: el.style.transform };
  let active = false,
    distance = { x: 0, y: 0 };
  Object.assign(el.style, handleStyles);
  function move(e: MouseEvent | TouchEvent) {
    const pointerPosition = pos(e);
    distance = { x: pointerPosition.x - initial.x, y: pointerPosition.y - initial.y };
    if (!active) {
      if (Math.abs(distance.x) + Math.abs(distance.y) < 5) return;
      doc.getSelection()?.removeAllRanges();
      active = true;
      el.classList.add('neu-draggable--active', 'cdk-drag-dragging');
      el.dataset.neuDragState = 'active';
      source.options.dragStart?.({ ...base, originalEvent: e });
      return;
    }
    if (e.cancelable) e.preventDefault();
    const x = origin.x + distance.x,
      y = origin.y + distance.y;
    positions.set(el, { x, y, transform: origin.transform });
    el.style.transform =
      'translate3d(' + Math.round(x) + 'px, ' + Math.round(y) + 'px, 0px) ' + origin.transform;
    source.options.dragMove?.({ ...base, originalEvent: e, distance, pointerPosition });
  }
  function cleanup() {
    events.abort();
    for (const k of Object.keys(handleStyles)) Object.assign(el.style, { [k]: '' });
    el.classList.remove('cdk-drag-dragging', 'neu-draggable--active');
    el.dataset.neuDragState = 'idle';
  }
  function end(e: MouseEvent | TouchEvent) {
    cleanup();
    if (active) source.options.dragEnd?.({ ...base, originalEvent: e, distance, cancelled: true });
  }
  source.destroy = cleanup;
  doc.addEventListener('mousemove', move, settings);
  doc.addEventListener('touchmove', move, settings);
  doc.addEventListener('mouseup', end, settings);
  doc.addEventListener('touchend', end, settings);
  doc.addEventListener('touchcancel', cleanup, settings);
  doc.defaultView?.addEventListener('blur', cleanup, { signal: events.signal });
}
