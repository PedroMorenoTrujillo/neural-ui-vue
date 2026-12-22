import {
  h,
  render,
  type AppContext,
  type FunctionalComponent,
  type ObjectDirective,
  type VNodeChild,
} from 'vue';
import { nextNeuId } from '../internal/id';
import './neu-tooltip.component.scss';

export type NeuTooltipPosition = 'top' | 'bottom' | 'left' | 'right';
export type NeuTooltipTemplate = () => VNodeChild;
export type NeuTooltipOptions =
  | string
  | ({ disabled?: boolean; position?: NeuTooltipPosition } & (
      | { text: string; template?: NeuTooltipTemplate }
      | { text?: string; template: NeuTooltipTemplate }
    ));

// Invoke slots inside a Vue render effect so ref changes update the open hint.
const TooltipContent: FunctionalComponent<{ template: NeuTooltipTemplate }> = ({ template }) =>
  template();

function positionPanel(
  host: HTMLElement,
  box: HTMLElement,
  pane: HTMLElement,
  preferred: NeuTooltipPosition,
) {
  const rect = host.getBoundingClientRect();
  const x = rect.left + rect.width / 2,
    y = rect.top + rect.height / 2;
  const w = document.documentElement.clientWidth,
    h = document.documentElement.clientHeight;
  // Measure the unconstrained content on every reposition. The bounding
  // box from a previous pass may already have wrapped the text.
  pane.removeAttribute('style');
  box.removeAttribute('style');
  const { width: pw, height: ph } = pane.getBoundingClientRect();
  const fits = (p: NeuTooltipPosition) =>
    p === 'top'
      ? rect.top >= ph + 8
      : p === 'bottom'
        ? h - rect.bottom >= ph + 8
        : p === 'left'
          ? rect.left >= pw + 8
          : w - rect.right >= pw + 8;
  const side = ([preferred, 'top', 'bottom', 'right', 'left'] as const).find(fits) ?? preferred;
  const vertical = side === 'top' || side === 'bottom';
  const half = vertical ? Math.min(x, w - x) : Math.min(y, h - y);
  const shift = fits(side) ? (side === 'top' || side === 'left' ? -8 : 8) : 0;
  if (half * 2 >= (vertical ? pw : ph) && fits(side)) {
    const start = side === 'bottom' || side === 'right';
    const left = vertical ? x - half : start ? rect.right : 0;
    const top = vertical ? (start ? rect.bottom : 0) : y - half;
    const width = vertical ? half * 2 : start ? w - rect.right : rect.left;
    const height = vertical ? (start ? h - rect.bottom : rect.top) : half * 2;
    const align = start ? 'flex-start' : 'flex-end';
    Object.assign(box.style, {
      inset:
        side === 'top'
          ? 'auto auto ' + (h - rect.top) + 'px ' + left + 'px'
          : side === 'left'
            ? top + 'px ' + (w - rect.left) + 'px auto auto'
            : top + 'px auto auto ' + left + 'px',
      width: width + 'px',
      height: height + 'px',
      alignItems: vertical ? 'center' : align,
      justifyContent: vertical ? align : 'center',
    });
    pane.style.position = 'static';
  } else {
    Object.assign(box.style, {
      inset: '0 auto auto 0',
      height: '100%',
      width: '100%',
    });
    const left = vertical ? x - pw / 2 : side === 'right' ? rect.right : rect.left - pw;
    const top = vertical ? (side === 'top' ? rect.top - ph : rect.bottom) : y - ph / 2;
    // CDK pushes overflow by whole pixels, retaining the fractional
    // dimension for centering and the original edge for wrapped content.
    const pushedX = Math.max(0, Math.min(w - Math.floor(pw), left));
    const pushedY = Math.max(0, Math.min(h - Math.floor(ph), top));
    if (side === 'left') pane.style.right = w - (pushedX + pw) + 'px';
    else pane.style.left = pushedX + 'px';
    if (side === 'top') pane.style.bottom = h - (pushedY + ph) + 'px';
    else pane.style.top = pushedY + 'px';
  }
  pane.style.transform = 'translate' + (vertical ? 'Y' : 'X') + '(' + shift + 'px)';
}

