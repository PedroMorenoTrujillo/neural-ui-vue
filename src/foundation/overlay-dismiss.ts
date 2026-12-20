import { provide, type InjectionKey } from 'vue';
export type NeuOverlayDismissReason = 'escape' | 'outside-pointer' | 'backdrop' | 'focus-loss';

export type NeuCloseReason = 'escape' | 'outside' | 'action' | 'programmatic-command';

export interface NeuCloseRequest {
  readonly reason: NeuCloseReason;
  readonly originalEvent?: Event;
}

export type NeuOverlaySource =
  | 'dialog'
  | 'popover'
  | 'menu'
  | 'context-menu'
  | 'select'
  | 'tree-select'
  | 'cascade-select'
  | 'color-picker';

export interface NeuOverlayDismissContext {
  readonly source: NeuOverlaySource;
  readonly reason: NeuOverlayDismissReason;
  readonly originalEvent: Event | null;
}

/** Return `false` to keep the overlay open. Guards are intentionally synchronous. */
export type NeuOverlayDismissGuard = (context: NeuOverlayDismissContext) => boolean;

export const NEU_OVERLAY_DISMISS_GUARD: InjectionKey<NeuOverlayDismissGuard> = Symbol(
  'NEU_OVERLAY_DISMISS_GUARD',
);
/** Register a synchronous dismissal guard for descendants during setup. */
export function provideNeuOverlayDismissGuard(guard: NeuOverlayDismissGuard): void {
  provide(NEU_OVERLAY_DISMISS_GUARD, guard);
}

export function allowsNeuOverlayDismissal(
  guard: NeuOverlayDismissGuard | null,
  context: NeuOverlayDismissContext,
): boolean {
  if (!guard) return true;
  try {
    return guard(context) !== false;
  } catch {
    return false;
  }
}
