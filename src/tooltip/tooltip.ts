import type { ObjectDirective } from 'vue';
import { nextNeuId } from '../internal/id';
import './neu-tooltip.component.scss';

export type NeuTooltipPosition = 'top' | 'bottom' | 'left' | 'right';
export type NeuTooltipOptions =
  string | { text: string; disabled?: boolean; position?: NeuTooltipPosition };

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
  const side = ([preferred, 'top', 'bottom'] as const).find(fits) ?? preferred;
  const vertical = side === 'top' || side === 'bottom';
  const half = vertical ? Math.min(x, w - x) : Math.min(y, h - y);
  const shift = side === 'top' || side === 'left' ? -8 : 8;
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
    Object.assign(box.style, { inset: '0 auto auto 0', height: '100%', width: '100%' });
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

function attach(host: HTMLElement, initial: NeuTooltipOptions, allocate: (key: string) => string) {
  const id = allocate('neu-tooltip-');
  if (
    !/^(a|button|input|select|textarea|details|summary)$/i.test(host.tagName) &&
    !host.hasAttribute('tabindex')
  )
    host.tabIndex = 0;
  let options = initial;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let close: (() => void) | undefined;
  const events = new AbortController();
  function detach() {
    clearTimeout(timeout);
    close?.();
    close = undefined;
  }
  function show() {
    const config = typeof options === 'string' ? { text: options } : options;
    if (!config.text || config.disabled) return;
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
    append(tip, 'span', 'neu-tooltip__text').textContent = config.text;
    host.setAttribute('aria-describedby', id);
    box.showPopover?.();
    const position = () => positionPanel(host, box, pane, config.position ?? 'top');
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    close = () => {
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
      host.removeAttribute('aria-describedby');
      box.remove();
      if (!root.childElementCount) root.remove();
    };
  }
  function hide() {
    clearTimeout(timeout);
    timeout = setTimeout(detach, 100);
  }
  for (const event of ['mouseenter', 'focus'])
    host.addEventListener(event, show, { signal: events.signal });
  for (const event of ['mouseleave', 'blur'])
    host.addEventListener(event, hide, { signal: events.signal });
  host.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && close) {
        e.preventDefault();
        e.stopPropagation();
        detach();
      }
    },
    { signal: events.signal },
  );
  return {
    update: (v: NeuTooltipOptions) => {
      options = v;
    },
    dispose: () => {
      events.abort();
      detach();
    },
  };
}
const controllers = new WeakMap<HTMLElement, ReturnType<typeof attach>>();
export const vNeuTooltip: ObjectDirective<HTMLElement, NeuTooltipOptions> = {
  mounted(el, { value, instance }) {
    const app = instance!.$.appContext.app;
    controllers.set(
      el,
      attach(el, value, (key) => nextNeuId(app, key)),
    );
  },
  updated(el, { value }) {
    controllers.get(el)?.update(value);
  },
  beforeUnmount(el) {
    controllers.get(el)?.dispose();
    controllers.delete(el);
  },
};