function attach(host: HTMLElement, initial: NeuTooltipOptions, context: AppContext) {
  const allocate = (key: string) => nextNeuId(context.app, key);
  const id = allocate('neu-tooltip-');
  const addedTabIndex =
    !/^(a|button|input|select|textarea|details|summary)$/i.test(host.tagName) &&
    !host.hasAttribute('tabindex');
  if (addedTabIndex) host.tabIndex = 0;
  let options = initial;
  const config = () => (typeof options === 'string' ? { text: options } : options);
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let close: (() => void) | undefined;
  let refresh: (() => void) | undefined;
  const events = new AbortController();
  let overHost = false;
  let overTip = false;
  function detach() {
    overTip = false;
    clearTimeout(timeout);
    refresh = undefined;
    close?.();
    close = undefined;
  }
  function show() {
    if (config().disabled || (!config().text && !config().template)) return;
    clearTimeout(timeout);
    if (close) return;
    const append = (el: HTMLElement, name: string, cls: string) => {
      const child = document.createElement(name);
      child.className = cls;
      el.append(child);
      return child;
    };
    const root =
      document.querySelector<HTMLElement>('.cdk-overlay-container') ??
      append(document.body, 'div', 'cdk-overlay-container');
    const box = append(
      root,
      'div',
      'cdk-overlay-popover cdk-overlay-connected-position-bounding-box',
    );
    box.dir = 'ltr';
    box.popover = 'manual';
    const pane = append(box, 'div', 'cdk-overlay-pane neu-tooltip-panel');
    pane.id = allocate('cdk-overlay-');
    const tip = append(pane, 'neu-tooltip-overlay', 'neu-tooltip');
    tip.setAttribute('role', 'tooltip');
    tip.id = id;
    tip.addEventListener('mouseenter', () => {
      overTip = true;
      clearTimeout(timeout);
    });
    tip.addEventListener('mouseleave', () => {
      overTip = false;
      hide();
    });
    const body = append(tip, 'span', 'neu-tooltip__text');
    const descriptions = () =>
      (host.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
    let rich = false;
    const position = () => positionPanel(host, box, pane, config().position ?? 'top');
    let observer: ResizeObserver | undefined;
    refresh = () => {
      const { template, text, disabled } = config();
      if (disabled || (!template && !text)) return detach();
      if (template) {
        if (!rich) body.textContent = '';
        const node = h(TooltipContent, { template });
        node.appContext = context;
        render(node, body);
      } else {
        if (rich) render(null, body);
        body.textContent = text!;
      }
      if (template && !rich) {
        observer = new ResizeObserver(position);
        observer.observe(body);
        observer.observe(host);
      } else if (!template) observer?.disconnect();
      rich = !!template;
      const ids = descriptions();
      if (!ids.includes(id)) host.setAttribute('aria-describedby', [...ids, id].join(' '));
      position();
    };
    box.showPopover?.();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    document.addEventListener('keydown', escape);
    close = () => {
      observer?.disconnect();
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
      document.removeEventListener('keydown', escape);
      const ids = descriptions().filter((token) => token !== id);
      if (ids.length) host.setAttribute('aria-describedby', ids.join(' '));
      else host.removeAttribute('aria-describedby');
      if (rich) render(null, body);
      box.remove();
      if (!root.childElementCount) root.remove();
    };
    refresh();
  }
  function escape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !close) return;
    if (host.contains(event.target as Node)) {
      event.preventDefault();
      event.stopPropagation();
    }
    detach();
  }
  function hide() {
    clearTimeout(timeout);
    if (!overHost && !overTip && !host.matches(':focus')) timeout = setTimeout(detach, 100);
  }
  const listener = { signal: events.signal };
  host.addEventListener(
    'mouseenter',
    () => {
      overHost = true;
      show();
    },
    listener,
  );
  host.addEventListener(
    'mouseleave',
    () => {
      overHost = false;
      hide();
    },
    listener,
  );
  host.addEventListener('focus', show, listener);
  host.addEventListener('blur', hide, listener);
  host.addEventListener('keydown', escape, { signal: events.signal });
  return {
    update: (v: NeuTooltipOptions) => {
      // Plain hints keep their original description until dismissal (e.g. Nav expands).
      const hadTemplate = !!config().template;
      options = v;
      if (config().disabled) detach();
      else if (hadTemplate || config().template) refresh?.();
    },
    dispose: () => {
      events.abort();
      detach();
      if (addedTabIndex && host.tabIndex === 0) host.removeAttribute('tabindex');
    },
  };
}
const controllers = new WeakMap<HTMLElement, ReturnType<typeof attach>>();
export const vNeuTooltip: ObjectDirective<HTMLElement, NeuTooltipOptions> = {
  mounted(el, { value, instance }) {
    controllers.set(el, attach(el, value, instance!.$.appContext));
  },
  updated(el, { value }) {
    controllers.get(el)?.update(value);
  },
  beforeUnmount(el) {
    controllers.get(el)?.dispose();
    controllers.delete(el);
  },
};
