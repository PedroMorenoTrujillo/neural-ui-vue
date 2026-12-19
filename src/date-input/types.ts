import type { CivilDate, CivilDateRange } from './neu-date-value';
export interface NeuDateViewChangeEvent {
  readonly start: CivilDate;
  /** Exclusive civil-date boundary. */
  readonly end: CivilDate;
}

export interface NeuDatePreset {
  readonly label: string;
  readonly range: CivilDateRange | (() => CivilDateRange);
}

export interface CalendarCell {
  readonly civil: CivilDate;
  readonly day: number;
  readonly inMonth: boolean;
  readonly today: boolean;
  readonly selected: boolean;
  readonly rangeStart: boolean;
  readonly rangeEnd: boolean;
  readonly inRange: boolean;
  readonly disabled: boolean;
  readonly label: string;
}
export interface DrumSlot {
  readonly value: number;
  readonly offset: number;
  readonly label: string;
}
export interface CalendarWeek {
  readonly number: number;
  readonly cells: readonly CalendarCell[];
}
