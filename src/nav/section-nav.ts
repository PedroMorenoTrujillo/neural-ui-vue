import type { ObjectDirective } from 'vue';
export interface NeuSectionNavOptions {
  ids: readonly string[];
  sectionScrollRoot?: HTMLElement | null;
  sectionOffset?: number;
  onChange: (section: string | null) => void;
}
const observers = new WeakMap<HTMLElement, () => void>();
function listen(
  doc: Document,
  { ids, sectionScrollRoot: root, sectionOffset: offset = 0, onChange }: NeuSectionNavOptions,
) {
  let stopped = false;
  const view = doc.defaultView;
  if (!view) return;
  let frame: number | null = null;
  const container = root ?? doc.documentElement;
  let observed = new Set<Element>();
  const update = () => {
    frame = null;
    if (stopped) return;
    const top = root ? root.getBoundingClientRect().top + root.clientTop : 0;
    const boundary = top + Math.max(0, Number.isFinite(offset) ? offset : 0) + 1;
    const nextObserved = observer ? new Set<Element>([container]) : null;
    const targets = ids
      .flatMap((id) => {
        const element = doc.getElementById(id);
        if (!element || (root && !root.contains(element))) return [];
        nextObserved?.add(element);
        return element.getClientRects().length ? [{ id, top: element.getBoundingClientRect().top }] : [];
      })
      .sort((a, b) => a.top - b.top);
    if (observer && nextObserved) {
      for (const element of observed) {
        if (!nextObserved.has(element)) observer.unobserve(element);
      }
      for (const element of nextObserved) {
        if (!observed.has(element)) observer.observe(element);
      }
      observed = nextObserved;
    }
    const scroller = root ?? doc.scrollingElement;
    const atEnd =
      scroller &&
      scroller.scrollHeight > scroller.clientHeight &&
      scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop <= 1;
    const active = atEnd
      ? targets.at(-1)
      : (targets.filter((target) => target.top <= boundary).at(-1) ?? targets[0]);
    onChange(active?.id ?? null);
  };
  const schedule = () => {
    frame ??= view.requestAnimationFrame(update);
  };
  const source = root ?? view;
  source.addEventListener('scroll', schedule, { passive: true });
  view.addEventListener('resize', schedule);
  view.addEventListener('hashchange', schedule);
  const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
  // Reordering a section changes its position without necessarily resizing it.
  const structure = typeof MutationObserver !== 'undefined' ? new MutationObserver(schedule) : null;
  structure?.observe(container, { subtree: true, childList: true, attributeFilter: ['id'] });
  schedule();
  return () => {
    stopped = true;
    source.removeEventListener('scroll', schedule);
    view.removeEventListener('resize', schedule);
    view.removeEventListener('hashchange', schedule);
    observer?.disconnect();
    structure?.disconnect();
    if (frame !== null) view.cancelAnimationFrame(frame);
  };
}
function install(el: HTMLElement, value: NeuSectionNavOptions) {
  observers.get(el)?.();
  const dispose = listen(el.ownerDocument, value);
  if (dispose) observers.set(el, dispose);
}
export const vNeuSectionNav: ObjectDirective<HTMLElement, NeuSectionNavOptions> = {
  mounted(el, { value }) {
    install(el, value);
  },
  updated(el, { value, oldValue }) {
    if (
      oldValue?.ids === value.ids &&
      oldValue?.sectionScrollRoot === value.sectionScrollRoot &&
      oldValue?.sectionOffset === value.sectionOffset &&
      oldValue?.onChange === value.onChange
    )
      return;
    install(el, value);
  },
  beforeUnmount(el) {
    observers.get(el)?.();
    observers.delete(el);
  },
};
