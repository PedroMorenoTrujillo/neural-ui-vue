import { inject, type InjectionKey } from 'vue';
export interface NeuDialogRef<T = unknown, R = unknown> {
  readonly data: T;
  readonly closed: Promise<R | undefined>;
  close(value?: R): void;
}
export const DIALOG_REF: InjectionKey<NeuDialogRef> = Symbol('NeuDialogRef');
export function useNeuDialogRef<T = unknown, R = unknown>() {
  const current = inject(DIALOG_REF, null);
  if (!current) throw new Error('Missing dialog context');
  return current as NeuDialogRef<T, R>;
}
