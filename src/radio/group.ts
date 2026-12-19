import type { InjectionKey, Ref } from 'vue';
export type Comparator = (a: unknown, b: unknown) => boolean;
export interface RadioItem {
  focus(options?: FocusOptions): void;
  value(): unknown;
  disabled(): boolean;
}
export const radioGroup: InjectionKey<{
  name: Readonly<Ref<string>>;
  disabled(): boolean;
  readonly(): boolean;
  isSelected(value: unknown): boolean;
  select(value: unknown): void;
  register(item: RadioItem): () => void;
  move(item: RadioItem, key: string): void;
  tabIndex(item: RadioItem): number;
}> = Symbol('radioGroup');
