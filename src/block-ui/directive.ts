import type { ObjectDirective } from 'vue';
const classes = (blocked: boolean) =>
  'neu-block-ui__host' + (blocked ? ' neu-block-ui__host--blocked' : '');
function apply(el: HTMLElement, { value }: { value: boolean }) {
  el.classList.add('neu-block-ui__host');
  el.classList.toggle('neu-block-ui__host--blocked', !!value);
  el.setAttribute('aria-busy', String(!!value));
  el.toggleAttribute('inert', !!value);
}
export const vNeuBlockUI: ObjectDirective<HTMLElement, boolean> = {
  getSSRProps: ({ value }) => ({ class: classes(value), 'aria-busy': String(!!value), inert: !!value }),
  created(el, b, vnode) {
    if (vnode.props?.class)
      vnode.props = { ...vnode.props, class: vnode.props.class + ' ' + classes(b.value) };
  },
  beforeMount: apply,
  updated: apply,
};
