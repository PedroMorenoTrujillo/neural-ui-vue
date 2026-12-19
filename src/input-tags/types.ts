export interface NeuInputTagsGroup<T> {
  readonly label: string;
  readonly options: readonly T[];
  readonly disabled?: boolean;
}

export interface NeuInputTagsItemTemplateContext<T, V> {
  readonly $implicit: V;
  readonly value: V;
  readonly option: T | null;
  readonly index: number;
  readonly onRemove: (event: Event, index: number) => void;
}

export interface NeuInputTagsOptionTemplateContext<T, V> {
  readonly $implicit: T;
  readonly option: T;
  readonly value: V;
  readonly index: number;
}

export interface NeuInputTagsGroupTemplateContext<T> {
  readonly $implicit: NeuInputTagsGroup<T>;
  readonly group: NeuInputTagsGroup<T>;
}

export interface NeuInputTagsPasteResult<V> {
  readonly originalEvent: ClipboardEvent;
  readonly accepted: readonly V[];
  readonly rejected: readonly string[];
}

export interface NeuInputTagsRemovedEvent<V> {
  readonly originalEvent: Event;
  readonly value: V;
  readonly index: number;
}

export interface NeuInputTagsReorderedEvent<V> {
  readonly originalEvent: Event;
  readonly value: V;
  readonly from: number;
  readonly to: number;
}

export interface NeuInputTagsClearedEvent<V> {
  readonly originalEvent: Event;
  readonly previousValue: readonly V[];
}
