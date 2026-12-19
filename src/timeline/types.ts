export type NeuTimelineItemTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';
export type NeuTimelineAlign = 'left' | 'right' | 'alternate';

export interface NeuTimelineItemContext {
  /** Current timeline item. / Elemento actual del timeline. */
  readonly $implicit: NeuTimelineItem;
  /** Zero-based visual position after applying reverse. / Posición visual base cero tras aplicar reverse. */
  readonly index: number;
}

export interface NeuTimelineMarkerContext {
  /** Current timeline item. / Elemento actual del timeline. */
  readonly $implicit: NeuTimelineItem;
}

export interface NeuTimelineItem {
  /** Optional stable identity; visual index is the fallback when omitted. */
  id?: string | number;
  /** Etiqueta de tiempo (ej. "Hace 2h", "12 Mar") / Time label (e.g. "2h ago", "Mar 12") */
  time?: string;
  /** Título del evento / Event title */
  title: string;
  /** Descripción opcional / Optional description */
  description?: string;
  /** Intención semántica del punto / Dot semantic intent */
  tone?: NeuTimelineItemTone;
  /** Icono SVG path opcional / Optional SVG path icon */
  icon?: string;
}
/** Replaces the complete content area of every timeline item. / Sustituye el contenido completo de cada elemento. */
