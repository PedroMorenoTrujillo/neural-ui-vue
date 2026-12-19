import type { NeuMenuActionLike } from '../internal/neu-menu-action';
import type { NeuTooltipPosition } from '../tooltip/tooltip';
export type NeuSpeedDialDirection =
  'up' | 'down' | 'left' | 'right' | 'up-left' | 'up-right' | 'down-left' | 'down-right';
export type NeuSpeedDialType = 'linear' | 'circle' | 'semi-circle' | 'quarter-circle';
export type NeuSpeedDialVisibilityReason =
  'trigger' | 'item' | 'escape' | 'outside' | 'mask' | 'disabled' | 'programmatic';

export interface NeuSpeedDialItem extends NeuMenuActionLike<NeuSpeedDialItem> {
  key: string;
  label: string;
  data?: unknown;
}

/** Advanced motion options; omitted fields retain the Neural defaults. */
export interface NeuSpeedDialAnimationConfig {
  readonly itemDelay?: number;
  readonly rotateTrigger?: boolean;
}

/** Enables label tooltips globally; item-level `tooltip` text still takes precedence. */
export interface NeuSpeedDialTooltipConfig {
  readonly position?: NeuTooltipPosition;
}

export interface NeuSpeedDialVisibilityEvent {
  readonly originalEvent: Event | null;
  readonly reason: NeuSpeedDialVisibilityReason;
}

export interface NeuSpeedDialItemEvent {
  readonly originalEvent: Event;
  readonly item: NeuSpeedDialItem;
}

export interface NeuSpeedDialItemTemplateContext {
  readonly $implicit: NeuSpeedDialItem;
  readonly index: number;
  readonly active: boolean;
  readonly disabled: boolean;
  readonly open: boolean;
}

export interface NeuSpeedDialTriggerTemplateContext {
  readonly $implicit: boolean;
  readonly open: boolean;
}
