export type NeuDragScope = string | readonly string[];
/** Operation proposed to the consumer after a compatible drop. */
export type NeuDragEffect = 'copy' | 'move' | 'link' | 'none';
/** Input method that initiated the drag-and-drop lifecycle. */
export type NeuDragInteraction = 'pointer' | 'keyboard';
/** Layout model used to calculate pointer insertion indexes inside a drop zone. */
export type NeuDropOrientation = 'horizontal' | 'vertical' | 'mixed';

/** Common immutable data emitted throughout a drag lifecycle. */
export interface NeuDragEvent<T> {
  /** Consumer payload attached to the drag source. */
  readonly data: T;
  /** Normalized source scopes. */
  readonly scope: readonly string[];
  /** Operation proposed by the source or accepting destination. */
  readonly effect: NeuDragEffect;
  /** Whether the lifecycle was driven by a pointer or the keyboard. */
  readonly interaction: NeuDragInteraction;
  /** Native initiating event, or null for lifecycle changes without a native event. */
  readonly originalEvent: MouseEvent | TouchEvent | KeyboardEvent | null;
}

/** Pointer coordinates emitted while a drag source moves. */
export interface NeuDragMoveEvent<T> extends NeuDragEvent<T> {
  /** Current page coordinates reported by Angular CDK. */
  readonly pointerPosition: Readonly<{ x: number; y: number }>;
  /** Distance travelled since pickup. */
  readonly distance: Readonly<{ x: number; y: number }>;
}

/** Completion state emitted after a pointer or keyboard drag ends. */
export interface NeuDragEndEvent<T> extends NeuDragEvent<T> {
  /** Distance travelled; keyboard interactions always report zero. */
  readonly distance: Readonly<{ x: number; y: number }>;
  /** True when the source was cancelled or released outside a compatible destination. */
  readonly cancelled: boolean;
}

/** Accepted destination proposal emitted without mutating consumer collections. */
export interface NeuDropEvent<T, Z = unknown> extends NeuDragEvent<T> {
  /** Consumer data attached to the accepting drop zone. */
  readonly targetData: Z;
  /** Source index reported for pointer sorting or transfer operations. */
  readonly previousIndex?: number;
  /** Proposed destination index reported for pointer sorting or transfer operations. */
  readonly currentIndex?: number;
}

/** Predicate used to accept or reject a typed payload for a destination. */
export type NeuDropAccept<T, Z = unknown> = (data: T, targetData: Z) => boolean;

/** Immutable collection result returned by neuTransfer. */
export interface NeuTransferProposal<T> {
  /** New source collection with the transferred item removed. */
  readonly source: readonly T[];
  /** New destination collection with the transferred item inserted. */
  readonly target: readonly T[];
  /** Original item reference that was transferred. */
  readonly item: T;
}
