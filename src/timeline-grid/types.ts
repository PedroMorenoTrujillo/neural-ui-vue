export type NeuTimelineGridItemTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export interface NeuTimelineGridColumn {
  id: string;
  label: string;
  description?: string;
}

export interface NeuTimelineGridItem {
  id: string;
  title: string;
  start: string;
  span?: number;
  subtitle?: string;
  meta?: string;
  tone?: NeuTimelineGridItemTone;
}

export interface NeuTimelineGridRow {
  id: string;
  label: string;
  description?: string;
  items: readonly NeuTimelineGridItem[];
}

export interface NeuTimelineGridSlotSelection {
  rowId: string;
  columnId: string;
}
