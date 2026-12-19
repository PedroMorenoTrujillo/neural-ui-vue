import type { NeuMenuActionLike } from '../internal/neu-menu-action';
export type NeuDockPosition = 'top' | 'right' | 'bottom' | 'left';

export interface NeuDockItem extends NeuMenuActionLike<NeuDockItem> {
  key: string;
  label: string;
  data?: unknown;
}

export interface NeuDockItemTemplateContext {
  $implicit: NeuDockItem;
  index: number;
  active: boolean;
}
