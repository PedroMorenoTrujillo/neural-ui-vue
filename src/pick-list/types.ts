export interface NeuTransferItem {
  value: string;
  label: string;
  disabled?: boolean;
  data?: unknown;
}

export type NeuListLocation = 'source' | 'target';
export type NeuListMove = 'up' | 'down' | 'top' | 'bottom';
export type NeuPickListMoveAllScope = 'filtered' | 'all';
export interface NeuPickListDropEvent<T> {
  readonly item: T;
  readonly from: NeuListLocation;
  readonly to: NeuListLocation;
  /** Index in the visible source projection; equals the applied index without a filter. */
  readonly previousIndex: number;
  /** Index in the visible destination projection; full-array proposals are authoritative. */
  readonly currentIndex: number;
  readonly interaction: 'pointer' | 'keyboard';
  readonly originalEvent: MouseEvent | TouchEvent | KeyboardEvent | null;
}

export interface NeuPickListItemContext<T> {
  readonly $implicit: T;
  readonly selected: boolean;
  readonly location: NeuListLocation;
}

export interface NeuOrderListItemContext<T> {
  readonly $implicit: T;
  readonly index: number;
  readonly selected: boolean;
}

export interface NeuPickListDragData<T> {
  readonly item: T;
  readonly location: NeuListLocation;
  readonly index: number;
}
