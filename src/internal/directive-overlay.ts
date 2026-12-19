import { h, render, type Component, type ComponentPublicInstance } from 'vue';
import {
  NEU_OVERLAY_DISMISS_GUARD,
  allowsNeuOverlayDismissal,
  type NeuOverlayDismissContext,
} from '../foundation/overlay-dismiss';
import { nextNeuId } from './id';

export function overlayContext(instance: ComponentPublicInstance) {
  const context = instance.$.appContext;
  const guard =
    (
      instance.$ as typeof instance.$ & {
        provides: Record<symbol, import('../foundation/overlay-dismiss').NeuOverlayDismissGuard>;
      }
    ).provides[NEU_OVERLAY_DISMISS_GUARD] ?? null;
  return {
    id: (prefix: string) => nextNeuId(context.app, prefix),
    allow: (request: NeuOverlayDismissContext) => allowsNeuOverlayDismissal(guard, request),
    mount: <T>(component: Component, props: Record<string, unknown>, slot?: import('vue').Slot<T>) => {
      const target = document.createElement('div');
      const node = h(
        component,
        { ...props, paneId: nextNeuId(context.app, 'cdk-overlay-') },
        slot ? { default: slot } : undefined,
      );
      node.appContext = context;
      render(node, target);
      return () => render(null, target);
    },
  };
}
