export type NeuCalendarView = 'month' | 'week';
export type NeuCalendarEventTone = 'neutral' | 'brand' | 'success' | 'info' | 'warning' | 'danger';

export interface NeuCalendarEvent {
  /** Stable event identifier. / Identificador estable del evento. */
  id: string;
  /** Visible event title. / Título visible del evento. */
  title: string;
  /** Start date or date-time. / Fecha o fecha y hora de inicio. */
  start: string | Date;
  /** Optional end date or date-time. / Fecha o fecha y hora de fin opcional. */
  end?: string | Date;
  /** Longer text shown in the agenda. / Texto ampliado mostrado en la agenda. */
  description?: string;
  /** Short metadata shown beside the title. / Metadato breve mostrado junto al título. */
  meta?: string;
  /** Uses the localized all-day label instead of a time. / Usa la etiqueta localizada de día completo en lugar de una hora. */
  allDay?: boolean;
  /** Semantic colour applied to the event. / Color semántico aplicado al evento. */
  tone?: NeuCalendarEventTone;
}
export type NeuCalendarEventView = 'month' | 'week' | 'agenda';

export interface NeuCalendarEventContext {
  /** Event currently being rendered. / Evento que se está renderizando. */
  readonly $implicit: NeuCalendarEvent;
  /** Surface where the template is rendered. / Superficie donde se renderiza la plantilla. */
  readonly view: NeuCalendarEventView;
}
export interface NeuCalendarLabels {
  previousButtonAriaLabel: string;
  nextButtonAriaLabel: string;
  todayButton: string;
  allDay: string;
  noEvents: string;
  eventCount: (count: number) => string;
  moreEvents: (count: number) => string;
}

export type NeuCalendarLabelOverrides = Partial<NeuCalendarLabels>;
