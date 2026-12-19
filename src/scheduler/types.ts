export type NeuSchedulerView = 'day' | 'week';

export interface NeuSchedulerEvent {
  readonly id: string;
  readonly title: string;
  /** UTC instant in milliseconds since the Unix epoch. */
  readonly start: number;
  /** UTC instant in milliseconds since the Unix epoch. End is exclusive. */
  readonly end: number;
}

/** Value exposed by `let-item` in the projected appointment template. */
export interface NeuSchedulerItemContext {
  readonly event: NeuSchedulerEvent;
  /** Civil date of the rendered day in the Scheduler time zone. */
  readonly date: string;
  /** Localized time range for display. */
  readonly timeLabel: string;
  readonly seriesId: string | null;
  /** Original recurrence date in the series time zone, when this is a recurring appointment. */
  readonly occurrenceDate: string | null;
  /** Pass the activating event to keep focus restoration on the custom action. */
  readonly edit: ((event: Event) => void) | null;
}
export type NeuSchedulerEventProposal =
  | { readonly kind: 'create'; readonly event: Omit<NeuSchedulerEvent, 'id'> }
  | { readonly kind: 'update'; readonly id: string; readonly event: Omit<NeuSchedulerEvent, 'id'> };

