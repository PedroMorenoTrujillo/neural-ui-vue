export type NeuInlineMode = 'text' | 'number';
export type NeuInlineEditorType = NeuInlineMode | 'select' | 'textarea' | 'date';
export type NeuInlineValue<M extends NeuInlineMode> = M extends 'number'
  ? number | null
  : string;
export type NeuInlineEditorSize = 'sm' | 'md' | 'lg';

export interface NeuInlineEditorCommitEvent<M extends NeuInlineMode = NeuInlineMode> {
  readonly previousValue: NeuInlineValue<M>;
  readonly value: NeuInlineValue<M>;
}

export interface NeuInlineEditorValueCommitEvent<V> {
  readonly previousValue: V;
  readonly value: V;
}
