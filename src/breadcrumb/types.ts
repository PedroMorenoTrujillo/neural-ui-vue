import type { NeuIconKey } from '../foundation/icons';
export interface NeuBreadcrumbItem {
  /** Etiqueta visible / Visible label */
  label: string;
  /** Ruta interna (RouterLink) / Internal route (RouterLink) */
  route?: string | string[];
  /** URL externa / External URL */
  url?: string;
  /** Optional application icon key resolved through the Core icon resolver. */
  icon?: NeuIconKey;
}
