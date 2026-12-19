export interface NeuCascadeSelectNode<V = string> {
  value: V;
  label: string;
  disabled?: boolean;
  children?: readonly NeuCascadeSelectNode<V>[];
  data?: unknown;
}


export interface NeuCascadeSelectItemContext<T> {
  $implicit: T;
  depth: number;
  hasChildren: boolean;
}

export interface NeuCascadeSelectSelectedContext<T> {
  $implicit: T | null;
}

