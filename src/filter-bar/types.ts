export interface NeuFilterChip {
  /** Identificador único del filtro / Unique filter identifier */
  key: string;
  /** Etiqueta visible / Visible label */
  label: string;
  /** Si el chip está activo / Whether the chip is active */
  active?: boolean;
}
