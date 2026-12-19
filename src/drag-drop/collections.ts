import type { NeuTransferProposal } from './types';
export function neuReorder<T>(
  items: readonly T[],
  previousIndex: number,
  currentIndex: number,
): readonly T[] {
  const next = [...items];
  if (
    previousIndex < 0 ||
    previousIndex >= next.length ||
    currentIndex < 0 ||
    currentIndex >= next.length ||
    previousIndex === currentIndex
  ) {
    return next;
  }

  const [item] = next.splice(previousIndex, 1);
  next.splice(currentIndex, 0, item);
  return next;
}

/** Returns immutable source/target proposals while preserving the moved item's identity. */
export function neuTransfer<T>(
  source: readonly T[],
  target: readonly T[],
  previousIndex: number,
  currentIndex: number,
): NeuTransferProposal<T> | null {
  if (previousIndex < 0 || previousIndex >= source.length || currentIndex < 0) {
    return null;
  }

  const nextSource = [...source];
  const [item] = nextSource.splice(previousIndex, 1);
  const nextTarget = [...target];
  nextTarget.splice(Math.min(currentIndex, nextTarget.length), 0, item);
  return { source: nextSource, target: nextTarget, item };
}
