/** Selection behavior for multiple TreeSelect values. */
export type NeuTreeSelectSelectionStrategy = 'independent' | 'propagated';

/** Fixed-height viewport configuration. Disabled unless `enabled` is true. */
export interface NeuTreeSelectVirtualizationOptions {
  readonly enabled?: boolean;
  readonly itemSize?: number;
  readonly viewportHeight?: number;
  readonly buffer?: number;
}

/** Consumer-owned request to load the children of one expanded node. */
export interface NeuTreeSelectChildrenRequest<K> {
  readonly requestId: number;
  readonly queryRevision: number;
  readonly parentKey: K;
}

export interface NeuTreeSelectNode {
  value: string;
  label: string;
  disabled?: boolean;
  children?: NeuTreeSelectNode[];
  lazy?: boolean;
  data?: unknown;
}
export interface NeuTreeSelectNodeTemplateContext<T = NeuTreeSelectNode> {
  $implicit: T;
  level: number;
  selected: boolean;
  toggle: () => void;
}
export interface FlatNode<T, V> {
  node: T;
  level: number;
  trackBy: string;
  value: V;
  label: string;
  disabled: boolean;
  hasChildren: boolean;
  lazy: boolean;
  parentTrackBy?: string;
}
