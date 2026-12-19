import { proxyRefs, h, render, type AppContext, type ObjectDirective } from 'vue';
import Overlay from './ViewerOverlay.vue';
import { nextNeuId } from '../internal/id';
import type { GalleryHost, NeuImageViewerItem } from './types';
export type ViewerSession = InstanceType<typeof Overlay>;
type Images = string | NeuImageViewerItem | readonly NeuImageViewerItem[];
export interface NeuImageViewerOptions {
  items: Images;
  index?: number;
  opened?: () => void;
  closed?: () => void;
  gallery?: GalleryHost;
  session?: (viewer?: ViewerSession) => void;
}
const options = (value: Images | NeuImageViewerOptions): NeuImageViewerOptions =>
  typeof value === 'object' && value && 'items' in value ? value : { items: value };
function lock(doc: Document) {
  const root = doc.documentElement;
  if (
    root.classList.contains('cdk-global-scrollblock') ||
    (root.scrollHeight <= root.clientHeight && root.scrollWidth <= root.clientWidth)
  )
    return () => {};
  const { left, top } = root.style;
  const x = doc.defaultView!.scrollX,
    y = doc.defaultView!.scrollY;
  root.style.left = -x + 'px';
  root.style.top = -y + 'px';
  root.classList.add('cdk-global-scrollblock');
  return () => {
    Object.assign(root.style, { left, top });
    root.classList.remove('cdk-global-scrollblock');
    doc.defaultView!.scrollTo({ left: x, top: y, behavior: 'instant' });
  };
}
class ImageViewer {
  private elem?: HTMLElement;
  private destroyed = false;
  private events = new AbortController();
  private unlock = () => {};
  constructor(
    private trigger: HTMLElement,
    public config: NeuImageViewerOptions,
    private context: AppContext,
  ) {
    const signal = this.events.signal;
    trigger.addEventListener('click', () => this.open(), { signal });
    trigger.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Enter' || e.key === ' ') this.openFromKeyboard(e);
      },
      { signal },
    );
  }
  openFromKeyboard(e: Event) {
    e.preventDefault();
    this.open();
  }
  open() {
    if (this.destroyed || this.elem) return;
    const value = this.config.items;
    const list: readonly NeuImageViewerItem[] =
      typeof value === 'string'
        ? [{ src: value, alt: '' }]
        : Array.isArray(value)
          ? value
          : [value as NeuImageViewerItem];
    const items = list
      .filter((x) => typeof x?.src === 'string' && x.src.trim())
      .map((item) => ({ ...item, alt: item.alt ?? '' }));
    if (!items.length) return;
    const doc = this.trigger.ownerDocument;
    this.trigger.focus({ preventScroll: true });
    const data = {
      items,
      initialIndex: Math.max(0, Math.min(this.config.index ?? 0, items.length - 1)),
      ariaLabel:
        this.trigger.getAttribute('aria-label')?.trim() || items[0].alt.trim() || 'Image viewer',
      close: () => this.close(),
    };
    const container = (this.elem = doc.createElement('div'));
    container.className = 'cdk-overlay-container';
    const wrapper = doc.createElement('div');
    wrapper.className = 'cdk-overlay-popover cdk-global-overlay-wrapper';
    wrapper.setAttribute('popover', 'manual');
    wrapper.dir = 'ltr';
    Object.assign(wrapper.style, { justifyContent: 'center', alignItems: 'center' });
    const pane = doc.createElement('div');
    pane.className = 'cdk-overlay-pane';
    pane.id = nextNeuId(this.context.app, 'cdk-overlay-');
    pane.style.position = 'static';
    wrapper.append(pane);
    container.append(wrapper);
    doc.body.append(container);
    this.unlock = lock(doc);
    wrapper.showPopover?.();
    const node = h(Overlay, { data, gallery: this.config.gallery });
    node.appContext = this.context;
    render(node, pane);
    this.config.session?.(proxyRefs(node.component!.exposed!) as ViewerSession);
    this.config.opened?.();
  }
  close() {
    if (!this.elem) return;
    const el = this.elem;
    this.elem = undefined;
    this.config.session?.();
    render(null, el.querySelector('.cdk-overlay-pane')!);
    el.remove();
    this.unlock();
    if (!this.destroyed) this.config.closed?.();
  }
  dispose() {
    this.destroyed = true;
    this.events.abort();
    this.close();
  }
}
const viewers = new WeakMap<HTMLElement, ImageViewer>();
export const imageViewerFor = (el?: HTMLElement | null) => (el ? viewers.get(el) : undefined);
export const vNeuImageViewer: ObjectDirective<HTMLElement, Images | NeuImageViewerOptions> = {
  getSSRProps: (_, vnode) => ({
    class: 'neu-iv-trigger',
    style: { cursor: 'pointer' },
    role: 'button',
    tabindex: 0,
    // Compiled templates pass null here. Their native attributes are merged
    // separately, so a fallback label would override the host's own label.
    ...(vnode
      ? { 'aria-label': vnode.props?.['aria-label']?.trim() || vnode.props?.alt?.trim() || 'Open image viewer' }
      : {}),
  }),
  created(el, b, vnode) {
    if (vnode.props?.class)
      vnode.props = { ...vnode.props, class: vnode.props.class + ' neu-iv-trigger' };
  },
  beforeMount(el) {
    el.classList.add('neu-iv-trigger');
    el.style.cursor = 'pointer';
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute(
      'aria-label',
      el.getAttribute('aria-label')?.trim() || el.getAttribute('alt')?.trim() || 'Open image viewer',
    );
  },
  mounted(el, b) {
    viewers.set(el, new ImageViewer(el, options(b.value), b.instance!.$.appContext));
  },
  updated(el, b) {
    el.classList.add('neu-iv-trigger');
    const viewer = viewers.get(el);
    if (viewer) viewer.config = options(b.value);
  },
  beforeUnmount(el) {
    viewers.get(el)?.dispose();
    viewers.delete(el);
  },
};
