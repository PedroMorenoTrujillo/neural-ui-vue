import type { NeuButtonVariant } from '../button/types';
export type NeuToolbarSize = 'sm' | 'md' | 'lg';
export type NeuToolbarTone = 'neutral' | 'brand' | 'success' | 'info' | 'warning' | 'danger';
export type NeuToolbarVariant = 'solid' | 'soft' | 'ghost';
export type NeuToolbarWrap = 'nowrap' | 'wrap';

export interface NeuToolbarAction {
  /** Unique, stable key within the toolbar. */
  readonly id: string;
  readonly label: string;
  /** Higher values are kept visible first. Equal values follow the input order. */
  readonly priority?: number;
  readonly disabled?: boolean;
  readonly variant?: NeuButtonVariant;
}
